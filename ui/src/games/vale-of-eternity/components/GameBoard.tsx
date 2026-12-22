import { useId, useRef } from "react";
import type {
	FamilyZone,
	Family,
	Card,
	PlayerColor,
	Player,
	Phase,
} from "../types/game";
import { CardImage, CardBack } from "./CardStack";
import { useI18n } from "../i18n";
import "../game-ui.css";

// ─── Card dimensions in the hunting-ground zone ────────────────────────────

const ZONE_CARD_W = 80 * 1.3;
const ZONE_CARD_H = 118 * 1.3;

// ─── Mini player avatar (for placed markers and flying token) ───────────────

function MiniAvatar({ color, size }: { color: PlayerColor; size: number }) {
	const scale = size / 90; // sprite native size is 90×90
	return (
		<div
			style={{
				width: size,
				height: size,
				overflow: "hidden",
				position: "relative",
				borderRadius: "50%",
			}}
		>
			<div
				className={`vale-sprite player-${color} absolute`}
				style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
			/>
		</div>
	);
}

// ─── Family zone header sprites ────────────────────────────────────────────
// Original: 250×85px. At scale 0.42 → 105×36px visual.

const FAMILY_SPRITE: Record<Family, string> = {
	fire: "fire-cards-header",
	water: "water-cards-header",
	earth: "earth-cards-header",
	wind: "wind-cards-header",
	dragon: "dragon-cards-header",
};

const SELL_REWARD: Record<Family, string> = {
	fire: "3 red",
	earth: "4 red",
	water: "1 blue",
	wind: "1 red + 1 blue",
	dragon: "1 purple",
};

const SELL_REWARD_KO: Record<Family, string> = {
	fire: "빨강 3개",
	earth: "빨강 4개",
	water: "파랑 1개",
	wind: "빨강 1개 + 파랑 1개",
	dragon: "보라 1개",
};

export function FamilyZoneHeader({ family }: { family: Family }) {
	const SCALE = 0.45;
	const W = Math.round(250 * SCALE);
	const H = Math.round(85 * SCALE);
	return (
		<div
			aria-hidden="true"
			style={{
				width: W,
				maxWidth: "100%",
				height: H,
				overflow: "hidden",
				position: "relative",
				flexShrink: 0,
			}}
		>
			<div
				className={`vale-sprite ${FAMILY_SPRITE[family]} absolute`}
				style={{ transform: `scale(${SCALE})`, transformOrigin: "top left" }}
			/>
		</div>
	);
}

const TOKEN_SIZE = 28;

// ─── Individual zone card ──────────────────────────────────────────────────

interface ZoneCardProps {
	card: Card;
	claimedBy: PlayerColor | undefined;
	canClaim: boolean;
	/** True when this card has the current player's marker and it's the action phase */
	isMine: boolean;
	showClaimButton: boolean;
	onClaim: (card: Card) => void;
	onSell: (card: Card) => void;
	onTame: (card: Card) => void;
	isAction: boolean;
	isMyTurn?: boolean;
	animKey?: string;
}

