import {
	ArrowRight,
	Coins,
	Crosshair,
	HandCoins,
	LockKeyhole,
	UserRoundX,
	type LucideIcon,
} from "lucide-react";
import { COUP_ACTIONS } from "../../../../shared/coup-game.mjs";
import { GameAssetDetails } from "../../components/GameAssetDetails";
import type { Language } from "../../i18n/translations";
import { coupRoleEmblems } from "./assets";
import { coupMatchText, coupText } from "./i18n";
import {
	coupTurnActions,
	type CoupBlockRole,
	type CoupPanelChoice,
	type CoupRole,
	type CoupTurnAction,
} from "./pieces";
import "./actions.css";

export type CoupActionPanelState =
	| { kind: "turn"; disabledReasons?: Partial<Record<CoupTurnAction, string>> }
	| { kind: "challenge" }
	| { kind: "block"; roles: readonly CoupBlockRole[] }
	| { kind: "waiting"; message?: string };

const generalActions = ["income", "foreign-aid", "coup"] as const;
const roleActions = ["tax", "assassinate", "exchange", "steal"] as const;
const generalActionIcons: Partial<Record<CoupTurnAction, LucideIcon>> = {
	income: Coins,
	"foreign-aid": HandCoins,
	coup: Crosshair,
};
const actionGrid = "grid grid-cols-1 gap-2 @min-[13rem]:grid-cols-2";
const tile =
	"coup-action flex min-h-12 w-full min-w-0 items-center gap-2 rounded-lg border border-line bg-paper px-2 py-1.5 text-start text-ink";
const focus =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue";

function ActionIcon({
	icon: Icon,
	role,
}: {
	icon?: LucideIcon;
	role?: CoupRole;
}) {
	if (role) {
		return (
			<img
				src={coupRoleEmblems[role]}
				alt=""
				width={28}
				height={28}
				draggable={false}
				decoding="async"
				className="coup-action-emblem size-7 shrink-0 rounded-md object-contain p-0.5"
			/>
		);
	}
	return Icon ? (
		<span className="grid size-7 shrink-0 place-items-center rounded-md bg-surface text-ink">
			<Icon size={16} aria-hidden="true" />
		</span>
	) : null;
}

function ClaimPill({
	inHand,
	language,
}: {
	inHand: boolean;
	language: Language;
}) {
	const text = coupMatchText[language];
	return (
		<span
			className={`w-fit rounded-full px-1.5 py-0.5 text-xs font-semibold ${
				inHand ? "bg-info-surface text-ink" : "bg-warning-surface text-warning"
			}`}
		>
			{inHand ? text.truthful : text.bluff}
		</span>
	);
}

export function CoupTurnActionTile({
	action,
	language,
	onSelect,
	disabled = false,
	disabledReason,
	inHand,
	onInspect,
}: {
	action: CoupTurnAction;
	language: Language;
	onSelect?: () => void;
	disabled?: boolean;
	disabledReason?: string;
	inHand?: boolean;
	onInspect?: (role?: CoupRole) => void;
}) {
	const text = coupText[language];
	const { coins, role }: { coins?: number; role?: CoupRole } =
		coupTurnActions[action];
	const amount =
		action === "steal"
			? "+1–2"
			: coins === undefined
				? undefined
				: coins > 0
					? `+${coins}`
					: `−${Math.abs(coins)}`;
	const label = text.actions[action];
	const accessibleAmount = action === "steal" ? text.stealAmount : amount;
	const generalHelp: Partial<Record<CoupTurnAction, string>> =
		text.generalActionHelp;
	const actionHelp = role
		? `${text.roles[role]} · ${text.abilities[role]}`
		: generalHelp[action];
	const unavailable = disabled || !!disabledReason;

	return (
		<GameAssetDetails
			language={language}
			label={[
				label,
				accessibleAmount,
				inHand === undefined
					? undefined
					: inHand
						? coupMatchText[language].truthful
						: coupMatchText[language].bluff,
			]
				.filter(Boolean)
				.join(" ")}
			details={
				<span className="mt-1 block text-muted">
					{actionHelp}
					{disabledReason && (
						<span className="mt-1 block font-semibold">{disabledReason}</span>
					)}
				</span>
			}
			wrapperAttributes={{
				title: disabledReason,
				onPointerEnter: () => onInspect?.(role),
				onPointerLeave: () => onInspect?.(),
				onFocus: () => onInspect?.(role),
				onBlur: () => onInspect?.(),
			}}
			onActivate={onSelect}
			activationAttributes={{ disabled: unavailable }}
		>
			<span
				data-role={role}
				className={`${tile} ${unavailable ? "opacity-65" : "hover:bg-raised"}`}
			>
				<ActionIcon icon={generalActionIcons[action]} role={role} />
				<span className="grid min-w-0 flex-1">
					<span className="text-sm leading-tight font-semibold">{label}</span>
					{amount && (
						<span className="text-xs leading-tight text-muted tabular-nums">
							{amount}
						</span>
					)}
					{inHand !== undefined && (
						<ClaimPill inHand={inHand} language={language} />
					)}
				</span>
				{disabledReason && (
					<LockKeyhole
						size={13}
						className="shrink-0 text-muted"
						aria-hidden="true"
					/>
				)}
			</span>
		</GameAssetDetails>
	);
}

