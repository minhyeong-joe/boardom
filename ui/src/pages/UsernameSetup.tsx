import { useState } from "react";
import type { FormEvent } from "react";
import {
	authErrorMessage,
	getSession,
	setUpUsername,
} from "../api/authApi";
import type { SessionUser } from "../api/authApi";
import { isValidUsername } from "../validation/authValidation";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";

export function UsernameSetup({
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
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<
		ReturnType<typeof authErrorMessage> | "usernameRequired" | null
	>(null);
	const messages = translations[language];

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving || loggingOut) return;
		const input =
			event.currentTarget.querySelector<HTMLInputElement>("#setup-username");
		const username = input?.value.trim() ?? "";
		if (!isValidUsername(username)) {
			setError(username ? "invalidUsername" : "usernameRequired");
			input?.focus();
			return;
		}

		setSaving(true);
		setError(null);
		try {
			onComplete(await setUpUsername(username));
		} catch (failure) {
			const code = authErrorMessage(failure);
			if (code === "usernameAlreadySet") {
				const user = await getSession().catch(() => null);
				if (user?.username) {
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
			<h2 id="setup-title">{messages.chooseUsername}</h2>
			<form onSubmit={submit} aria-busy={saving} noValidate>
				<label htmlFor="setup-username">{messages.username}</label>
				<input
					id="setup-username"
					name="username"
					autoComplete="username"
					required
					disabled={saving || loggingOut}
					aria-invalid={Boolean(error)}
					aria-describedby={error ? "setup-error" : "setup-username-hint"}
					onChange={() => setError(null)}
				/>
				<p id="setup-username-hint" className="field-hint">
					{messages.usernameHint}
				</p>
				{error && (
					<p id="setup-error" className="form-error" role="alert">
						{messages[error]}
					</p>
				)}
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
