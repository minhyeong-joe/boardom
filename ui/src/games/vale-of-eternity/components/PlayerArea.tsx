import { Trash2, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IdleIndicator } from "../../../components/IdleIndicator";
import type {
	Card,
	Player,
	Phase,
	StoneCount,
	GameStatus,
} from "../types/game";
import { CardStack, CardImage } from "./CardStack";
import { StoneRow } from "./StoneRow";
import { PaymentModal } from "./PaymentModal";
import { useI18n } from "../i18n";
import { MemberAvatar } from "../../../components/MemberAvatar";

function ordinal(n: number) {
	if (n === 1) return "1st";
	if (n === 2) return "2nd";
	if (n === 3) return "3rd";
	return `${n}th`;
}

// ─── Player avatar sprite ──────────────────────────────────────────────────

export function PlayerAvatar({ color, size }: { color: string; size: number }) {
	const scale = size / 90; // 90 is the sprite's native size
	return (
		<div
			style={{
				width: size,
				height: size,
				overflow: "hidden",
				position: "relative",
				flexShrink: 0,
			}}
			className="rounded-full"
		>
			<div
				className={`vale-sprite player-${color} absolute`}
				style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
			/>
		</div>
	);
}

// ─── Shared types ─────────────────────────────────────────────────────────

interface PlayerAreaProps {
	player: Player;
	isSelf: boolean;
	disableCardExpansion?: boolean;
	isMyTurn?: boolean;
	/** True when this player is the active player (derived from activePlayerId) */
	isActive?: boolean;
	/** Current game phase — needed to decide which actions are available */
	phase?: Phase | "";
	round?: number | null;
	gameStatus?: GameStatus;
	isHost?: boolean;
	isReady?: boolean;
	isIdle?: boolean;
	onOpenProfile?: () => void;
	/** 1-based turn order for this player in the current round */
	turnNumber?: number;
	/** Called with cardId + payment when player summons a hand card */
	onSummon?: (cardId: number, payment: StoneCount) => void;
	/** Called with cardId + payment when player removes a summoned card */
	onRemove?: (cardId: number, payment: StoneCount) => void;
	/** Called with cardId when player activates a summoned card's active effect */
	onActivate?: (cardId: number) => void;
	/** Called when player ends their turn */
	onEndTurn?: () => void;
	/** Card IDs the player can activate during Genie's instant effect (action phase) */
	genieActivationOptions?: number[];
}

// ─── Compact opponent card ────────────────────────────────────────────────

export function ValePlayerAvatar({ player, size }: { player: Pick<Player, "avatarId" | "color">; size: number }) {
	if (!player.avatarId) return <PlayerAvatar color={player.color} size={size} />;
	return (
		<span className="relative inline-flex shrink-0">
			<MemberAvatar avatarId={player.avatarId} size={size} />
			<span className="absolute -right-0.5 -bottom-0.5 rounded-full ring-1 ring-paper">
				<PlayerAvatar color={player.color} size={Math.round(size / 2)} />
			</span>
		</span>
	);
}

function PlayerProfileTrigger({ children, onOpen, className, label }: {
	children: React.ReactNode;
	onOpen?: () => void;
	className?: string;
	label?: string;
}) {
	if (!onOpen) return <span className={className}>{children}</span>;
	return (
		<button
			type="button"
			aria-haspopup="dialog"
			aria-label={label}
			className={`min-w-0 cursor-pointer rounded-sm hover:underline ${className ?? ""}`}
			onClick={(event) => {
				event.stopPropagation();
				onOpen();
			}}
		>
			{children}
		</button>
	);
}

