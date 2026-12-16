import { ChevronDown, Settings, X, Lock, Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DEFAULT_ROOM_SEAT_ORDER, ROOM_SEAT_ORDERS } from "../../../shared/room-seats.mjs";
import type { roomSeatText } from "../i18n/roomLobbyText";
import { DEFAULT_ROOM_PACE, ROOM_PACES, roomPaceText, type RoomPace, type RoomPaceOptions } from "../i18n/roomPaceText";
import type { Language } from "../i18n/translations";
import { MemberAvatar } from "./MemberAvatar";
import { ModalDialog } from "./ModalDialog";
import { RoomPaceLabel } from "./RoomPaceLabel";

const radioOptionClass = "flex min-w-24 flex-[1_0_auto] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-2 text-center text-sm font-semibold text-muted has-checked:border-positive-line has-checked:bg-positive-surface has-checked:text-positive";

const roomSettingsSchema = z.object({
	name: z.string().trim().min(1),
	password: z.string().optional(),
	maxPlayers: z.number().min(2).max(4),
	maxScore: z.number().optional(),
	allowSpectators: z.boolean(),
	spectatorCanSeeRoles: z.boolean().optional(),
	firstPlayerMode: z.enum(["rotating", "randomized", "loser-first"]),
	seatOrder: z.enum(ROOM_SEAT_ORDERS).optional(),
	wordLanguage: z.string().optional(),
	pace: z.enum(ROOM_PACES).optional(),
});

export type RoomSettings = z.infer<typeof roomSettingsSchema>;
type Mode = RoomSettings["firstPlayerMode"];

type SettingsLabel =
	| "roomSettings"
	| "createRoom"
	| "close"
	| "roomName"
	| "roomNameRequired"
	| "private"
	| "public"
	| "changeRoomPassword"
	| "password"
	| "publicRoomHint"
	| "optionalPassword"
	| "maxPlayers"
	| "firstPlayerMode"
	| "firstPlayerModeHelp"
	| "allowSpectators"
	| "hostMustPlay"
	| "removeSpectatorsConfirm"
	| "cancel"
	| "confirm"
	| "save"
	| "create";

export interface RoomSettingsDialogProps<FirstTurn extends string = Mode> {
	t: (key: SettingsLabel) => string;
	firstPlayerOptions: { value: FirstTurn; label: string; description: string }[];
	defaultFirstPlayerMode?: FirstTurn;
	seatOrderText?: typeof roomSeatText.en;
	playerCounts?: readonly number[];
	playerCountDropdown?: boolean;
	spectatorRolesLabel?: string;
	wordList?: { label: string; options: readonly { value: string; label: string }[] };
	maxScoreOptions?: { label: string; values: readonly [number, ...number[]] };
	paceSettings?: {
		language: Language;
		options: RoomPaceOptions;
		help?: { label: string; descriptions: Partial<Record<RoomPace, string>> };
	};
	minimumPlayersLabel: (count: number) => string;
	pending?: boolean;
	disableSubmit?: boolean;
	error?: string;
	/** Current room configuration pre-fills the form */
	currentSettings?: Omit<RoomSettings, "firstPlayerMode"> & { firstPlayerMode: FirstTurn };
	isPrivate?: boolean;
	defaultRoomName?: string; // used only in create mode, ignored if currentSettings is provided
	/** Minimum allowed maxPlayers (= current number of players in-room) */
	minPlayers?: number;
	spectators?: { userId: string; displayName: string; avatarId: string }[];
	isSpectator?: boolean;
	onClose: () => void;
	onSave: (data: Omit<RoomSettings, "firstPlayerMode"> & { firstPlayerMode: FirstTurn }, confirmRemoveSpectators?: boolean) => void;
}

