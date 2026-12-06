import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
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
type ProfileLocationState = {
	returnToPrevious?: boolean;
	roomReconnectDeadline?: number;
};
type SuccessKey = "displayNameSaved" | "avatarSaved" | "passwordChanged";
type PasswordError =
	| "passwordRequired"
	| "invalidPassword"
	| "confirmPasswordRequired"
	| "passwordMismatch";
type Feedback =
	| { action: Action; key: ReturnType<typeof authErrorMessage> }
	| { action: "name"; key: "displayNameRequired" }
	| { action: "password"; key: PasswordError };

export function ProfileScreen({
	user,
	language,
	home,
	loggingOut,
	onUpdate,
	onSessionEnd,
}: ProfileProps) {
	const navigate = useNavigate();
	const { state } = useLocation();
	const { returnToPrevious, roomReconnectDeadline } = (state as ProfileLocationState | null) ?? {};
	const messages = translations[language];
	const [clock, setClock] = useState(Date.now);
	const reconnectSeconds = roomReconnectDeadline === undefined
		? null
		: Math.max(0, Math.ceil((roomReconnectDeadline - clock) / 1000));
	const nameLocked = reconnectSeconds !== null && reconnectSeconds > 0;
	const reconnectNotice = reconnectSeconds === null ? null : (
		<p className="mb-3 rounded-lg border border-warning-line bg-warning-surface px-3 py-2 text-sm text-warning"
			role={reconnectSeconds ? "timer" : "status"}>
			{reconnectSeconds
				? messages.profileReconnectCountdown.replace("{seconds}", String(reconnectSeconds))
				: messages.profileReconnectExpired}
		</p>
	);

	useEffect(() => {
		if (roomReconnectDeadline === undefined) return;
		const timer = window.setInterval(() => {
			const now = Date.now();
			setClock(now);
			if (now >= roomReconnectDeadline) window.clearInterval(timer);
		}, 1000);
		return () => window.clearInterval(timer);
	}, [roomReconnectDeadline]);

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
		feedback?.action === "name" ? feedback.key : null;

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
			<p className="form-error" role="alert">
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
			if (success) toast.success(messages[success]);
		} catch (error) {
			const key = authErrorMessage(error);
			if (key === "sessionUnavailable") onSessionEnd();
			else setFeedback({ action, key });
		} finally {
			setPending(null);
		}
	}

	function saveDisplayName(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy || nameLocked || !displayNameChanged) return;
		if (!Object.values(getDisplayNameChecks(displayName)).every(Boolean)) {
			setFeedback({
				action: "name",
				key: displayName ? "invalidDisplayName" : "displayNameRequired",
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
			setFeedback({ action: "password", key: error });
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
			{returnToPrevious ? (
				<button className="game-back-link cursor-pointer" type="button" onClick={() => navigate(-1)}>
					<ArrowLeft size={16} aria-hidden="true" />
					{roomReconnectDeadline === undefined ? messages.profileBack : messages.profileBackToRoom}
				</button>
			) : (
				<Link className="game-back-link" to={home}>
					<ArrowLeft size={16} aria-hidden="true" />
					{user.displayName ? messages.backToCatalog : messages.backToDisplayNameSetup}
				</Link>
			)}
			<h1>{messages.profile}</h1>
			{reconnectNotice}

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
									title={nameLocked ? undefined : messages.editDisplayName}
									aria-haspopup={nameLocked ? undefined : "dialog"}
									aria-disabled={busy || nameLocked}
									data-locked={nameLocked || undefined}
									onClick={() => {
										if (nameLocked) {
											toast.warning(messages.displayNameChangeUnavailable, {
												id: "display-name-locked",
											});
											return;
										}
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
				{reconnectNotice}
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
				{reconnectNotice}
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
					{messageFor("avatar")}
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
