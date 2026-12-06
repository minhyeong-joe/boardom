import { X, Info } from "lucide-react";
import { useState, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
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
	const { lang, t, cardName } = useI18n();
	const panelRef = useRef<HTMLDivElement>(null);
	const [height, setHeight] = useState(175);
	const accent = ACCENT[card.family];
	const familySprite = `description-${card.family}`;
	const displayName = cardName(card);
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
			className="vale-game-surface fixed z-[9999] pointer-events-none"
			style={{ left, top: fittedTop, width: "min(250px, calc(100vw - 12px))" }}
		>
			<div
				className="bg-paper/98 rounded-lg shadow-2xl p-4"
				style={{ border: `1px solid color-mix(in srgb, ${accent} 40%, var(--line))` }}
			>
				{/* Header row: family | cost */}
				<div className="flex items-center gap-2 mb-2.5">
					<DescSprite name={familySprite} />
					<div className="ml-auto flex items-center gap-2">
						<span className="text-muted text-[13px]">
							{t("cost")} <span className="text-ink font-bold">{card.cost}</span>
						</span>
					</div>
				</div>

				{/* Card name */}
				<div
					className="text-[14px] font-semibold mb-2.5 truncate"
					style={{ color: accent }}
				>
					{displayName}
				</div>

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
							<div className="leading-snug" style={{ paddingTop: 3 }}>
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
			</div>
		</div>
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
	onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export function CardImage({ card, width, height, lazy = false, onClick }: CardImageProps) {
	const tooltipId = useId();
	const [tooltip, setTooltip] = useState<{ left: number; top: number; container: HTMLElement } | null>(null);
	const { cardName } = useI18n();

	const showTooltip = (event: React.PointerEvent<HTMLDivElement>) => {
		setTooltip({
			...tooltipCoords(event.clientX, event.clientY),
			container: event.currentTarget.closest("dialog") ?? document.body,
		});
	};
	const trackHover = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.pointerType !== "touch") showTooltip(event);
	};
	const hideTooltip = () => setTooltip(null);

	return (
		<div
			className="relative flex-shrink-0"
			style={{ width, height, maxWidth: "100%" }}
			aria-describedby={tooltip ? tooltipId : undefined}
			onPointerEnter={trackHover}
			onPointerMove={trackHover}
			onPointerDown={(event) => {
				if (event.pointerType === "touch") showTooltip(event);
			}}
			onPointerUp={(event) => {
				if (event.pointerType === "touch") hideTooltip();
			}}
			onPointerLeave={hideTooltip}
			onPointerCancel={hideTooltip}
			onClick={onClick}
		>
			<img
				src={card.imagePath}
				alt={cardName(card)}
				loading={lazy ? "lazy" : undefined}
				className="vale-card-art rounded select-none pointer-events-none w-full h-full"
				style={{ objectFit: "cover", objectPosition: "center top" }}
				draggable={false}
				onError={(e) => {
					// fallback: hide broken image, show family-colored placeholder
					(e.target as HTMLImageElement).style.display = "none";
				}}
			/>
			{tooltip &&
				createPortal(
					<TooltipPanel card={card} id={tooltipId} left={tooltip.left} top={tooltip.top} />,
					tooltip.container,
				)}
		</div>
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
		<div
			className="vale-card-art rounded overflow-hidden flex-shrink-0"
			style={{ width, height, position: "relative" }}
		>
			<div
				className="vale-sprite card-back absolute"
				style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
			/>
		</div>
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
const MIN_OFFSET = 5; // minimum sliver per card when compressed hard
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
	const { t } = useI18n();

	// Outer probe div measures the available container width in stretch mode.
	// The actual stack is sized to min(naturalWidth, probeWidth) inside it.
	const probeRef = useRef<HTMLDivElement>(null);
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
	}, [stretch, faceDown]);

	const canExpand = !noExpand && cards.length > 0;

	if (cards.length === 0) {
		return (
			<div
				className={`flex items-center justify-center rounded border border-dashed border-line flex-shrink-0 ${className}`}
				style={{ width: CARD_W, height: CARD_H }}
			>
				<span className="text-muted text-[10px] text-center px-1 leading-tight">
					{emptyText}
				</span>
			</div>
		);
	}

	const cardW = faceDown ? BACK_CARD_W : CARD_W;
	const cardH = faceDown ? BACK_CARD_H : CARD_H;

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
		const spreadOffset = CARD_W + CARD_GAP; // no overlap
		const spreadW = CARD_W + spreadOffset * (visible.length - 1);
		if (spreadW <= measuredWidth) {
			// Enough room — cards side by side, no overlap
			effectiveOffset = spreadOffset;
			stackWidth = spreadW;
		} else {
			// Not enough room — start overlapping to fit within measuredWidth
			effectiveOffset = Math.max(
				MIN_OFFSET,
				(measuredWidth - CARD_W) / (visible.length - 1),
			);
			stackWidth = measuredWidth;
		}
	} else {
		// stretch but not yet measured, or non-stretch: use fixed stack offset
		effectiveOffset = STACK_OFFSET;
		stackWidth = CARD_W + STACK_OFFSET * Math.max(0, visible.length - 1);
	}

	// ─── Shared inner content ──────────────────────────────────────────────
	const innerStack = (
		<div
			className={`vale-game-surface relative flex-shrink-0 ${canExpand ? "cursor-pointer group" : ""}`}
			style={{ width: stackWidth, height: cardH }}
			onClick={canExpand ? () => setExpanded(true) : undefined}
		>
			{visible.map((card, i) => (
				<div
					key={card.id}
					className="absolute"
					style={{ left: i * effectiveOffset, zIndex: i + 1 }}
				>
					{faceDown ? (
						<CardBack width={cardW} height={cardH} />
					) : (
						<CardImage card={card} width={CARD_W} height={CARD_H} />
					)}
				</div>
			))}

			{/* Count badge — top-right of the rightmost card */}
			<div
				className="absolute bg-surface border border-field-line text-ink font-bold rounded-full flex items-center justify-center"
				style={{
					top: -7,
					right: -9,
					zIndex: visible.length + 2,
					minWidth: 18,
					height: 18,
					fontSize: 9,
					paddingInline: 3,
				}}
			>
				{cards.length}
			</div>

			{/* Click-to-expand hover tint */}
			{canExpand && (
				<div
					className="absolute inset-0 bg-black/0 group-hover:bg-black/20 rounded transition-colors duration-150 pointer-events-none"
					style={{ zIndex: visible.length + 1 }}
				/>
			)}
		</div>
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
			{expanded && createPortal(
				<div
					className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4"
					onClick={() => setExpanded(false)}
				>
					<div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
					<div
						className="relative flex max-h-[90dvh] w-full max-w-screen-2xl flex-col rounded-xl border border-line/80 bg-surface/95 p-5 shadow-2xl"
						onClick={(e) => e.stopPropagation()}
					>
						<div className="mb-4 flex shrink-0 items-center justify-between">
							<h3 className="text-ink font-bold text-sm">
								{label}
								<span className="text-muted font-normal ml-1.5 text-xs">
									({cards.length})
								</span>
							</h3>
							<button
								aria-label={t("close")}
								onClick={() => setExpanded(false)}
								className="text-muted hover:text-ink transition-colors cursor-pointer"
							>
								<X aria-hidden="true" size={18} />
							</button>
						</div>

						<div className="flex min-h-0 flex-wrap justify-center gap-4 overflow-y-auto py-2">
							{cards.map((card, i) => (
								<ModalCard key={card.id ?? i} card={card} faceDown={faceDown} />
							))}
						</div>

						{!faceDown && (
							<p className="text-muted text-[10px] mt-3">
								<Info aria-hidden="true" size={14} className="inline-block mr-1" />
								{t("hoverCardHelp")}
							</p>
						)}
					</div>
				</div>,
				document.body,
			)}
		</>
	);
}