function ResponseButton({
	label,
	accessibleLabel,
	role,
	icon,
	onSelect,
	disabled,
	primary,
	inHand,
	language,
	onInspect,
}: {
	label: string;
	accessibleLabel?: string;
	role?: CoupBlockRole;
	icon?: LucideIcon;
	onSelect?: () => void;
	disabled: boolean;
	primary?: boolean;
	inHand?: boolean;
	language: Language;
	onInspect?: (role?: CoupRole) => void;
}) {
	const appearance = `${tile} ${focus} ${primary ? "border-info-line bg-info-surface" : "hover:enabled:bg-raised"} disabled:opacity-65`;
	const content = (
		<>
			<ActionIcon icon={icon} role={role} />
			<span className="grid gap-0.5 text-sm leading-tight font-semibold">
				{label}
				{inHand !== undefined && (
					<ClaimPill language={language} inHand={inHand} />
				)}
			</span>
		</>
	);
	return onSelect ? (
		<button
			type="button"
			data-role={role}
			aria-label={accessibleLabel}
			className={appearance}
			disabled={disabled}
			onClick={onSelect}
			onPointerEnter={() => onInspect?.(role)}
			onPointerLeave={() => onInspect?.()}
			onFocus={() => onInspect?.(role)}
			onBlur={() => onInspect?.()}
		>
			{content}
		</button>
	) : (
		<span data-role={role} className={appearance}>
			{content}
		</span>
	);
}

export function CoupActionPanel({
	language,
	state,
	onChoose,
	disabled = false,
	handRoles,
	onInspect,
}: {
	language: Language;
	state: CoupActionPanelState;
	onChoose?: (choice: CoupPanelChoice) => void;
	disabled?: boolean;
	handRoles?: ReadonlySet<CoupRole>;
	onInspect?: (role?: CoupRole) => void;
}) {
	const text = coupText[language];
	const turnTile = (
		action: CoupTurnAction,
		reasons: Partial<Record<CoupTurnAction, string>> | undefined,
	) => {
		const { role } = COUP_ACTIONS[action];
		return (
			<CoupTurnActionTile
				key={action}
				action={action}
				language={language}
				disabled={disabled}
				inHand={role ? handRoles?.has(role) : undefined}
				onInspect={onInspect}
				disabledReason={reasons?.[action]}
				onSelect={onChoose && (() => onChoose({ type: "declare", action }))}
			/>
		);
	};

	return (
		<section
			aria-label={text.actionPanel}
			className="@container grid min-w-0 content-start gap-2 rounded-xl border border-line bg-surface p-2.5"
		>
			{state.kind === "turn" ? (
				<>
					<div className={`${actionGrid} @min-[21rem]:grid-cols-3`}>
						{generalActions.map((action) =>
							turnTile(action, state.disabledReasons),
						)}
					</div>
					<div className={`${actionGrid} @min-[33rem]:grid-cols-4`}>
						{roleActions.map((action) =>
							turnTile(action, state.disabledReasons),
						)}
					</div>
				</>
			) : state.kind === "waiting" ? (
				<p role="status" className="m-0 px-1 py-2 text-sm text-muted">
					{state.message ?? text.waiting}
				</p>
			) : (
				<>
					{state.kind === "block" && (
						<p className="m-0 px-1 text-sm font-semibold text-ink">
							{text.block}
						</p>
					)}
					<div className="grid w-full max-w-lg grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2">
						{state.kind === "challenge" ? (
							<ResponseButton
								label={text.challenge}
								language={language}
								icon={UserRoundX}
								primary
								disabled={disabled}
								onSelect={onChoose && (() => onChoose({ type: "challenge" }))}
							/>
						) : (
							state.roles.map((role) => (
								<ResponseButton
									key={role}
									role={role}
									label={text.roles[role]}
									language={language}
									onInspect={onInspect}
									inHand={handRoles?.has(role)}
									accessibleLabel={`${text.blockAs(text.roles[role])}${
										handRoles
											? ` · ${
													handRoles.has(role)
														? coupMatchText[language].truthful
														: coupMatchText[language].bluff
												}`
											: ""
									}`}
									disabled={disabled}
									onSelect={
										onChoose && (() => onChoose({ type: "block", role }))
									}
								/>
							))
						)}
						<ResponseButton
							label={text.pass}
							language={language}
							icon={ArrowRight}
							disabled={disabled}
							onSelect={onChoose && (() => onChoose({ type: "pass" }))}
						/>
					</div>
				</>
			)}
		</section>
	);
}