function CompactPlayerArea({
	player,
	disableCardExpansion,
	isActive,
	gameStatus,
	isHost,
	isReady,
	isIdle,
	onOpenProfile,
	round,
	turnNumber,
}: {
	player: Player;
	disableCardExpansion?: boolean;
	isActive: boolean;
	gameStatus?: GameStatus;
	isHost?: boolean;
	isReady?: boolean;
	isIdle?: boolean;
	onOpenProfile?: () => void;
	round: number | null;
	turnNumber?: number;
}) {
	const { t } = useI18n();
	// For opponents: hand is face-down, modelled as N placeholder cards
	const handPlaceholders: Card[] = Array.from(
		{ length: player.handCount },
		(_, i) => ({
			id: -i - 1,
			name: "?",
			family: "fire" as const,
			cost: 0,
			effects: [],
			imagePath: "",
		}),
	);

	return (
		<div
			className={`
                vale-game-surface bg-raised/50 backdrop-blur-sm rounded-lg border p-2.5 flex flex-col gap-2
                ${
									isActive
										? "border-amber-500/60 ring-1 ring-amber-500/30"
										: "vale-board-area border-line/50"
								}
            `}
		>
			{/* Top row: avatar + name + score */}
			<div className="flex items-center gap-2">
				<PlayerProfileTrigger onOpen={onOpenProfile} label={player.username} className="flex shrink-0">
					<ValePlayerAvatar player={player} size={44} />
				</PlayerProfileTrigger>
				<div className="flex flex-col min-w-0 flex-1">
					<div className="flex items-center gap-1.5 flex-wrap">
						<PlayerProfileTrigger onOpen={onOpenProfile} className="text-ink text-xs font-semibold truncate">
							{player.username}
						</PlayerProfileTrigger>
						{isIdle && <IdleIndicator label={t("memberIdle")} />}
						{gameStatus === "waiting" &&
							(isHost ? (
								<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-positive-surface text-positive border border-positive-line">
									{t("hostBadge")}
								</span>
							) : isReady ? (
								<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-positive-surface text-positive border border-positive-line">
									{t("readyBadge")}
								</span>
							) : (
								<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-warning-surface text-warning border border-warning-line">
									{t("notReadyBadge")}
								</span>
							))}
						{/* {player.isFirstPlayer && (
							<span className="text-warning text-[9px] font-bold">★1st</span>
						)} */}
						{turnNumber !== undefined && (
							<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-raised/80 text-muted border border-line/50">
								{ordinal(turnNumber)}
							</span>
						)}
						{isActive && (
							<span className="inline-block w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse flex-shrink-0" />
						)}
					</div>
					<span
						className="text-muted text-[10px]"
						data-anim={`score-${player.id}`}
					>
						{player.score} {t("pts")}
					</span>
				</div>
			</div>

			{/* Stones */}
			<div data-anim={`stones-${player.id}`}>
				<StoneRow
					stones={player.stones}
					size="sm"
					stoneValueBonus={player.stoneValueBonus}
					stoneOverrides={player.stoneOverrides}
				/>
			</div>

			{/* Cards row */}
			<div className="flex items-start gap-2 min-w-0">
				{/* Summoned — flex-1 so it fills the available space */}
				<div className="flex flex-col gap-1 flex-1 min-w-0">
					<span className="text-muted text-[9px] uppercase tracking-wide">
						{t("summoned")} ({player.summonedCards.length}{" "}
						{round ? `/ ${round}` : ""})
					</span>
					<CardStack
						cards={player.summonedCards}
						faceDown={false}
						label={`${player.username} - ${t("summoned")}`}
						emptyText={t("none")}
						stretch={true}
						noExpand={disableCardExpansion}
					/>
				</div>

				{/* Hand (hidden) */}
				<div
					className="flex flex-col gap-1 flex-shrink-0"
					data-anim={`hand-${player.id}`}
				>
					<span className="text-muted text-[9px] uppercase tracking-wide">
						{t("hand")} ({player.handCount})
					</span>
					<CardStack
						cards={handPlaceholders}
						faceDown={true}
						label={`${player.username} - ${t("hand")}`}
						emptyText={t("none")}
						maxVisible={3}
						noExpand={true}
					/>
				</div>
			</div>
		</div>
	);
}

// ─── Small card tile with overlaid action button ──────────────────────────

interface CardTileProps {
	card: Card;
	/** Label for the action button — if undefined, no button is shown */
	actionLabel?: string;
	actionClass?: string;
	actionDisabled?: boolean;
	actionDestructive?: boolean;
	onAction?: () => void;
	secondaryLabel?: string;
	secondaryClass?: string;
	onSecondary?: () => void;
}

