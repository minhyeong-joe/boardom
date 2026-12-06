import { useState } from "react";
import type { FormEvent } from "react";
import {
	authErrorMessage,
	getSession,
	setUpDisplayName,
} from "../api/authApi";
import type { SessionUser } from "../api/authApi";
import { DisplayNameField } from "../components/DisplayNameField";
import { getDisplayNameChecks } from "../validation/authValidation";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";

export function DisplayNameSetup({
	language,
	onComplete,
	onLogout,
	loggingOut,
	logoutError,
}: {
	language: Language;
	onComplete: (user: SessionUser) => void;
	onLogout: () => void;
	loggingOut: boolean;
	logoutError: ReturnType<typeof authErrorMessage> | null;
}) {
	const [displayName, setDisplayName] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<
		ReturnType<typeof authErrorMessage> | "displayNameRequired" | null
	>(null);
	const messages = translations[language];
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving || loggingOut) return;
		if (!Object.values(getDisplayNameChecks(displayName)).every(Boolean)) {
			setError(displayName ? "invalidDisplayName" : "displayNameRequired");
			event.currentTarget.querySelector<HTMLInputElement>("#display-name")?.focus();
			return;
		}

		setSaving(true);
		setError(null);
		try {
			onComplete(await setUpDisplayName(displayName));
		} catch (failure) {
			const code = authErrorMessage(failure);
			if (code === "displayNameAlreadySet") {
				const user = await getSession().catch(() => null);
				if (user?.displayName) {
					onComplete(user);
					return;
				}
			}
			setError(code);
		} finally {
			setSaving(false);
		}
	}

	return (
		<section className="panel" aria-labelledby="setup-title">
			<h1 id="setup-title">{messages.chooseDisplayName}</h1>
			<form onSubmit={submit} aria-busy={saving} noValidate>
				<DisplayNameField
					id="display-name"
					language={language}
					value={displayName}
					disabled={saving || loggingOut}
					error={error}
					onChange={(value) => {
						setDisplayName(value);
						setError(null);
					}}
				/>
				<button
					className="primary-button"
					type="submit"
					disabled={saving || loggingOut}
				>
					{saving ? messages.working : messages.continueToCatalog}
				</button>
			</form>
			{logoutError && (
				<p id="setup-logout-error" className="form-error" role="alert">
					{messages[logoutError]}
				</p>
			)}
			<button
				className="danger-button-subtle"
				type="button"
				onClick={onLogout}
				disabled={saving || loggingOut}
				aria-describedby={logoutError ? "setup-logout-error" : undefined}
			>
				{loggingOut ? messages.working : messages.logout}
			</button>
		</section>
	);
}