export function RoomSettingsDialog<FirstTurn extends string = Mode>({
	t,
	firstPlayerOptions,
	defaultFirstPlayerMode,
	seatOrderText,
	playerCounts = [2, 3, 4],
	playerCountDropdown = false,
	spectatorRolesLabel,
	wordList,
	maxScoreOptions,
	paceSettings,
	minimumPlayersLabel,
	pending = false,
	disableSubmit = false,
	error,
	currentSettings,
	isPrivate = false,
	defaultRoomName,
	minPlayers,
	spectators = [],
	isSpectator = false,
	onClose,
	onSave,
}: RoomSettingsDialogProps<FirstTurn>) {
	const titleId = useId();
	const switchLabelId = useId();
	const roomNameId = useId();
	const passwordId = useId();
	const maxPlayersLabelId = useId();
	const firstPlayerLabelId = useId();
	const paceLabelId = useId();
	const seatOrderLabelId = useId();
	const confirmationTitleId = useId();
	const confirmationDialog = useRef<HTMLDialogElement>(null);
	const cancelRemovalButton = useRef<HTMLButtonElement>(null);
	const [confirmation, setConfirmation] = useState<"toggle" | "save" | null>(
		null,
	);
	const [removalConfirmed, setRemovalConfirmed] = useState(false);
	const [editPassword, setEditPassword] = useState(false);
	const showPasswordInput = !currentSettings || editPassword;
	const paceHelp = paceSettings?.help;
	const {
		register,
		handleSubmit,
		control,
		setValue,
		formState: { errors },
	} = useForm({
		resolver: zodResolver(roomSettingsSchema.extend({
			maxPlayers: z.number().refine((count) => playerCounts.includes(count) && count >= (minPlayers ?? 0)),
			maxScore: z.number().optional().refine((value) =>
				maxScoreOptions ? value !== undefined && maxScoreOptions.values.includes(value) : value === undefined,
			),
			firstPlayerMode: z.string().pipe(
				z.custom<FirstTurn>((mode) => firstPlayerOptions.some(({ value }) => value === mode)),
			),
			wordLanguage: z.string().optional().refine((value) =>
				wordList ? wordList.options.some((option) => option.value === value) : value === undefined,
			),
			pace: roomSettingsSchema.shape.pace.refine((value) =>
				paceSettings ? value !== undefined && paceSettings.options.includes(value) : value === undefined,
			),
		})),
		defaultValues: {
			name: currentSettings?.name || defaultRoomName || "",
			password: "",
			maxPlayers: currentSettings?.maxPlayers ?? playerCounts[playerCounts.length - 1],
			maxScore: currentSettings?.maxScore ?? maxScoreOptions?.values[0],
			allowSpectators: currentSettings?.allowSpectators ?? true,
			spectatorCanSeeRoles: spectatorRolesLabel ? currentSettings?.spectatorCanSeeRoles ?? true : undefined,
			firstPlayerMode: currentSettings?.firstPlayerMode ?? defaultFirstPlayerMode
				?? firstPlayerOptions.find(({ value }) => value === "rotating")?.value ?? firstPlayerOptions[0]?.value,
			seatOrder: seatOrderText ? currentSettings?.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER : undefined,
			wordLanguage: currentSettings?.wordLanguage ?? wordList?.options[0]?.value,
			...(paceSettings && {
				pace: currentSettings?.pace && paceSettings.options.includes(currentSettings.pace)
					? currentSettings.pace : DEFAULT_ROOM_PACE,
			}),
		},
	});
	const allowSpectators = useWatch({ control, name: "allowSpectators" });

	useEffect(() => {
		if (!confirmation) return;
		confirmationDialog.current?.showModal();
		cancelRemovalButton.current?.focus();
	}, [confirmation]);

	const cancelRemoval = () => {
		setValue("allowSpectators", true, { shouldDirty: true });
		setConfirmation(null);
	};

	const saveSettings = (
		data: Omit<RoomSettings, "firstPlayerMode"> & { firstPlayerMode: FirstTurn },
		confirmRemoveSpectators: boolean,
	) => {
		onSave(
			{ ...data, password: showPasswordInput ? data.password : undefined },
			confirmRemoveSpectators,
		);
	};

	const confirmRemoval = () => {
		setRemovalConfirmed(true);
		setConfirmation(null);
		if (confirmation === "save") {
			void handleSubmit((data) => saveSettings(data, true))();
		}
	};

	return (
		<ModalDialog
			titleId={titleId}
			onClose={onClose}
			dismissible={!pending}
			initialFocus='input[name="name"]'
			className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border border-line/50 bg-raised p-0 text-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
		>
			{/* Header */}
			<div className="flex items-center justify-between px-6 py-4 border-b border-line/50">
				<h2
					id={titleId}
					className="m-0 flex items-center gap-2 text-lg font-bold text-ink"
				>
					{currentSettings ? (
						<>
							<Settings
								size={14}
								aria-hidden="true"
								className="inline-block text-muted text-base"
							/>
							{t("roomSettings")}
						</>
					) : (
						t("createRoom")
					)}
				</h2>
				<button
					type="button"
					onClick={onClose}
					disabled={pending}
					className="cursor-pointer rounded border-0 bg-transparent p-1 text-muted hover:text-ink"
					aria-label={t("close")}
				>
					<X size={14} aria-hidden="true" className="inline-block text-lg" />
				</button>
			</div>

			{/* Form */}
			<form
				onSubmit={handleSubmit((data) => {
					if (pending || disableSubmit) return;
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
					<label
						htmlFor={roomNameId}
						className="block text-sm font-medium text-muted mb-2"
					>
						{t("roomName")}
					</label>
					<input
						id={roomNameId}
						{...register("name")}
						type="text"
						className="w-full px-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
					/>
					{errors.name && (
						<p className="text-danger-red text-xs mt-1">
							{t("roomNameRequired")}
						</p>
					)}
				</div>

				{/* Password */}
				{currentSettings && (
					<div className="flex items-center justify-between gap-3 text-sm text-muted">
						<span>{t(isPrivate ? "private" : "public")}</span>
						<label className="flex cursor-pointer items-center gap-2">
							<input
								className="accent-action-green"
								type="checkbox"
								checked={editPassword}
								onChange={(event) => setEditPassword(event.target.checked)}
							/>
							{t("changeRoomPassword")}
						</label>
					</div>
				)}
				{showPasswordInput && (
					<div>
						<label
							htmlFor={passwordId}
							className="block text-sm font-medium text-muted mb-2"
						>
							{t("password")}
							<span className="ml-2 text-xs text-muted font-normal">
								{t("publicRoomHint")}
							</span>
						</label>
						<div className="relative">
							<Lock
								size={14}
								aria-hidden="true"
								className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
							/>
							<input
								id={passwordId}
								{...register("password")}
								type="password"
								autoComplete="new-password"
								placeholder={t("optionalPassword")}
								className="w-full pl-9 pr-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
							/>
						</div>
					</div>
				)}

				{/* Max Players */}
				<div>
					<span
						id={maxPlayersLabelId}
						className="mb-2 block text-sm font-medium text-muted"
					>
						{t("maxPlayers")}
						{minPlayers !== undefined && playerCounts.some((count) => count < minPlayers) && (
							<span className="ml-2 text-xs text-muted font-normal">
								{minimumPlayersLabel(minPlayers)}
							</span>
						)}
					</span>
					<Controller
						name="maxPlayers"
						control={control}
						render={({ field }) => playerCountDropdown ? (
							<div className="relative">
								<select
									aria-labelledby={maxPlayersLabelId}
									name={field.name}
									ref={field.ref}
									onBlur={field.onBlur}
									value={field.value}
									onChange={(event) => field.onChange(Number(event.target.value))}
									className="w-full appearance-none rounded-lg border border-field-line bg-field py-2 pr-9 pl-3 text-sm text-ink"
								>
									{playerCounts.map((count) => (
										<option key={count} value={count} disabled={count < (minPlayers ?? 0)}>{count}</option>
									))}
								</select>
								<ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
							</div>
						) : (
							<div
								role="group"
								aria-labelledby={maxPlayersLabelId}
								className="flex gap-2"
							>
								{playerCounts.map((n) => {
									const disabled = minPlayers && n < minPlayers ? true : false;
									return (
										<button
											key={n}
											type="button"
											disabled={disabled}
											aria-pressed={field.value === n}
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

				{maxScoreOptions && (
					<fieldset className="m-0 min-w-0 border-0 p-0">
						<legend className="mb-2 p-0 text-sm font-medium text-muted">{maxScoreOptions.label}</legend>
						<Controller
							name="maxScore"
							control={control}
							render={({ field }) => (
								<div className="flex flex-wrap gap-2">
									{maxScoreOptions.values.map((value) => (
										<label key={value} className={radioOptionClass}>
											<input
												type="radio"
												name={field.name}
												value={value}
												checked={field.value === value}
												onChange={() => field.onChange(value)}
												className="size-4 shrink-0 accent-action-green"
											/>
											{value}
										</label>
									))}
								</div>
							)}
						/>
					</fieldset>
				)}

				{paceSettings && (
					<fieldset disabled={pending} className="m-0 min-w-0 border-0 p-0">
						<legend className="mb-2 p-0 text-sm font-medium text-muted">
							{paceHelp ? (
								<SettingOptionsHelp
									labelId={paceLabelId}
									label={roomPaceText[paceSettings.language].label}
									helpLabel={paceHelp.label}
									options={paceSettings.options.map((value) => ({
										value,
										label: roomPaceText[paceSettings.language][value],
										description: paceHelp.descriptions[value] ?? "",
									}))}
								/>
							) : roomPaceText[paceSettings.language].label}
						</legend>
						<div className="flex flex-wrap gap-2">
							{paceSettings.options.map((pace) => (
								<label key={pace} className={radioOptionClass}>
									<input type="radio" value={pace} {...register("pace")}
										className="size-4 shrink-0 accent-action-green" />
									<RoomPaceLabel pace={pace} language={paceSettings.language} />
								</label>
							))}
						</div>
					</fieldset>
				)}

				{wordList && (
					<fieldset className="m-0 min-w-0 border-0 p-0 pb-3">
						<legend className="mb-2 p-0 text-sm font-medium text-muted">{wordList.label}</legend>
						<div className="flex flex-wrap gap-2">
							{wordList.options.map(({ value, label }) => (
								<label key={value} className={radioOptionClass}>
									<input type="radio" value={value} {...register("wordLanguage")}
										className="size-4 shrink-0 accent-action-green" />
									<span lang={value}>{label}</span>
								</label>
							))}
						</div>
					</fieldset>
				)}

				{firstPlayerOptions.length > 1 && <fieldset aria-labelledby={firstPlayerLabelId} className="m-0 min-w-0 border-0 p-0">
					<legend className="mb-2 p-0 text-sm font-medium text-muted">
						<SettingOptionsHelp
							labelId={firstPlayerLabelId}
							label={t("firstPlayerMode")}
							helpLabel={t("firstPlayerModeHelp")}
							options={firstPlayerOptions}
						/>
					</legend>
					<div className="flex flex-wrap gap-2">
						{firstPlayerOptions.map(({ value: mode, label }) => (
							<label
								key={mode}
								className={radioOptionClass}
							>
								<input
									className="size-4 shrink-0 accent-action-green"
									type="radio"
									value={mode}
									{...register("firstPlayerMode")}
								/>
								{label}
							</label>
						))}
					</div>
				</fieldset>}

				{seatOrderText && (
					<fieldset aria-labelledby={seatOrderLabelId} className="m-0 min-w-0 border-0 p-0">
						<legend className="mb-2 p-0 text-sm font-medium text-muted">
							<SettingOptionsHelp
								labelId={seatOrderLabelId}
								label={seatOrderText.label}
								helpLabel={seatOrderText.help}
								options={ROOM_SEAT_ORDERS.map((value) => ({ value, ...seatOrderText[value] }))}
							/>
						</legend>
						<div className="flex flex-wrap gap-2">
							{ROOM_SEAT_ORDERS.map((value) => (
								<label key={value} className={radioOptionClass}>
									<input type="radio" value={value} {...register("seatOrder")} className="size-4 shrink-0 accent-action-green" />
									{seatOrderText[value].label}
								</label>
							))}
						</div>
					</fieldset>
				)}

				<div>
					<div className="flex items-center justify-between gap-3 mt-5">
						<span id={switchLabelId} className="text-sm font-medium text-muted">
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
									className="flex cursor-pointer items-center gap-2 rounded border-0 bg-transparent p-0 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50"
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
					{spectatorRolesLabel && allowSpectators && (
						<label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-medium text-muted">
							<input type="checkbox" {...register("spectatorCanSeeRoles")} className="size-4 shrink-0 accent-action-green" />
							{spectatorRolesLabel}
						</label>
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
								<li
									key={member.userId}
									className="flex items-center gap-2 break-all"
								>
									<MemberAvatar avatarId={member.avatarId} size={20} />
									{member.displayName}
								</li>
							))}
						</ul>
						<div className="flex justify-end gap-3">
							<button
								type="button"
								onClick={confirmRemoval}
								className="cursor-pointer rounded bg-danger-fill px-4 py-2 text-sm"
							>
								{t("confirm")}
							</button>
							<button
								type="button"
								ref={cancelRemovalButton}
								onClick={cancelRemoval}
								className="cursor-pointer rounded bg-raised px-4 py-2 text-sm"
							>
								{t("cancel")}
							</button>
						</div>
					</dialog>
				)}

				{error && (
					<p role="alert" className="m-0 text-sm text-danger-red">
						{error}
					</p>
				)}

				{/* Actions */}
				<div className="flex gap-3 pt-1">
					<button
						type="submit"
						disabled={pending || disableSubmit}
						className="flex-1 border-0 py-2 px-4 bg-action-blue hover:enabled:bg-action-blue-hover text-white font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
					>
						{currentSettings ? t("save") : t("create")}
					</button>
					<button
						type="button"
						onClick={onClose}
						disabled={pending}
						className="flex-1 py-2 px-4 bg-surface hover:bg-raised border border-line text-muted font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
					>
						{t("cancel")}
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}

function SettingOptionsHelp({ labelId, label, helpLabel, options }: {
	labelId: string;
	label: string;
	helpLabel: string;
	options: readonly { value: string; label: string; description: string }[];
}) {
	const helpId = useId();
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const open = hovered || focused || expanded;

	function closeHelp() {
		setHovered(false);
		setFocused(false);
		setExpanded(false);
	}

	return (
		<span className="relative inline-flex items-center gap-2" onPointerLeave={() => setHovered(false)}>
			<span id={labelId}>{label}</span>
			<button
				type="button"
				aria-label={helpLabel}
				aria-expanded={open}
				aria-controls={helpId}
				aria-describedby={open ? helpId : undefined}
				onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
				onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
				onBlur={closeHelp}
				onClick={() => {
					if (open) closeHelp();
					else setExpanded(true);
				}}
				onKeyDown={(event) => {
					if (event.key !== "Escape" || !open) return;
					event.preventDefault();
					event.stopPropagation();
					closeHelp();
				}}
				className="grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-raised text-muted hover:text-ink"
			>
				<Info size={16} aria-hidden="true" />
			</button>
			<span id={helpId} role="tooltip" hidden={!open} className="absolute top-full left-0 z-10 w-[min(18rem,calc(100vw-5rem))] space-y-2 rounded-lg border border-line bg-paper p-3 text-xs font-normal text-ink shadow-lg">
				{options.map(({ value, label, description }) => (
					<span key={value} className="block"><strong>{label}</strong> · {description}</span>
				))}
			</span>
		</span>
	);
}