function CardTile({
	card,
	actionLabel,
	actionClass = "bg-action-gold hover:bg-action-gold-hover",
	actionDisabled = false,
	actionDestructive = false,
	onAction,
	secondaryLabel,
	secondaryClass = "bg-raised hover:bg-interactive",
	onSecondary,
}: CardTileProps) {
	const W = 64 * 1.5,
		H = 95 * 1.5;
	return (
		<div className="relative flex-shrink-0 flex flex-col" style={{ width: W }}>
			<CardImage card={card} width={W} height={H} />
			{(actionLabel || secondaryLabel) && (
				<div className="flex flex-col gap-1 pt-1.5">
					{actionLabel && (
						<button
							disabled={actionDisabled}
							onClick={(e) => {
								e.stopPropagation();
								onAction?.();
							}}
							className={`min-h-11 w-full text-xs font-bold py-1.5 sm:min-h-0 rounded-md ${actionClass} text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed`}
						>
							{actionDestructive && (
								<Trash2 aria-hidden="true" size={14} className="inline-block mr-1.5" />
							)}
							{actionLabel}
						</button>
					)}
					{secondaryLabel && (
						<button
							onClick={(e) => {
								e.stopPropagation();
								onSecondary?.();
							}}
							className={`min-h-11 w-full text-xs font-bold py-1.5 sm:min-h-0 rounded-md ${secondaryClass} text-ink transition-colors cursor-pointer`}
						>
							{secondaryLabel}
						</button>
					)}
				</div>
			)}
		</div>
	);
}

// ─── Full self area ───────────────────────────────────────────────────────

function EndTurnConfirmation({
	onConfirm,
	onCancel,
}: {
	onConfirm: () => void;
	onCancel: () => void;
}) {
	const { t } = useI18n();
	const dialog = useRef<HTMLDialogElement>(null);
	const cancelButton = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		dialog.current?.showModal();
		cancelButton.current?.focus();
	}, []);
	return createPortal(
		<dialog
			ref={dialog}
			aria-labelledby="end-turn-confirmation"
			onCancel={onCancel}
			className="vale-game-surface m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-line bg-paper p-6 text-ink shadow-2xl backdrop:bg-black/60"
		>
			<p id="end-turn-confirmation" className="mb-6 font-semibold">
				{t("endTurnConfirmation")}
			</p>
			<div className="flex justify-end gap-3">
				<button
					type="button"
					onClick={onConfirm}
					className="cursor-pointer rounded-lg bg-action-green px-4 py-2 text-sm font-semibold text-white hover:bg-action-green-hover"
				>
					{t("confirm")}
				</button>
				<button
					type="button"
					ref={cancelButton}
					onClick={onCancel}
					className="cursor-pointer rounded-lg bg-raised px-4 py-2 text-sm hover:bg-interactive"
				>
					{t("cancel")}
				</button>
			</div>
		</dialog>,
		document.body,
	);
}

function EndTurnControl({ onEndTurn }: { onEndTurn?: () => void }) {
	const { t } = useI18n();
	const [confirm, setConfirm] = useState(false);
	return (
		<>
			<button
				type="button"
				onClick={() => setConfirm(true)}
				className="min-h-11 ml-auto shrink-0 self-center cursor-pointer rounded-lg border border-green-500/70 bg-action-green px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-action-green-hover"
			>
				{t("endTurn")}
			</button>
			{confirm && (
				<EndTurnConfirmation
					onCancel={() => setConfirm(false)}
					onConfirm={() => {
						setConfirm(false);
						onEndTurn?.();
					}}
				/>
			)}
		</>
	);
}

