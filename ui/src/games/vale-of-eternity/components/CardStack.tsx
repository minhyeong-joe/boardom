import { X, Info } from "lucide-react";
import { useState, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { GamePieceDetailsDialog } from "../../../components/GamePieceDetailsDialog";
import { ModalDialog } from "../../../components/ModalDialog";
import { useTouchInspection } from "../../../components/useTouchInspection";
import type { Card, Family } from "../types/game";
import { useI18n } from "../i18n";
import { cardRuleNotes } from "../data/ruleNotes";
import "../game-ui.css";

// ─── Family accent colors (used for tooltip border) ────────────────────────

const ACCENT: Record<Family, string> = {
	fire: "var(--vale-family-fire)",
	water: "var(--vale-family-water)",
	earth: "var(--vale-family-earth)",
	wind: "var(--vale-family-wind)",
	dragon: "var(--vale-family-dragon)",
};

export function DescSprite({ name }: { name: string }) {
	return (
		<span
			className={`vale-sprite ${name}`}
			style={{
				display: "inline-block",
				verticalAlign: "middle",
				flexShrink: 0,
			}}
		/>
	);
}

// ─── Tooltip content panel ─────────────────────────────────────────────────

interface TooltipPanelProps {
	card: Card;
	id: string;
	/** position: fixed coordinates */
	left: number;
	top: number;
}

function TooltipPanel({ card, id, left, top }: TooltipPanelProps) {
	const panelRef = useRef<HTMLDivElement>(null);
	const [height, setHeight] = useState(175);
	const accent = ACCENT[card.family];
	const fittedTop = Math.max(6, Math.min(top, window.innerHeight - height - 6));

	useEffect(() => {
		const panel = panelRef.current;
		if (!panel || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => setHeight(panel.offsetHeight));
		observer.observe(panel);
		return () => observer.disconnect();
	}, []);

	return (
		<div
			ref={panelRef}
			id={id}
			role="tooltip"
			className="vale-game-surface fixed z-[9999] pointer-events-none rounded-lg bg-paper p-4 shadow-2xl"
			style={{ left, top: fittedTop, width: "min(250px, calc(100vw - 12px))", border: `1px solid color-mix(in srgb, ${accent} 40%, var(--line))` }}
		>
			<CardDescription card={card} />
		</div>
	);
}

function CardDescription({ card, showName = true }: { card: Card; showName?: boolean }) {
	const { lang, t, cardName } = useI18n();
	const accent = ACCENT[card.family];
	const familySprite = `description-${card.family}`;
	const displayName = cardName(card);

	return (
		<>
			{/* Header row: family | cost */}
			<div className="flex items-center gap-2 mb-2.5">
				<DescSprite name={familySprite} />
				<div className="ml-auto flex items-center gap-2">
					<span className="text-muted text-[13px]">
						{t("cost")} <span className="text-ink font-bold">{card.cost}</span>
					</span>
				</div>
			</div>

			{showName && (
				<div className="mb-2.5 text-sm font-semibold wrap-anywhere" style={{ color: accent }}>
					{displayName}
				</div>
			)}

			<div className="border-t border-line/80 mb-2.5" />

			{/* One row per effect: [type icon] [description tokens] */}
			<div className="flex flex-col gap-2">
				{card.effects.map((effect, ei) => (
					<div key={ei} className="flex items-start gap-1.5">
						<div style={{ width: 34, height: 35, flexShrink: 0 }}>
							<div
								style={{
									transform: "scale(1.3)",
									transformOrigin: "top left",
								}}
							>
								<DescSprite name={`description-${effect.type}`} />
							</div>
						</div>
						<div className="min-w-0 wrap-anywhere leading-snug" style={{ paddingTop: 3 }}>
							{(lang === "ko" && effect.descriptionKo ? effect.descriptionKo : effect.description).map((token, i) =>
								typeof token === "string" ? (
									<span
										key={i}
										className="text-muted"
										style={{ fontSize: 13 }}
									>
										{token}
									</span>
								) : (
									<DescSprite key={i} name={token.sprite} />
								),
							)}
						</div>
					</div>
				))}
			</div>
			{card.ruleNote && (
				<p className="vale-rulebook-note vale-rulebook-note-important vale-card-note mt-3 mb-0 text-xs leading-snug">
					{cardRuleNotes[card.ruleNote][lang]}
				</p>
			)}
		</>
	);
}

// ─── Compute tooltip position from mouse coords ────────────────────────────

const TW = 262; // tooltip width + padding

function tooltipCoords(mx: number, my: number): { left: number; top: number } {
	const left = Math.max(6, mx + TW + 16 > window.innerWidth ? mx - TW - 10 : mx + 12);
	const top = my - 30;
	return { left, top };
}

// ─── Card face using the actual card image ─────────────────────────────────

interface CardImageProps {
	card: Card;
	width: number;
	height: number;
	lazy?: boolean;
	inspect?: boolean;
	onSelect?: () => void;
	selected?: boolean;
}

export function CardImage({ card, width, height, lazy = false, inspect = true, onSelect, selected }: CardImageProps) {
	const tooltipId = useId();
	const [tooltip, setTooltip] = useState<{ left: number; top: number; container: HTMLElement } | null>(null);
	const [detailsOpen, setDetailsOpen] = useState(false);
	const touchInspection = useTouchInspection();
	const { t, cardName } = useI18n();
	const name = cardName(card);
	const detailsLabel = t("cardDetailsFor", { name });
	const tapToInspect = inspect && touchInspection && !onSelect;
	const showInspectButton = inspect && touchInspection && !!onSelect;
	const showDetails = touchInspection && detailsOpen;
	const openDetails = () => {
		setTooltip(null);
		setDetailsOpen(true);
	};

	const trackHover = (event: React.PointerEvent<HTMLSpanElement>) => {
		if (event.pointerType === "touch" || showDetails) return;
		setTooltip({
			...tooltipCoords(event.clientX, event.clientY),
			container: event.currentTarget.closest("dialog") ?? document.body,
		});
	};
	const art = (
		<img
			src={card.imagePath}
			alt={name}
			loading={lazy ? "lazy" : undefined}
			className="vale-card-art rounded select-none pointer-events-none w-full h-full object-cover object-top"
			draggable={false}
			onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
		/>
	);

	return (
		<span
			className="vale-card-image relative block shrink-0"
			style={{ width, maxWidth: "100%", aspectRatio: `${width} / ${height}` }}
			aria-describedby={tooltip ? tooltipId : undefined}
			tabIndex={inspect && !touchInspection && !onSelect ? 0 : undefined}
			onPointerEnter={trackHover}
			onPointerMove={trackHover}
			onPointerLeave={() => setTooltip(null)}
			onFocus={(event) => {
				if (touchInspection || !event.target.matches(":focus-visible")) return;
				const anchor = event.currentTarget.getBoundingClientRect();
				setTooltip({
					...tooltipCoords(anchor.right, anchor.top),
					container: event.currentTarget.closest("dialog") ?? document.body,
				});
			}}
			onBlur={() => setTooltip(null)}
		>
			{onSelect || tapToInspect ? (
				<button
					type="button"
					aria-label={tapToInspect ? detailsLabel : undefined}
					aria-haspopup={tapToInspect ? "dialog" : undefined}
					aria-pressed={selected}
					className="block size-full cursor-pointer rounded border-0 bg-transparent p-0 aria-pressed:ring-2 aria-pressed:ring-amber-400"
					onClick={onSelect ?? openDetails}
				>
					{art}
					{tapToInspect && (
						<span aria-hidden="true" className="vale-card-inspect pointer-events-none">
							<Info size={18} />
						</span>
					)}
				</button>
			) : art}
			{showInspectButton && (
				<button
					type="button"
					aria-label={detailsLabel}
					aria-haspopup="dialog"
					className="vale-card-inspect"
					onClick={openDetails}
				>
					<Info size={18} aria-hidden="true" />
				</button>
			)}
			{tooltip && createPortal(
				<TooltipPanel card={card} id={tooltipId} left={tooltip.left} top={tooltip.top} />,
				tooltip.container,
			)}
			{showDetails && (
				<GamePieceDetailsDialog title={detailsLabel} closeLabel={t("close")} onClose={() => setDetailsOpen(false)}>
					<div className="mt-2 border-t border-line pt-3">
						<CardDescription card={card} showName={false} />
					</div>
				</GamePieceDetailsDialog>
			)}
		</span>
	);
}

// ─── Card back sprite ──────────────────────────────────────────────────────

export function CardBack({
	width = 60,
	height = 98,
}: {
	width?: number;
	height?: number;
}) {
	const scale = width / 125;
	return (
		<span
			className="vale-card-art block shrink-0 overflow-hidden rounded"
			style={{ width, height, position: "relative" }}
		>
			<span
				className="vale-sprite card-back absolute top-0 left-0"
				style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
			/>
		</span>
	);
}

// ─── Larger card for expand modal ─────────────────────────────────────────

function ModalCard({ card, faceDown }: { card: Card; faceDown: boolean }) {
	const W = 150,
		H = 225;
	if (faceDown) return <CardBack width={W} height={H} />;
	return <CardImage card={card} width={W} height={H} />;
}

// ─── CardStack ─────────────────────────────────────────────────────────────

const CARD_W = 80 * 1.3;
const CARD_H = 118 * 1.3;
const STACK_OFFSET = 22; // offset for non-stretch compact stacks (always overlapping)
const CARD_GAP = 6; // gap between cards when fully spread (no overlap)
const BACK_CARD_W = 72;
const BACK_CARD_H = 118;
const BACK_STACK_OFFSET = 12; // back cards always tight — no dynamic needed

interface CardStackProps {
	cards: Card[];
	faceDown?: boolean;
	label: string;
	emptyText?: string;
	maxVisible?: number;
	noExpand?: boolean;
	stretch?: boolean;
	className?: string;
}

export function CardStack({
	cards,
	faceDown = false,
	label,
	emptyText = "—",
	maxVisible = 4,
	noExpand = false,
	stretch = false,
	className = "",
}: CardStackProps) {
	const [expanded, setExpanded] = useState(false);
	const stackTitle = useId();
	const { t } = useI18n();

	// Outer probe div measures the available container width in stretch mode.
	// The actual stack is sized to min(naturalWidth, probeWidth) inside it.
	const probeRef = useRef<HTMLDivElement>(null);
	const hasCards = cards.length > 0;
	const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);

	useEffect(() => {
		if (!stretch || faceDown || typeof ResizeObserver === "undefined") return;
		const el = probeRef.current;
		if (!el) return;
		const ro = new ResizeObserver(([entry]) =>
			setMeasuredWidth(entry.contentRect.width),
		);
		ro.observe(el);
		return () => ro.disconnect();
	}, [stretch, faceDown, hasCards]);

	const canExpand = !noExpand && cards.length > 0;

	if (cards.length === 0) {
		return (
			<div
				className={`flex items-center justify-center rounded border border-dashed border-line flex-shrink-0 ${className}`}
				style={{ width: faceDown ? BACK_CARD_W : CARD_W, height: faceDown ? BACK_CARD_H : CARD_H, maxWidth: "100%" }}
			>
				<span className="text-muted text-[10px] text-center px-1 leading-tight">
					{emptyText}
				</span>
			</div>
		);
	}

	const cardW = faceDown ? BACK_CARD_W : Math.min(CARD_W, measuredWidth || CARD_W);
	const cardH = faceDown ? BACK_CARD_H : CARD_H * cardW / CARD_W;

	// In stretch mode, show every card (let the dynamic offset determine density).
	// In fixed mode, cap to maxVisible.
	const visible =
		stretch && !faceDown
			? cards
			: cards.slice(0, Math.min(cards.length, maxVisible));

	// ─── Layout: offset per card + final stack pixel width ────────────────
	//  • Back cards           → tight fixed offset, no dynamic
	//  • Face-up, no stretch  → fixed STACK_OFFSET (always overlapping)
	//  • Face-up, stretch     → side-by-side (CARD_W + CARD_GAP) when there's room;
	//                           overlap only when naturalSpreadW > measuredWidth
	let effectiveOffset: number;
	let stackWidth: number;

	if (faceDown || visible.length <= 1) {
		effectiveOffset = faceDown ? BACK_STACK_OFFSET : STACK_OFFSET;
		stackWidth = cardW + effectiveOffset * Math.max(0, visible.length - 1);
	} else if (
		stretch &&
		!faceDown &&
		measuredWidth !== null &&
		measuredWidth > 0
	) {
		const spreadOffset = cardW + CARD_GAP; // no overlap
		const spreadW = cardW + spreadOffset * (visible.length - 1);
		if (spreadW <= measuredWidth) {
			// Enough room — cards side by side, no overlap
			effectiveOffset = spreadOffset;
			stackWidth = spreadW;
		} else {
			// Not enough room — start overlapping to fit within measuredWidth
			effectiveOffset = (measuredWidth - cardW) / (visible.length - 1);
			stackWidth = measuredWidth;
		}
	} else {
		// stretch but not yet measured, or non-stretch: use fixed stack offset
		effectiveOffset = STACK_OFFSET;
		stackWidth = CARD_W + STACK_OFFSET * Math.max(0, visible.length - 1);
	}

	// ─── Shared inner content ──────────────────────────────────────────────
	const StackContainer = canExpand ? "button" : "div";
	const innerStack = (
		<StackContainer
			type={canExpand ? "button" : undefined}
			aria-label={canExpand ? label : undefined}
			aria-haspopup={canExpand ? "dialog" : undefined}
			className={`vale-game-surface relative block shrink-0 rounded ${canExpand ? "group cursor-pointer" : ""}`}
			style={{ width: stackWidth, height: cardH }}
			onClick={canExpand ? () => setExpanded(true) : undefined}
		>
			{visible.map((card, i) => (
				<span
					key={card.id}
					className="absolute top-0"
					style={{ left: i * effectiveOffset, zIndex: i + 1 }}
				>
					{faceDown ? (
						<CardBack width={cardW} height={cardH} />
					) : (
						<CardImage card={card} width={cardW} height={cardH} inspect={false} />
					)}
				</span>
			))}

			{/* Count badge — top-right of the rightmost card */}
			<span
				className="absolute bg-surface border border-field-line text-ink font-bold rounded-full flex items-center justify-center"
				style={{
					top: -7,
					right: -3,
					zIndex: visible.length + 2,
					minWidth: 18,
					height: 18,
					fontSize: 9,
					paddingInline: 3,
				}}
			>
				{cards.length}
			</span>

			{/* Click-to-expand hover tint */}
			{canExpand && (
				<span aria-hidden="true"
					className="pointer-events-none absolute inset-0 rounded bg-transparent group-hover:bg-black/20"
					style={{ zIndex: visible.length + 1 }}
				/>
			)}
		</StackContainer>
	);

	return (
		<>
			{/* ── Compact stack view ──
                In stretch mode: a w-full probe div measures the available space;
                the actual stack inside is sized to min(naturalWidth, probeWidth).
                In fixed mode: the stack div is its own flex-shrink-0 block. */}
			{stretch && !faceDown ? (
				<div ref={probeRef} className={`w-full ${className}`}>
					{innerStack}
				</div>
			) : (
				<div className={`flex-shrink-0 ${className}`}>{innerStack}</div>
			)}

			{/* ── Expand modal ── */}
			{expanded && (
				<ModalDialog
					titleId={stackTitle}
					onClose={() => setExpanded(false)}
					className="vale-game-surface m-auto w-[calc(100%-2rem)] max-w-screen-2xl rounded-xl border border-line bg-surface p-4 shadow-2xl backdrop:bg-black/70 sm:p-5"
				>
					<div className="mb-3 flex items-center justify-between gap-2">
						<h3 id={stackTitle} className="text-sm font-bold wrap-anywhere text-ink">
							{label} <span className="text-xs font-normal text-muted">({cards.length})</span>
						</h3>
						<button type="button" autoFocus aria-label={t("close")} onClick={() => setExpanded(false)} className="grid size-11 shrink-0 place-items-center rounded-lg bg-raised">
							<X aria-hidden="true" size={18} />
						</button>
					</div>
					<div className="flex flex-wrap justify-center gap-4 py-2">
						{cards.map((card) => <ModalCard key={card.id} card={card} faceDown={faceDown} />)}
					</div>
				</ModalDialog>
			)}

		</>
	);
}
