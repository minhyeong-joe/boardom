import { Settings, X, Lock, Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useI18n } from "../i18n";
import { MemberAvatar } from "../../../components/MemberAvatar";
import type { RoomDetail } from "../sockets/contract";

// ─── Schema + types ────────────────────────────────────────────────────────

const roomSettingsSchema = z.object({
	name: z.string().min(1, "Room name is required"),
	password: z.string().optional(),
	maxPlayers: z.number().min(2).max(4),
	allowSpectators: z.boolean(),
	pace: z.enum(["chill", "slow", "fast"]),
	firstPlayerMode: z.enum(["rotating", "randomized"]),
});

export type RoomSettingsFormData = z.infer<typeof roomSettingsSchema>;

// ─── Shared option lists ───────────────────────────────────────────────────

export type GamePace = "chill" | "slow" | "fast";

// ─── Component ─────────────────────────────────────────────────────────────

interface RoomSettingsModalProps {
	/** Current room configuration pre-fills the form */
	currentSettings?: RoomSettingsFormData;
	isPrivate?: boolean;
	defaultRoomName?: string; // used only in create mode, ignored if currentSettings is provided
	/** Minimum allowed maxPlayers (= current number of players in-room) */
	minPlayers?: number;
	spectators?: RoomDetail["spectators"];
	isSpectator?: boolean;
	onClose: () => void;
	onSave: (
		data: RoomSettingsFormData,
		confirmRemoveSpectators?: boolean,
	) => void;
}

