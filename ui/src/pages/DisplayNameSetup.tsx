import { useState } from "react";
import type { FormEvent } from "react";
import {
	authErrorMessage,
	getSession,
	setUpDisplayName,
} from "../api/authApi";
import type { SessionUser } from "../api/authApi";
import { AvatarPicker } from "../components/AvatarPicker";
import { DisplayNameField } from "../components/DisplayNameField";
import { getAvatar } from "../data/avatars";
import { getDisplayNameChecks } from "../validation/authValidation";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";

export function DisplayNameSetup({
	language,
	initialAvatarId,
	avatarUnlocks,
	newAvatars,
	onAvatarSeen,
	onComplete,
	onLogout,
	loggingOut,
	logoutError,
}: {
	language: Language;
	initialAvatarId?: string;
	avatarUnlocks?: readonly string[];
	newAvatars?: readonly string[];
	onAvatarSeen?: (id: string) => void;
	onComplete: (user: SessionUser) => void;
	onLogout: () => void;
	loggingOut: boolean;
	logoutError: ReturnType<typeof authErrorMessage> | null;
}) {
	const [avatarId, setAvatarId] = useState<string>(() => getAvatar(initialAvatarId).id);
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
			onComplete(await setUpDisplayName(displayName, avatarId));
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
		<section className="panel display-name-setup" aria-labelledby="setup-title">
			<form onSubmit={submit} aria-busy={saving} noValidate>
				<AvatarPicker
					language={language}
					label={messages.chooseYourAvatar}
					value={avatarId}
					unlocked={avatarUnlocks}
					newAvatars={newAvatars}
					onAvatarSeen={onAvatarSeen}
					disabled={saving || loggingOut}
					onChange={(value) => {
						setAvatarId(value);
						if (error === "invalidAvatar") setError(null);
					}}
				/>
				{error === "invalidAvatar" && (
					<p className="form-error" role="alert">{messages.invalidAvatar}</p>
				)}
				<h1 id="setup-title">{messages.chooseDisplayName}</h1>
				<DisplayNameField
					id="display-name"
					language={language}
					value={displayName}
					disabled={saving || loggingOut}
					error={error === "invalidAvatar" ? null : error}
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
