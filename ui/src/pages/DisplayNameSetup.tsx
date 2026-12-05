import { useState } from "react";
import type { FormEvent } from "react";
import {
	authErrorMessage,
	getSession,
	setUpDisplayName,
} from "../api/authApi";
import type { SessionUser } from "../api/authApi";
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
	const checks = getDisplayNameChecks(displayName);
	const requirements = [
		[messages.displayNameLength, checks.validLength],
		[messages.displayNameCharacters, checks.allowedCharacters],
		[messages.displayNameStart, checks.startsWithLetterOrNumber],
		[messages.displayNameTrailingSpace, checks.noTrailingSpace],
		[messages.displayNameConsecutiveSpaces, checks.noConsecutiveSpaces],
	] as const;

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving || loggingOut) return;
		if (!requirements.every(([, passed]) => passed)) {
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
				<label htmlFor="display-name">{messages.displayName}</label>
				<input
					id="display-name"
					name="displayName"
					autoComplete="nickname"
					value={displayName}
					required
					disabled={saving || loggingOut}
					aria-invalid={error === "invalidDisplayName" || error === "displayNameRequired"}
					aria-describedby={error
						? "display-name-hint display-name-requirements setup-error"
						: "display-name-hint display-name-requirements"}
					onChange={(event) => {
						setDisplayName(event.currentTarget.value);
						setError(null);
					}}
				/>
				<p id="display-name-hint" className="field-hint">
					{messages.displayNameHint}
				</p>
				<ul id="display-name-requirements" className="name-requirements field-hint" role="list">
					{requirements.map(([label, passed]) => (
						<li key={label}>
							<span
								aria-hidden="true"
								className="requirement-marker"
								data-status={displayName ? (passed ? "passed" : "failed") : undefined}
							>
								{displayName ? (passed ? "✓" : "✕") : "•"}
							</span>
							<span>{label}{displayName && (
								<span className="sr-only">
									{" "}{passed ? messages.requirementMet : messages.requirementUnmet}
								</span>
							)}</span>
						</li>
					))}
				</ul>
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
