import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import { Link } from "react-router";
import {
	authErrorMessage,
	changePassword,
	deleteAccount,
	updateProfile,
} from "../api/authApi";
import type { SessionUser } from "../api/authApi";
import { DisplayNameField } from "../components/DisplayNameField";
import { PasswordField } from "../components/PasswordField";
import { avatars, getAvatar } from "../data/avatars";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";
import {
	getDisplayNameChecks,
	isValidPassword,
} from "../validation/authValidation";

type ProfileProps = {
	user: SessionUser;
	language: Language;
	home: string;
	loggingOut: boolean;
	onUpdate: (user: SessionUser) => void;
	onSessionEnd: () => void;
};

type Action = "name" | "avatar" | "password" | "delete";
type SuccessKey = "displayNameSaved" | "avatarSaved" | "passwordChanged";
type PasswordError =
	| "passwordRequired"
	| "invalidPassword"
	| "confirmPasswordRequired"
	| "passwordMismatch";
type Feedback =
	| { action: Action; error: true; key: ReturnType<typeof authErrorMessage> }
	| { action: "name"; error: true; key: "displayNameRequired" }
	| { action: "password"; error: true; key: PasswordError }
	| { action: Action; error: false; key: SuccessKey };

export function ProfileScreen({
	user,
	language,
	home,
	loggingOut,
	onUpdate,
	onSessionEnd,
}: ProfileProps) {
	const messages = translations[language];
	const currentAvatar = getAvatar(user.avatarId);
	const [displayName, setDisplayName] = useState(user.displayName ?? "");
	const [avatarId, setAvatarId] = useState<string>(currentAvatar.id);
	const [pending, setPending] = useState<Action | null>(null);
	const [feedback, setFeedback] = useState<Feedback | null>(null);
	const deleteDialog = useRef<HTMLDialogElement>(null);
	const avatarDialog = useRef<HTMLDialogElement>(null);
	const nameDialog = useRef<HTMLDialogElement>(null);
	const busy = pending !== null || loggingOut;
	const googleAccount = user.provider === "Google";
	const displayNameChanged = displayName !== (user.displayName ?? "");
	const avatarChanged = avatarId !== currentAvatar.id;
	const nameTitle = user.displayName ?? messages.chooseDisplayName;
	const nameError =
		feedback?.action === "name" && feedback.error ? feedback.key : null;

	const details = [
		[
			googleAccount ? messages.googleAccountName : messages.username,
			user.username,
		],
		[messages.email, user.email],
	];

	function messageFor(action: Action) {
		if (feedback?.action !== action) return null;
		return (
			<p
				className={feedback.error ? "form-error" : "form-status"}
				role={feedback.error ? "alert" : "status"}
			>
				{messages[feedback.key]}
			</p>
		);
	}

	async function run(
		action: Action,
		request: () => Promise<void>,
		success?: SuccessKey,
	) {
		setPending(action);
		setFeedback(null);
		try {
			await request();
			if (success) setFeedback({ action, key: success, error: false });
		} catch (error) {
			const key = authErrorMessage(error);
			if (key === "sessionUnavailable") onSessionEnd();
			else setFeedback({ action, key, error: true });
		} finally {
			setPending(null);
		}
	}

	function saveDisplayName(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy || !displayNameChanged) return;
		if (!Object.values(getDisplayNameChecks(displayName)).every(Boolean)) {
			setFeedback({
				action: "name",
				key: displayName ? "invalidDisplayName" : "displayNameRequired",
				error: true,
			});
			event.currentTarget
				.querySelector<HTMLInputElement>("#profile-display-name")
				?.focus();
			return;
		}
		void run(
			"name",
			async () => {
				onUpdate(await updateProfile({ displayName }));
				nameDialog.current?.close();
			},
			"displayNameSaved",
		);
	}

	function saveAvatar(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy || !avatarChanged) return;
		void run(
			"avatar",
			async () => {
				onUpdate(await updateProfile({ avatarId }));
				avatarDialog.current?.close();
			},
			"avatarSaved",
		);
	}

	function savePassword(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		const form = event.currentTarget;
		const data = new FormData(form);
		const currentPassword = String(data.get("currentPassword") ?? "");
		const newPassword = String(data.get("newPassword") ?? "");
		const confirmation = String(data.get("confirmation") ?? "");
		let error: PasswordError | undefined;
		if (!currentPassword) error = "passwordRequired";
		else if (!isValidPassword(newPassword)) error = "invalidPassword";
		else if (!confirmation) error = "confirmPasswordRequired";
		else if (newPassword !== confirmation) error = "passwordMismatch";
		if (error) {
			setFeedback({ action: "password", key: error, error: true });
			return;
		}
		void run(
			"password",
			async () => {
				await changePassword(currentPassword, newPassword);
				form.reset();
			},
			"passwordChanged",
		);
	}

	function confirmDeletion(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		void run("delete", async () => {
			await deleteAccount();
			onSessionEnd();
		});
	}

	return (
		<div className="profile-page w-full max-w-5xl self-start">
			<Link className="game-back-link" to={home}>
				<ArrowLeft size={16} aria-hidden="true" />
				{user.displayName
					? messages.backToCatalog
					: messages.backToDisplayNameSetup}
			</Link>
			<h1>{messages.profile}</h1>

			<div className="profile-layout grid items-start gap-4">
				<section
					className="panel profile-panel"
					aria-labelledby="account-details-title"
				>
					<div className="mb-5 flex items-center gap-3">
						<button
							className="profile-avatar-trigger"
							type="button"
							aria-label={messages.chooseAvatar}
							title={messages.chooseAvatar}
							aria-haspopup="dialog"
							aria-disabled={busy}
							onClick={() => {
								if (busy) return;
								setAvatarId(currentAvatar.id);
								setFeedback(null);
								avatarDialog.current?.showModal();
							}}
						>
							<img
								className="profile-avatar"
								src={currentAvatar.image}
								alt=""
								width="64"
								height="64"
							/>
							<Pencil
								className="profile-avatar-pencil"
								size={14}
								aria-hidden="true"
							/>
						</button>
						<div className="min-w-0">
							<h2 id="account-details-title">
								<button
									className="profile-name-trigger"
									type="button"
									aria-label={`${nameTitle} · ${messages.editDisplayName}`}
									title={messages.editDisplayName}
									aria-haspopup="dialog"
									aria-disabled={busy}
									onClick={() => {
										if (busy) return;
										setDisplayName(user.displayName ?? "");
										setFeedback(null);
										nameDialog.current?.showModal();
									}}
								>
									<span className="min-w-0 wrap-anywhere">{nameTitle}</span>
									<Pencil size={14} aria-hidden="true" />
								</button>
							</h2>
							{googleAccount && (
								<span className="profile-google-badge">
									{messages.googleSso}
								</span>
							)}
						</div>
					</div>
					{!feedback?.error && messageFor("avatar")}
					{!feedback?.error && messageFor("name")}
					<dl className="m-0 grid gap-3">
						{details.map(
							([label, value]) =>
								value && (
									<div className="border-t border-line pt-3" key={label}>
										<dt className="text-sm font-semibold text-muted">
											{label}
										</dt>
										<dd className="m-0 mt-1 wrap-anywhere">{value}</dd>
									</div>
								),
						)}
					</dl>

					<p className="profile-account-id mt-5 mb-0 text-xs wrap-anywhere">
						{messages.accountId} <span className="font-mono">{user.id}</span>
					</p>
				</section>

				<div className="grid min-w-0 gap-4">
					<section
						className="panel profile-panel"
						aria-labelledby="profile-password-title"
					>
						<h2 id="profile-password-title">{messages.password}</h2>
						{googleAccount ? (
							<p className="field-hint">{messages.passwordManagedByGoogle}</p>
						) : (
							<form
								onSubmit={savePassword}
								aria-busy={pending === "password"}
								noValidate
							>
								<label htmlFor="profile-current-password">
									{messages.currentPassword}
								</label>
								<PasswordField
									id="profile-current-password"
									name="currentPassword"
									autoComplete="current-password"
									showLabel={messages.showPassword}
									hideLabel={messages.hidePassword}
									required
									disabled={busy}
								/>
								<label htmlFor="profile-new-password">
									{messages.newPassword}
								</label>
								<PasswordField
									id="profile-new-password"
									name="newPassword"
									autoComplete="new-password"
									showLabel={messages.showPassword}
									hideLabel={messages.hidePassword}
									aria-describedby="profile-password-hint"
									required
									disabled={busy}
								/>
								<p className="field-hint" id="profile-password-hint">
									{messages.passwordHint}
								</p>
								<label htmlFor="profile-confirm-password">
									{messages.confirmPassword}
								</label>
								<PasswordField
									id="profile-confirm-password"
									name="confirmation"
									autoComplete="new-password"
									showLabel={messages.showConfirmPassword}
									hideLabel={messages.hideConfirmPassword}
									required
									disabled={busy}
								/>
								{messageFor("password")}
								<button
									className="primary-button justify-self-start"
									type="submit"
									disabled={busy}
								>
									{pending === "password"
										? messages.working
										: messages.changePassword}
								</button>
							</form>
						)}
					</section>

					<section
						className="panel profile-panel"
						aria-labelledby="delete-account-title"
					>
						<h2 id="delete-account-title">{messages.deleteAccount}</h2>
						<p className="field-hint">{messages.deleteAccountWarning}</p>
						<button
							className="secondary-button profile-delete-trigger mt-3"
							type="button"
							disabled={busy}
							onClick={() => {
								setFeedback(null);
								deleteDialog.current?.showModal();
							}}
						>
							{messages.deleteAccount}
						</button>
					</section>
				</div>
			</div>

			<dialog
				className="panel profile-dialog"
				ref={nameDialog}
				aria-labelledby="name-dialog-title"
				onCancel={(event) => {
					if (busy) event.preventDefault();
				}}
			>
				<h2 id="name-dialog-title">{messages.editDisplayName}</h2>
				<form
					onSubmit={saveDisplayName}
					aria-busy={pending === "name"}
					noValidate
				>
					<DisplayNameField
						id="profile-display-name"
						language={language}
						value={displayName}
						disabled={busy}
						error={nameError}
						onChange={(value) => {
							setDisplayName(value);
							setFeedback(null);
						}}
					/>
					<div className="flex flex-wrap justify-end gap-2 pt-2">
						<button
							className="secondary-button"
							type="button"
							disabled={busy}
							onClick={() => nameDialog.current?.close()}
						>
							{messages.cancel}
						</button>
						<button
							className="primary-button"
							type="submit"
							disabled={busy || !displayNameChanged}
						>
							{pending === "name" ? messages.working : messages.saveDisplayName}
						</button>
					</div>
				</form>
			</dialog>

			<dialog
				className="panel profile-dialog profile-avatar-dialog"
				ref={avatarDialog}
				aria-labelledby="avatar-dialog-title"
				onCancel={(event) => {
					if (busy) event.preventDefault();
				}}
			>
				<h2 id="avatar-dialog-title">{messages.chooseAvatar}</h2>
				<form onSubmit={saveAvatar} aria-busy={pending === "avatar"}>
					<fieldset className="profile-avatar-fieldset" disabled={busy}>
						<legend className="sr-only">{messages.avatar}</legend>
						<div className="profile-avatar-grid">
							{avatars.map((avatar, index) => (
								<label className="profile-avatar-option" key={avatar.id}>
									<input
										className="sr-only"
										type="radio"
										name="avatar"
										value={avatar.id}
										checked={avatar.id === avatarId}
										onChange={() => setAvatarId(avatar.id)}
									/>
									<span className="sr-only">
										{messages.avatar} {index + 1}
									</span>
									<img
										className="profile-avatar"
										src={avatar.image}
										alt=""
										width="64"
										height="64"
										loading="lazy"
									/>
									{avatar.id === avatarId && (
										<Check
											className="profile-avatar-check"
											size={16}
											aria-hidden="true"
										/>
									)}
								</label>
							))}
						</div>
					</fieldset>
					{feedback?.error && messageFor("avatar")}
					<div className="flex flex-wrap justify-end gap-2 pt-2">
						<button
							className="secondary-button"
							type="button"
							disabled={busy}
							onClick={() => avatarDialog.current?.close()}
						>
							{messages.cancel}
						</button>
						<button
							className="primary-button"
							type="submit"
							disabled={busy || !avatarChanged}
						>
							{pending === "avatar" ? messages.working : messages.saveAvatar}
						</button>
					</div>
				</form>
			</dialog>

			<dialog
				className="panel profile-dialog"
				ref={deleteDialog}
				aria-labelledby="delete-dialog-title"
				aria-describedby="delete-dialog-warning"
				onCancel={(event) => {
					if (busy) event.preventDefault();
				}}
			>
				<h2 id="delete-dialog-title">{messages.confirmAccountDeletion}</h2>
				<p className="field-hint" id="delete-dialog-warning">
					{messages.deleteAccountWarning}
				</p>
				<form
					className="mt-4"
					onSubmit={confirmDeletion}
					aria-busy={pending === "delete"}
				>
					{messageFor("delete")}
					<div className="flex flex-wrap justify-end gap-2">
						<button
							className="secondary-button"
							type="button"
							disabled={busy}
							onClick={() => deleteDialog.current?.close()}
						>
							{messages.cancel}
						</button>
						<button
							className="profile-delete-confirm"
							type="submit"
							disabled={busy}
						>
							{pending === "delete"
								? messages.working
								: messages.deletePermanently}
						</button>
					</div>
				</form>
			</dialog>
		</div>
	);
}
