import { Trash2 } from "lucide-react";
/**
 * InteractionModal — shown when the server sets a pendingInteraction that requires
 * the current player to select a target / card / cards / choice / discardThenSummon.
 */
import { useState } from "react";
import { createPortal } from "react-dom";
import { GameTimer, type GameTimerTiming } from "../../../components/GameTimer";
import type {
	InteractionPayload,
	Player,
	Card,
	StoneCount,
} from "../types/game";
import { CardImage, DescSprite } from "./CardStack";
import { CardRepo } from "../data/CardRepo";
import { StoneIcon } from "./StoneRow";
import { useI18n } from "../i18n";

// Sprite tokens for known choice option labels
type LabelToken = string | { sprite: string };
const RICH_LABELS: Record<string, LabelToken[]> = {
	"Lose 0, earn red": [
		"Lose ",
		{ sprite: "description-score-0" },
		", earn ",
		{ sprite: "description-stone-1" },
	],
	"Lose 1, earn blue": [
		"Lose ",
		{ sprite: "description-score-1" },
		", earn ",
		{ sprite: "description-stone-3" },
	],
	"Lose 2, earn purple": [
		"Lose ",
		{ sprite: "description-score-2" },
		", earn ",
		{ sprite: "description-stone-6" },
	],
	"Exchange 1 blue → 1 purple": [
		"Exchange 1 ",
		{ sprite: "description-stone-3" },
		" → 1 ",
		{ sprite: "description-stone-6" },
	],
	"Exchange 1 purple → 3 blue": [
		"Exchange 1 ",
		{ sprite: "description-stone-6" },
		" → 3 ",
		{ sprite: "description-stone-3" },
	],
	purple: [" Earn 1 ", { sprite: "description-stone-6" }],
	draw: ["Draw a card"],
	blue2: [" Earn 2 ", { sprite: "description-stone-3" }],
	score4: [" Earn ", { sprite: "description-score-4" }],
};

function RichLabel({ tokens }: { tokens: LabelToken[] }) {
	return (
		<span className="inline-flex items-center gap-1 flex-wrap">
			{tokens.map((t, i) =>
				typeof t === "string" ? (
					<span key={i}>{t}</span>
				) : (
					<DescSprite key={i} name={t.sprite} />
				),
			)}
		</span>
	);
}

interface InteractionModalProps {
	timer?: GameTimerTiming;
	onCancel?: () => void;
	interaction: InteractionPayload;
	myUserId: string;
	players: Player[];
	/** Fired when the player submits their choice */
	onRespond: (
		value: string | number | number[] | string[] | Record<string, number>,
	) => void;
}

function PlayerBtn({
	player,
	onClick,
}: {
	player: Player;
	onClick: () => void;
}) {
	return (
		<button
			onClick={onClick}
			className="flex items-center gap-2 w-full px-3 py-2 rounded-lg bg-raised hover:bg-interactive border border-line hover:border-field-line text-ink hover:text-ink text-xs font-medium transition-colors cursor-pointer"
		>
			<div
				className={`w-3 h-3 rounded-full flex-shrink-0 ${
					player.color === "purple"
						? "bg-purple-500"
						: player.color === "green"
							? "bg-emerald-500"
							: player.color === "black"
								? "bg-slate-400"
								: "bg-gray-400"
				}`}
			/>
			{player.username}
		</button>
	);
}

function CardBtn({
	card,
	selected,
	onClick,
}: {
	card: Card;
	selected: boolean;
	onClick: () => void;
}) {
	return <CardImage card={card} width={108} height={165} selected={selected} onSelect={onClick} />;
}