export function RoomSettingsModal({
	currentSettings,
	isPrivate = false,
	defaultRoomName,
	minPlayers,
	spectators = [],
	isSpectator = false,
	onClose,
	onSave,
}: RoomSettingsModalProps) {
	const { t } = useI18n();
	const switchLabelId = useId();
	const roomNameId = useId();
	const passwordId = useId();
	const firstPlayerHelpId = useId();
	const confirmationTitleId = useId();
	const confirmationDialog = useRef<HTMLDialogElement>(null);
	const [confirmation, setConfirmation] = useState<"toggle" | "save" | null>(
		null,
	);
	const [removalConfirmed, setRemovalConfirmed] = useState(false);
	const [editPassword, setEditPassword] = useState(false);
	const showPasswordInput = !currentSettings || editPassword;
	const {
		register,
		handleSubmit,
		control,
		setValue,
		formState: { errors },
	} = useForm<RoomSettingsFormData>({
		resolver: zodResolver(roomSettingsSchema),
		defaultValues: {
			name: currentSettings?.name || defaultRoomName || "",
			password: "",
			maxPlayers: currentSettings?.maxPlayers || 4,
			allowSpectators: currentSettings?.allowSpectators ?? true,
			pace: currentSettings?.pace || "chill",
			firstPlayerMode: currentSettings?.firstPlayerMode ?? "rotating",
		},
	});

	useEffect(() => {
		if (confirmation) confirmationDialog.current?.showModal();
	}, [confirmation]);

	// Close on Escape
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !confirmationDialog.current?.open) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onClose]);

	const cancelRemoval = () => {
		setValue("allowSpectators", true, { shouldDirty: true });
		setConfirmation(null);
	};

	const saveSettings = (data: RoomSettingsFormData, confirmRemoveSpectators: boolean) => {
		onSave({ ...data, password: showPasswordInput ? data.password : undefined }, confirmRemoveSpectators);
	};

	const confirmRemoval = () => {
		setRemovalConfirmed(true);
		setConfirmation(null);
		if (confirmation === "save") {
			void handleSubmit((data) => saveSettings(data, true))();
		}
	};

	return (
		<div
			className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4"
			aria-modal="true"
			role="dialog"
		>
			{/* Backdrop */}
			<div
				className="absolute inset-0 bg-black/60 backdrop-blur-sm"
				onClick={onClose}
			/>

			{/* Modal card */}
			<div className="relative max-h-full w-full max-w-md overflow-y-auto bg-raised/90 backdrop-blur-sm rounded-lg shadow-2xl border border-line/50">
				{/* Header */}
				<div className="flex items-center justify-between px-6 py-4 border-b border-line/50">
					<h2 className="text-lg font-bold text-ink flex items-center gap-2">
						{currentSettings ? (
							<>
								<Settings size={14} aria-hidden="true" className="inline-block text-muted text-base" />
								{t("roomSettings")}
							</>
						) : (
							t("createRoom")
						)}
					</h2>
					<button
						type="button"
						onClick={onClose}
						className="text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
						aria-label={t("close")}
					>
						<X size={14} aria-hidden="true" className="inline-block text-lg" />
					</button>
				</div>

				{/* Form */}
				<form
					onSubmit={handleSubmit((data) => {
						if (
							currentSettings?.allowSpectators &&
							!data.allowSpectators &&
							spectators.length > 0 &&
							!removalConfirmed
						) {
							setConfirmation("save");
							return;
						}
						saveSettings(data, removalConfirmed && !data.allowSpectators);
					})}
					className="px-6 py-5 space-y-5"
				>
					{/* Room Name */}
					<div>
						<label htmlFor={roomNameId} className="block text-sm font-medium text-muted mb-2">
							{t("roomName")}
						</label>
						<input
							id={roomNameId}
							{...register("name")}
							type="text"
							className="w-full px-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
						/>
						{errors.name && (
							<p className="text-danger-red text-xs mt-1">{errors.name.message}</p>
						)}
					</div>

					{/* Password */}
					{currentSettings && (
						<div className="flex items-center justify-between gap-3 text-sm text-muted">
							<span>{t(isPrivate ? "private" : "public")}</span>
							<label className="flex cursor-pointer items-center gap-2">
								<input className="accent-action-green" type="checkbox" checked={editPassword} onChange={(event) => setEditPassword(event.target.checked)} />
								{t("changeRoomPassword")}
							</label>
						</div>
					)}
					{showPasswordInput && <div>
						<label htmlFor={passwordId} className="block text-sm font-medium text-muted mb-2">
							{t("password")}
							<span className="ml-2 text-xs text-muted font-normal">
								{t("publicRoomHint")}
							</span>
						</label>
						<div className="relative">
							<Lock size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
							<input
								id={passwordId}
								{...register("password")}
								type="password"
								autoComplete="new-password"
								placeholder={t("optionalPassword")}
								className="w-full pl-9 pr-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
							/>
						</div>
					</div>}

					{/* Max Players */}
					<div>
						<label className="block text-sm font-medium text-muted mb-2">
							{t("maxPlayers")}
							{minPlayers && minPlayers > 2 && (
								<span className="ml-2 text-xs text-muted font-normal">
									(min {minPlayers} — room is occupied)
								</span>
							)}
						</label>
						<Controller
							name="maxPlayers"
							control={control}
							render={({ field }) => (
								<div className="flex gap-2">
									{[2, 3, 4].map((n) => {
										const disabled =
											minPlayers && n < minPlayers ? true : false;
										return (
											<button
												key={n}
												type="button"
												disabled={disabled}
												onClick={() => !disabled && field.onChange(n)}
												className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition-colors duration-150 ${
													disabled
														? "bg-paper/60 border-line text-muted cursor-not-allowed"
														: field.value === n
															? "bg-action-blue border-blue-500 text-white cursor-pointer"
															: "bg-surface border-line text-muted hover:border-field-line cursor-pointer"
												}`}
											>
												{n}
											</button>
										);
									})}
								</div>
							)}
						/>
					</div>

					<fieldset className="min-w-0">
						<legend className="mb-2 text-sm font-medium text-muted">
							<span className="inline-flex items-center gap-2">
								{t("firstPlayerMode")}
								<span className="group relative inline-flex">
									<button
										type="button"
										aria-label={t("firstPlayerModeHelp")}
										aria-describedby={firstPlayerHelpId}
										className="cursor-help rounded-full text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-focus-blue"
									>
										<Info size={14} aria-hidden="true" className="inline-block" />
									</button>
									<span
										id={firstPlayerHelpId}
										role="tooltip"
										className="pointer-events-none invisible absolute top-full -left-16 z-10 mt-2 grid w-64 max-w-[calc(100vw-5rem)] gap-2 rounded-lg border border-line bg-paper p-3 text-xs font-normal text-ink shadow-lg group-hover:visible group-focus-within:visible"
									>
										<span><strong>{t("rotating")}</strong> · {t("rotatingOrderHelp")}</span>
										<span><strong>{t("randomized")}</strong> · {t("randomizedOrderHelp")}</span>
									</span>
								</span>
							</span>
						</legend>
						<div className="grid grid-cols-2 gap-2">
							{(["rotating", "randomized"] as const).map((mode) => (
								<label key={mode} className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface px-2 py-2 text-center text-sm font-semibold text-muted has-checked:border-positive-line has-checked:bg-positive-surface has-checked:text-positive">
									<input className="size-4 shrink-0 accent-action-green" type="radio" value={mode} {...register("firstPlayerMode")} />
									{t(mode)}
								</label>
							))}
						</div>
					</fieldset>

					<div>
						<div className="flex items-center justify-between gap-3">
							<span
								id={switchLabelId}
								className="text-sm font-medium text-muted"
							>
								{t("allowSpectators")}
							</span>
							<Controller
								name="allowSpectators"
								control={control}
								render={({ field }) => (
									<button
										type="button"
										role="switch"
										aria-labelledby={switchLabelId}
										aria-checked={field.value}
										disabled={isSpectator}
										onClick={() => {
											const enabled = !field.value;
											field.onChange(enabled);
											setRemovalConfirmed(false);
											if (!enabled && spectators.length > 0)
												setConfirmation("toggle");
										}}
										className="flex cursor-pointer items-center gap-2 rounded text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50"
									>
										<span
											aria-hidden="true"
											className={`relative h-6 w-11 rounded-full border border-field-line transition-colors ${field.value ? "bg-action-green" : "bg-raised"}`}
										>
											<span
												className={`absolute left-0.5 top-0.75 h-4 w-4 rounded-full transition-transform ${field.value ? "translate-x-5 bg-white" : "bg-muted"}`}
											/>
										</span>
									</button>
								)}
							/>
						</div>
						{isSpectator && (
							<p className="mt-1 text-xs text-muted">{t("hostMustPlay")}</p>
						)}
					</div>

					{confirmation && (
						<dialog
							ref={confirmationDialog}
							aria-labelledby={confirmationTitleId}
							onCancel={(event) => {
								event.preventDefault();
								cancelRemoval();
							}}
							className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-line bg-paper p-6 text-ink backdrop:bg-black/60"
						>
							<p id={confirmationTitleId} className="font-semibold">
								{t("removeSpectatorsConfirm")}
							</p>
							<ul className="my-4 max-h-40 overflow-y-auto text-sm text-muted">
								{spectators.map((member) => (
									<li key={member.userId} className="flex items-center gap-2 break-all">
										<MemberAvatar avatarId={member.avatarId} size={20} />{member.displayName}
									</li>
								))}
							</ul>
							<div className="flex justify-end gap-3">
								<button
									type="button"
									autoFocus
									onClick={cancelRemoval}
									className="cursor-pointer rounded bg-raised px-4 py-2 text-sm"
								>
									{t("cancel")}
								</button>
								<button
									type="button"
									onClick={confirmRemoval}
									className="cursor-pointer rounded bg-danger-fill px-4 py-2 text-sm"
								>
									{t("confirm")}
								</button>
							</div>
						</dialog>
					)}

					{/* Actions */}
					<div className="flex gap-3 pt-1">
						<button
							type="button"
							onClick={onClose}
							className="flex-1 py-2 px-4 bg-surface hover:bg-raised border border-line text-muted font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
						>
							{t("cancel")}
						</button>
						<button
							type="submit"
							className="flex-1 py-2 px-4 bg-action-blue hover:bg-action-blue-hover text-white font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
						>
							{currentSettings ? t("save") : t("create")}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