function ZoneCard({
	card,
	claimedBy,
	canClaim,
	isMine,
	showClaimButton,
	onClaim,
	onSell,
	onTame,
	isAction,
	isMyTurn,
	animKey,
}: ZoneCardProps) {
	const { t } = useI18n();
	const isClaimed = claimedBy !== undefined;
	// Show action buttons only if it's action phase, card is marked by current user, and current user is the active action player
	const showActionButtons = isAction && isMine && isMyTurn;

	return (
		<div
			data-anim={animKey}
			className={`relative flex-shrink-0 flex flex-col rounded group ${showClaimButton && canClaim && !isClaimed ? "" : isClaimed ? "cursor-default" : "cursor-not-allowed"}`}
			style={{ width: ZONE_CARD_W }}
		>
			{/* Card face */}
			<div
				className="relative"
				style={{ width: ZONE_CARD_W, height: ZONE_CARD_H }}
			>
				<CardImage card={card} width={ZONE_CARD_W} height={ZONE_CARD_H} />

				{/* Claimed: dim overlay + marker badge */}
				{isClaimed && (
					<>
						<div className="absolute inset-0 rounded bg-black/45 pointer-events-none" />
						<div className="pointer-events-none absolute bottom-1 left-1 z-10 rounded-full ring-2 ring-white/70 shadow-lg">
							<MiniAvatar color={claimedBy} size={(TOKEN_SIZE - 6) * 2} />
						</div>
					</>
				)}
			</div>

			{/* Hunting-phase: claim button below card */}
			{showClaimButton && canClaim && !isClaimed && (
				<button
					type="button"
					onClick={() => onClaim(card)}
					className="min-h-11 w-full text-xs font-bold py-1.5 sm:min-h-0 rounded-md bg-action-gold hover:bg-action-gold-hover text-white transition-colors cursor-pointer mt-1"
				>
					{t("claim")}
				</button>
			)}

			{/* Action-phase: sell / tame buttons below card */}
			{showActionButtons && (
				<div className="flex flex-col gap-1 pt-1.5">
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							onSell(card);
						}}
						className="min-h-11 w-full text-xs font-bold py-1.5 sm:min-h-0 rounded-md bg-action-gold hover:bg-action-gold-hover text-white transition-colors cursor-pointer"
					>
						{t("sell")}
					</button>
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							onTame(card);
						}}
						className="min-h-11 w-full text-xs font-bold py-1.5 sm:min-h-0 rounded-md bg-action-blue hover:bg-action-blue-hover text-white transition-colors cursor-pointer"
					>
						{t("tame")}
					</button>
				</div>
			)}
		</div>
	);
}

// ─── GameBoard ─────────────────────────────────────────────────────────────

interface GameBoardProps {
	zones: FamilyZone[];
	drawPileCount: number;
	discardPileCount: number;
	myPlayerColor?: PlayerColor;
	/** The socket userId of the current UI user */
	myUserId?: string;
	/** All players (for resolving userId → PlayerColor for board markers) */
	players?: Player[];
	/** cardId → userId who placed a marker on it */
	boardMarkers?: Record<number, string>;
	phase?: Phase | "";
	/** userId whose hunt turn it is (null outside hunting phase) */
	activeHunterUserId?: string | null;
	isMyTurn?: boolean;
	onHuntPick?: (cardId: number) => void;
	onSell?: (cardId: number) => void;
	onTame?: (cardId: number) => void;
}