export function InteractionModal({
	interaction,
	timer,
	myUserId,
	players,
	onRespond,
	onCancel,
}: InteractionModalProps) {
	const { t, cardName, lang } = useI18n();
	const countdown = timer && <GameTimer language={lang} timing={timer} />;
	const [selectedCards, setSelectedCards] = useState<number[]>([]);
	const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
	const [stoneAdj, setStoneAdj] = useState<Partial<StoneCount>>({});
	const cancelButton = interaction.canCancel && onCancel ? (
		<button type="button" onClick={onCancel}
			className="min-h-11 px-4 py-2 rounded-lg bg-raised hover:bg-interactive text-ink text-xs font-semibold cursor-pointer">
			{t("cancel")}
		</button>
	) : null;

	// Only show modal to the player who needs to respond
	if (interaction.forUserId !== myUserId) {
		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
				<div className="bg-surface/90 border border-line/80 rounded-xl shadow-2xl px-8 py-5 text-center">
					<p className="text-muted text-lg animate-pulse">
						{t("waitingForPlayer")}
					</p>
				</div>
			</div>,
			document.body,
		);
	}

	const ctx = interaction.context as Record<string, unknown>;
	const type = interaction.type;
	// Treat the discard step separately from the following free-summon step.
	// Selecting a card FROM the discard pile is recovery, not discarding.
	const isDiscard = type !== "stoneOverflow" && (
		(type === "discardThenSummon" && ctx.phase !== "pickSummon") ||
		ctx.phase === "pickTargetCard" ||
		(ctx.source !== "discardPile" && /\bdiscard\b/i.test(String(ctx.prompt ?? "")) &&
			!/\bfrom (?:the )?discard pile\b/i.test(String(ctx.prompt ?? ""))));
	const discardIcon = <Trash2 size={14} aria-hidden="true" className="inline-block mr-2" />;
	const promptClass = `${isDiscard ? "text-danger-red" : "text-ink"} font-bold text-sm text-center`;
	const confirmClass = `min-h-11 px-4 py-2 rounded-lg ${isDiscard ? "bg-danger-fill hover:bg-danger-fill-hover" : "bg-action-gold hover:bg-action-gold-hover"} disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer`;
	const me = players.find((p) => p.id === myUserId);
	if (type === "genieActivation") {
		return cancelButton ? createPortal(
			<div className="vale-game-surface fixed bottom-6 inset-x-0 z-50 flex justify-center pointer-events-none">
				<div className="pointer-events-auto">{cancelButton}</div>
			</div>, document.body,
		) : null;
	}

	// ── stoneOverflow: choose which stones to keep (total must equal cap) ───
	if (type === "stoneOverflow") {
		const excess = (ctx.excess as number) ?? 1;
		const cap = (ctx.cap as number) ?? 4;
		const stones = me?.stones ?? { red: 0, blue: 0, purple: 0 };

		const keptRed = stoneAdj.red ?? stones.red;
		const keptBlue = stoneAdj.blue ?? stones.blue;
		const keptPurple = stoneAdj.purple ?? stones.purple;
		const kept = { red: keptRed, blue: keptBlue, purple: keptPurple };
		const keptTotal = keptRed + keptBlue + keptPurple;

		const overCap = keptTotal > cap;
		const underCap = keptTotal < cap;
		const canConfirm = keptTotal === cap;

		const onDec = (t: keyof StoneCount) =>
			setStoneAdj((prev) => ({
				...prev,
				[t]: Math.max(0, (prev[t] ?? stones[t]) - 1),
			}));
		const onInc = (t: keyof StoneCount) =>
			setStoneAdj((prev) => ({
				...prev,
				[t]: Math.min(stones[t], (prev[t] ?? stones[t]) + 1),
			}));

		const SPRITE = {
			red: "stone-1",
			blue: "stone-3",
			purple: "stone-6",
		} as const;
		const stoneTypes = (["red", "blue", "purple"] as const).filter(
			(t) => stones[t] > 0,
		);

		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4">
				<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
				<div className="vale-game-overlay-panel relative bg-surface/98 border border-amber-500/60 rounded-xl shadow-2xl p-5 flex flex-col items-center gap-4 min-w-[240px]">
					<h3 className="text-warning font-bold text-sm text-center">
						{t("stoneLimitReached", { cap })}
					</h3>
					{countdown}
					<p className="text-danger-red font-bold text-sm text-center">
						{t("discardStonesKeep", {
							count: excess,
							plural: excess !== 1 ? "s" : "",
						})}
					</p>
					<p
						className={`text-[12px] font-bold ${overCap ? "text-danger-red" : underCap ? "text-danger-red" : "text-positive"}`}
					>
						{t("total")}: {keptTotal} / {cap}
					</p>
					{underCap && (
						<p className="text-danger-red text-[10px]">
							{t("tooManyStones")}
						</p>
					)}
					<div className="flex gap-5">
						{stoneTypes.map((t) => (
							<div key={t} className="flex flex-col items-center gap-1">
								<StoneIcon type={SPRITE[t]} size="md" />
								<button
									onClick={() => onInc(t)}
									disabled={kept[t] >= stones[t]}
									className="size-9 rounded sm:size-6 bg-interactive hover:bg-raised disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
								>
									+
								</button>
								<span className="text-sm font-bold text-ink min-w-[16px] text-center">
									{kept[t]}
								</span>
								<button
									onClick={() => onDec(t)}
									disabled={kept[t] <= 0}
									className="size-9 rounded sm:size-6 bg-interactive hover:bg-raised disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
								>
									−
								</button>
							</div>
						))}
					</div>
					<div className={cancelButton ? "flex gap-3" : "contents"}>
						<button
							disabled={!canConfirm}
							onClick={() => onRespond(kept)}
							className={confirmClass}
						>
							{t("confirm")}
						</button>
						{cancelButton}
					</div>
				</div>
			</div>,
			document.body,
		);
	}

	// ── target: pick an opponent ───────────────────────────────────────────
	if (type === "target") {
		const targetableUserIds =
			(ctx.options as string[]) ?? players.map((p) => p.id);
		const targets = players.filter((p) => targetableUserIds.includes(p.id));
		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4">
				<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
				<div className="vale-game-overlay-panel relative bg-surface/98 border border-line/80 rounded-xl shadow-2xl p-5 flex flex-col gap-3 min-w-[220px]">
					<h3 className={promptClass}>
						{isDiscard && discardIcon}
						{t("chooseTarget")}
					</h3>
					{countdown}
					{targets.map((p) => (
						<PlayerBtn key={p.id} player={p} onClick={() => onRespond(p.id)} />
					))}
					{cancelButton}
				</div>
			</div>,
			document.body,
		);
	}

	// ── choice: pick from a list of options (cards, players, stones, dynamic) ──
	if (type === "choice") {
		const options = (ctx.options as string[]) ?? [];
		const pickCount = ctx.pickCount as number | undefined;
		const isMulti = !!(pickCount && pickCount > 1);

		const toggleOption = (opt: string) =>
			setSelectedOptions((prev) =>
				prev.includes(opt)
					? prev.filter((x) => x !== opt)
					: prev.length < (pickCount ?? 1)
						? [...prev, opt]
						: prev,
			);

		const handleOptionClick = (opt: string) => {
			if (isMulti) toggleOption(opt);
			else onRespond(opt);
		};

		const optionBtnClass = (opt: string) => {
			const selected = isMulti && selectedOptions.includes(opt);
			return `w-full px-3 py-2 rounded-lg border text-ink text-xs font-medium transition-colors cursor-pointer ${
				selected
					? "bg-interactive border-amber-400 text-ink"
					: "bg-raised hover:bg-interactive border-line hover:border-amber-500 hover:text-ink"
			}`;
		};

		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4">
				<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
				<div className="vale-game-overlay-panel relative bg-surface/98 border border-line/80 rounded-xl shadow-2xl p-5 flex flex-col gap-3 min-w-[220px]">
					<h3 className={promptClass}>
						{isDiscard && discardIcon}
						{isMulti ? t("chooseOptions", { count: pickCount }) : t("chooseOption")}
					</h3>
					{countdown}
					{isMulti && (
						<p className="text-muted text-[10px] text-center">
							{selectedOptions.length} / {pickCount} {t("selected")}
						</p>
					)}
					<div className="flex flex-col gap-2">
						{options.map((opt) => {
							// Card option: show image + tooltip
							const numId = Number(opt);
							if (!isNaN(numId) && CardRepo[numId]) {
								const card = CardRepo[numId];
								return (
									<div key={opt} className="flex items-center gap-2 rounded-lg border border-line bg-raised p-2">
										<CardImage card={card} width={80} height={120} onSelect={() => handleOptionClick(opt)} />
										<button type="button" onClick={() => handleOptionClick(opt)} className="min-h-11 flex-1 text-start text-xs font-semibold wrap-anywhere hover:underline">
											{cardName(card)}
										</button>
									</div>
								);
							}
							// Player option: show avatar + username
							const player = players.find((p) => p.id === opt);
							if (player) {
								return (
									<button
										key={opt}
										onClick={() => handleOptionClick(opt)}
										className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-raised hover:bg-interactive border border-line hover:border-emerald-500 text-ink hover:text-ink text-xs font-medium transition-colors cursor-pointer"
									>
										<div
											className={`size-9 rounded sm:size-6-full bg-${player.color}-500`}
										/>
										<span className="font-semibold">{player.username}</span>
									</button>
								);
							}
							// Known label → rich sprite tokens
							const richTokens = RICH_LABELS[opt];
							if (richTokens) {
								return (
									<button
										key={opt}
										onClick={() => handleOptionClick(opt)}
										className={optionBtnClass(opt)}
									>
										<RichLabel tokens={richTokens} />
									</button>
								);
							}
							// Stone option: show stone icons
							if (typeof opt === "string" && opt.match(/stone|point|score/)) {
								const stoneMatch = opt.match(/(\d+)[- ]?stone/);
								const pointMatch = opt.match(/(\d+)[- ]?(point|score)/);
								if (stoneMatch) {
									const count = Number(stoneMatch[1]);
									return (
										<button
											key={opt}
											onClick={() => handleOptionClick(opt)}
											className={`flex items-center gap-2 ${optionBtnClass(opt)}`}
										>
											{Array.from({ length: count }).map((_, i) => (
												<span
													key={i}
													className="inline-block w-5 h-5 bg-yellow-400 rounded-full border border-yellow-600 mr-1"
												/>
											))}
											<span className="font-semibold">
												{count} stone{count > 1 ? "s" : ""}
											</span>
										</button>
									);
								}
								if (pointMatch) {
									const count = Number(pointMatch[1]);
									return (
										<button
											key={opt}
											onClick={() => handleOptionClick(opt)}
											className={`flex items-center gap-2 ${optionBtnClass(opt)}`}
										>
											<span className="inline-block w-5 h-5 bg-blue-400 rounded-full border border-blue-600 mr-1" />
											<span className="font-semibold">
												{count} point{count > 1 ? "s" : ""}
											</span>
										</button>
									);
								}
							}
							// Plain text fallback
							return (
								<button
									key={opt}
									onClick={() => handleOptionClick(opt)}
									className={optionBtnClass(opt)}
								>
									{opt}
								</button>
							);
						})}
					</div>
					<div className={isMulti && cancelButton ? "flex gap-3" : "contents"}>
						{isMulti && (
							<button
								disabled={selectedOptions.length !== pickCount}
								onClick={() => onRespond(selectedOptions)}
								className={confirmClass}
							>
								{isDiscard && discardIcon}{t("confirm")}
							</button>
						)}
						{cancelButton}
					</div>
				</div>
			</div>,
			document.body,
		);
	}

	const maxCount = (ctx.maxCount as number) ?? (ctx.count as number) ?? 1;
	const toggle = (id: number) =>
		setSelectedCards((prev) =>
			prev.includes(id)
				? prev.filter((x) => x !== id)
				: prev.length < maxCount
					? [...prev, id]
					: prev,
		);

	// ── card: pick one card from a list ───────────────────────────────────
	if (type === "card" || type === "discardThenSummon") {
		const cardIds =
			(ctx.options as number[]) ??
			(ctx.cardIds as number[]) ??
			me?.hand.map((c) => c.id) ??
			[];

		const cards = cardIds.map((id) => CardRepo[id]).filter(Boolean);
		// const label =
		// 	type === "discardThenSummon"
		// 		? ctx.phase === "pickSummon"
		// 			? "Summon a card for free"
		// 			: "Discard a card (then summon a card for free)"
		// 		: ctx.phase === "geniePickNext"
		// 			? "Genie — choose which card to activate"
		// 			: "Choose a card";
		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4">
				<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
				<div className="vale-game-overlay-panel relative bg-surface/98 border border-line/80 rounded-xl shadow-2xl p-5 flex flex-col items-center gap-3 max-w-sm">
					<h3 className={promptClass}>
						{isDiscard && discardIcon}
						{String(ctx.prompt ?? t("chooseCard"))}
					</h3>
					{countdown}
					<div className="flex flex-wrap gap-2 justify-center">
						{cards.map((c) => (
							<CardBtn
								key={c.id}
								card={c}
								selected={selectedCards.includes(c.id)}
								onClick={() => toggle(c.id)}
							/>
						))}
					</div>
					<div className={cancelButton ? "flex gap-3" : "contents"}>
						<button
							disabled={selectedCards.length === 0}
							onClick={() => {
								onRespond(selectedCards[0]);
								setSelectedCards([]);
							}}
							className={confirmClass}
						>
							{isDiscard && discardIcon}{t("confirm")}
						</button>
						{cancelButton}
					</div>
				</div>
			</div>,
			document.body,
		);
	}

	// ── cards: pick multiple cards ─────────────────────────────────────────
	if (type === "cards") {
		const cardIds =
			(ctx.options as number[]) ?? (ctx.cardIds as number[]) ?? [];
		const cards = cardIds.map((id) => CardRepo[id]).filter(Boolean);
		return createPortal(
			<div className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4">
				<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
				<div className="vale-game-overlay-panel relative bg-surface/98 border border-line/80 rounded-xl shadow-2xl p-5 flex flex-col items-center gap-3 max-w-sm">
					<h3 className={promptClass}>
						{isDiscard && discardIcon}
						{String(ctx.prompt ?? t("chooseCard"))}
					</h3>
					{countdown}
					<p className="text-muted text-[10px]">
						{selectedCards.length} / {maxCount} {t("selected")}
					</p>
					<div className="flex flex-wrap gap-2 justify-center">
						{cards.map((c) => (
							<CardBtn
								key={c.id}
								card={c}
								selected={selectedCards.includes(c.id)}
								onClick={() => toggle(c.id)}
							/>
						))}
					</div>
					<div className={cancelButton ? "flex gap-3" : "contents"}>
						<button
							disabled={selectedCards.length === 0}
							onClick={() => onRespond(selectedCards)}
							className={confirmClass}
						>
							{isDiscard && discardIcon}{t("confirm")}
						</button>
						{cancelButton}
					</div>
				</div>
			</div>,
			document.body,
		);
	}

	return null;
}