function FullPlayerArea({
	player,
	isMyTurn,
	phase,
	round,
	gameStatus,
	isHost,
	isReady,
	isIdle,
	onOpenProfile,
	turnNumber,
	genieActivationOptions,
	onSummon,
	onRemove,
	onActivate,
	onEndTurn,
}: {
	player: Player;
	isMyTurn: boolean;
	phase: Phase | "";
	round: number | null;
	gameStatus?: GameStatus;
	isHost?: boolean;
	isReady?: boolean;
	isIdle?: boolean;
	onOpenProfile?: () => void;
	turnNumber?: number;
	genieActivationOptions?: number[];
	onSummon?: (cardId: number, payment: StoneCount) => void;
	onRemove?: (cardId: number, payment: StoneCount) => void;
	onActivate?: (cardId: number) => void;
	onEndTurn?: () => void;
}) {
	const { t } = useI18n();
	const [pendingSummon, setPendingSummon] = useState<Card | null>(null);
	const [pendingRemove, setPendingRemove] = useState<Card | null>(null);

	const canAct = isMyTurn;
	const isAction = phase === "action";
	const isResolution = phase === "resolution";

	return (
		<div
			className={`
                vale-game-surface bg-raised/40 backdrop-blur-sm rounded-lg border p-3 flex flex-col gap-3
                ${
									isMyTurn
										? "border-amber-500/50 ring-1 ring-amber-500/20"
										: "vale-board-area border-line/50"
								}
            `}
		>
			{/* Header */}
			<div className="flex flex-wrap items-center gap-2 sm:gap-3">
				<PlayerProfileTrigger onOpen={onOpenProfile} label={player.username} className="flex shrink-0">
					<ValePlayerAvatar player={player} size={46} />
				</PlayerProfileTrigger>
				<div className="flex min-w-0 flex-1 flex-col gap-0.5">
					<div className="flex items-center gap-2 flex-wrap">
						<PlayerProfileTrigger onOpen={onOpenProfile} className="text-ink font-bold wrap-anywhere">{player.username}</PlayerProfileTrigger>
						{isIdle && <IdleIndicator label={t("memberIdle")} />}
						{gameStatus === "waiting" &&
							(isHost ? (
								<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-positive-surface text-positive border border-positive-line">
									{t("hostBadge")}
								</span>
							) : isReady ? (
								<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-positive-surface text-positive border border-positive-line">
									{t("readyBadge")}
								</span>
							) : (
								<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-warning-surface text-warning border border-warning-line">
									{t("notReadyBadge")}
								</span>
							))}
						{/* {player.isFirstPlayer && (
							<span className="text-warning text-xs font-bold">
								★ 1st Player
							</span>
						)} */}
						{turnNumber !== undefined && (
							<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-raised/80 text-muted border border-line/50">
								{ordinal(turnNumber)}
							</span>
						)}
						{isMyTurn && (
							<span className="text-warning text-xs font-bold animate-pulse">
								<Zap aria-hidden="true" size={12} className="inline-block mr-1 text-[10px]" />
								{t("yourTurn")}
							</span>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
						<span
							className="text-muted text-sm font-semibold"
							data-anim={`score-${player.id}`}
						>
							{player.score} {t("pts")}
						</span>
						<div data-anim={`stones-${player.id}`}>
							<StoneRow
								stones={player.stones}
								size="sm"
								showEmpty
								stoneValueBonus={player.stoneValueBonus}
								stoneOverrides={player.stoneOverrides}
							/>
						</div>
					</div>
				</div>
				{isMyTurn && isAction && <EndTurnControl onEndTurn={onEndTurn} />}
			</div>

			{/* Cards area — both sections fill width evenly */}
			<div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
				{/* Summoned / area cards */}
				<div className="flex flex-col gap-1.5 flex-1 min-w-0">
					<span className="text-muted text-xs font-medium">
						{t("summoned")} ({player.summonedCards.length}{" "}
						{round ? `/ ${round}` : ""})
					</span>
					{player.summonedCards.length === 0 ? (
						<span className="text-muted text-xs italic">
							{t("noSummonedCards")}
						</span>
					) : (
						<div className="flex flex-wrap gap-1.5">
							{player.summonedCards.map((card) => {
								const hasActive = card.effects.some((e) => e.type === "active");
								const activeUsed = player.activeEffectsUsed.includes(card.id);
								const genieInfeasible =
									card.id === 50 &&
									!player.summonedCards.some(
										(c) =>
											c.id !== 50 && c.effects.some((e) => e.type === "active"),
									);
								return (
									<CardTile
										key={card.id}
										card={card}
										actionLabel={canAct && isAction ? t("remove") : undefined}
										actionClass="bg-danger-fill hover:bg-danger-fill-hover"
										actionDestructive
										onAction={() => setPendingRemove(card)}
										secondaryLabel={
											canAct &&
											hasActive &&
											!activeUsed &&
											((isResolution && !genieInfeasible) ||
												(genieActivationOptions?.includes(card.id) ?? false))
												? t("activate")
												: undefined
										}
										secondaryClass="bg-violet-600/90 hover:bg-violet-500"
										onSecondary={() => onActivate?.(card.id)}
									/>
								);
							})}
						</div>
					)}
				</div>

				<div className="h-px self-stretch bg-interactive/50 sm:h-auto sm:w-px" />

				{/* Hand (visible to self) */}
				<div
					className="flex flex-col gap-1.5 flex-1 min-w-0"
					data-anim={`hand-${player.id}`}
				>
					<span className="text-muted text-xs font-medium">
						{t("hand")} ({player.hand.length})
						<span className="text-muted font-normal ml-1.5 text-[10px]">
							- {t("secretFromOthers")}
						</span>
					</span>
					{player.hand.length === 0 ? (
						<span className="text-muted text-xs italic">
							{t("emptyHand")}
						</span>
					) : (
						<div className="flex flex-wrap gap-1.5">
							{player.hand.map((card) => (
								<CardTile
									key={card.id}
									card={card}
									actionLabel={canAct && isAction ? t("summon") : undefined}
									actionDisabled={player.blockedSummonCardIds?.includes(
										card.id,
									)}
									actionClass="bg-action-gold hover:bg-action-gold-hover"
									onAction={() => setPendingSummon(card)}
								/>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Summon payment modal */}
			{pendingSummon && (
				<PaymentModal
					card={pendingSummon}
					requiredValue={Math.max(
						0,
						pendingSummon.cost -
							(player.costReductionByFamily?.[pendingSummon.family] ?? 0) -
							(player.costReductionAll ?? 0),
					)}
					playerStones={player.stones}
					stoneValueBonus={player.stoneValueBonus}
					stoneOverrides={player.stoneOverrides}
					title={t("summonPayment")}
					confirmLabel={t("summon")}
					onConfirm={(payment) => {
						onSummon?.(pendingSummon.id, payment);
						setPendingSummon(null);
					}}
					onCancel={() => setPendingSummon(null)}
				/>
			)}

			{/* Remove payment modal (cost = round number, stored on card context) */}
			{pendingRemove && (
				<PaymentModal
					card={pendingRemove}
					requiredValue={round ?? 0}
					playerStones={player.stones}
					stoneValueBonus={player.stoneValueBonus}
					stoneOverrides={player.stoneOverrides}
					destructive
					title={t("removePayment")}
					confirmLabel={t("remove")}
					onConfirm={(payment) => {
						onRemove?.(pendingRemove.id, payment);
						setPendingRemove(null);
					}}
					onCancel={() => setPendingRemove(null)}
				/>
			)}
		</div>
	);
}

// ─── Public export ─────────────────────────────────────────────────────────

export function PlayerArea({
	player,
	isSelf,
	disableCardExpansion,
	isMyTurn = false,
	isActive = false,
	phase = "",
	round = 0,
	gameStatus,
	isHost,
	isReady,
	isIdle,
	onOpenProfile,
	turnNumber,
	genieActivationOptions,
	onSummon,
	onRemove,
	onActivate,
	onEndTurn,
}: PlayerAreaProps) {
	if (isSelf) {
		return (
			<FullPlayerArea
				player={player}
				isMyTurn={isMyTurn}
				phase={phase}
				round={round}
				gameStatus={gameStatus}
				isHost={isHost}
				isReady={isReady}
				isIdle={isIdle}
				onOpenProfile={onOpenProfile}
				turnNumber={turnNumber}
				genieActivationOptions={genieActivationOptions}
				onSummon={onSummon}
				onRemove={onRemove}
				onActivate={onActivate}
				onEndTurn={onEndTurn}
			/>
		);
	}
	return (
		<CompactPlayerArea
			player={player}
			disableCardExpansion={disableCardExpansion}
			isActive={isActive}
			gameStatus={gameStatus}
			isHost={isHost}
			isReady={isReady}
			isIdle={isIdle}
			onOpenProfile={onOpenProfile}
			round={round}
			turnNumber={turnNumber}
		/>
	);
}