export function GameBoard({
	zones,
	drawPileCount,
	discardPileCount,
	myUserId,
	players = [],
	boardMarkers = {},
	phase = "",
	activeHunterUserId,
	isMyTurn,
	onHuntPick,
	onSell,
	onTame,
}: GameBoardProps) {
	/** Build a lookup: cardId → PlayerColor using boardMarkers + players array */
	const { lang, t, familyName } = useI18n();
	const track = useRef<HTMLDivElement>(null);
	const boardId = useId();
	const boardLabel = lang === "ko" ? "게임 보드" : "Game board";

	function revealZone(zone: Family | "draw" | "discard") {
		const scroller = track.current;
		const target = scroller?.querySelector<HTMLElement>(`[data-zone="${zone}"]`);
		if (!scroller || !target) return;
		scroller.scrollLeft += target.getBoundingClientRect().left - scroller.getBoundingClientRect().left - 4;
	}
	const markerColors = new Map<number, PlayerColor>();
	for (const [cidStr, uid] of Object.entries(boardMarkers)) {
		const p = players.find((pl) => pl.id === uid);
		if (p) markerColors.set(Number(cidStr), p.color);
	}

	const isHunting = phase === "hunting";
	const isAction = phase === "action";
	const canClaimNow =
		isHunting && !!myUserId && activeHunterUserId === myUserId;

	const handleClaim = (card: Card) => {
		// Emit to server
		onHuntPick?.(card.id);
	};

	return (
		<>
			<div className="vale-game-board vale-board-area vale-game-surface min-w-0 max-w-full bg-surface/50 backdrop-blur-sm rounded-lg border border-line/50 px-2.5 py-3">
				<div className="vale-board-navigation" role="group" aria-label={boardLabel}>
					<button type="button" aria-controls={boardId} onClick={() => revealZone("draw")}>{t("draw")}</button>
					{zones.map(({ family }) => (
						<button key={family} type="button" aria-controls={boardId} onClick={() => revealZone(family)} className="capitalize">
							{familyName(family)}
						</button>
					))}
					<button type="button" aria-controls={boardId} onClick={() => revealZone("discard")}>{t("discard")}</button>
				</div>
				<div
					ref={track}
					id={boardId}
					className="vale-board-track flex min-w-0 items-stretch gap-1.5 overflow-x-auto py-1 pl-1 pr-2 focus-visible:outline-offset-[-2px]"
					role="region"
					aria-label={boardLabel}
					tabIndex={0}
				>
					{/* Draw pile */}
					<div data-zone="draw" className="flex flex-col items-center justify-center gap-1.5 flex-shrink-0">
						<span className="text-muted text-[10px] uppercase tracking-widest">
							{t("draw")}
						</span>
						<div className="relative" data-anim="draw-pile">
							<CardBack width={72} height={118} />
							<div
								className="absolute bg-raised text-ink font-bold rounded-full border border-field-line flex items-center justify-center"
								style={{
									top: -5,
									right: -7,
									minWidth: 18,
									height: 18,
									fontSize: 9,
									paddingInline: 2,
								}}
							>
								{drawPileCount}
							</div>
						</div>
					</div>

					{/* Divider */}
					<div className="w-px bg-raised/50 self-stretch flex-shrink-0" />

					{/* Family zones — cards spread flat */}
					<div className="flex gap-6 flex-1 justify-center">
						{zones.map((zone) => (
							<div
								key={zone.family}
								data-zone={zone.family}
								className="flex flex-col items-center gap-1.5 flex-shrink-0"
							>
								{/* Header centred over the card row */}
								<FamilyZoneHeader family={zone.family} />

								{/* Cards spread in a row */}
								{zone.cards.length === 0 ? (
									<div
										className="flex items-center justify-center rounded border border-dashed border-line/60"
										style={{ width: ZONE_CARD_W, height: ZONE_CARD_H }}
									>
										<span className="text-muted text-[10px]">{t("empty")}</span>
									</div>
								) : (
									<div className="flex gap-1.5">
										{zone.cards.map((card) => (
											<ZoneCard
												key={card.id}
												animKey={`board-card-${card.id}`}
												card={card}
												claimedBy={markerColors.get(card.id)}
												canClaim={canClaimNow}
												isMine={isAction && boardMarkers[card.id] === myUserId}
												showClaimButton={isHunting}
												onClaim={handleClaim}
												onSell={() => onSell?.(card.id)}
												onTame={() => onTame?.(card.id)}
												isAction={isAction}
												isMyTurn={isMyTurn}
											/>
										))}
									</div>
								)}

								{/* Sell reward */}
								<span className="text-muted text-[9px] whitespace-nowrap">
									{t("sellReward", {
										reward:
											lang === "ko"
												? SELL_REWARD_KO[zone.family]
												: SELL_REWARD[zone.family],
									})}
								</span>
							</div>
						))}
					</div>

					{/* Divider */}
					<div className="w-px bg-raised/50 self-stretch flex-shrink-0" />

					{/* Discard pile */}
					<div data-zone="discard" className="flex flex-col items-center justify-center gap-1.5 flex-shrink-0">
						<span className="text-muted text-[10px] uppercase tracking-widest">
							{t("discard")}
						</span>
						<div className="relative" data-anim="discard-pile">
							<CardBack width={72} height={118} />
							<div
								className="absolute bg-raised text-ink font-bold rounded-full border border-field-line flex items-center justify-center"
								style={{
									top: -5,
									right: -7,
									minWidth: 18,
									height: 18,
									fontSize: 9,
									paddingInline: 2,
								}}
							>
								{discardPileCount}
							</div>
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
