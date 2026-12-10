import { useLayoutEffect, useRef, type ReactNode } from "react";
import blueAgent1 from "../../../assets/codenames/blue-agent-1.jpg";
import blueAgent2 from "../../../assets/codenames/blue-agent-2.jpg";
import bystander1 from "../../../assets/codenames/bystander-1.jpg";
import bystander2 from "../../../assets/codenames/bystander-2.jpg";
import redAgent1 from "../../../assets/codenames/red-agent-1.jpg";
import redAgent2 from "../../../assets/codenames/red-agent-2.jpg";
import assassin from "../../../assets/codenames/spy.jpg";

const artwork = {
	red: [redAgent1, redAgent2],
	blue: [blueAgent1, blueAgent2],
	bystander: [bystander1, bystander2],
	assassin: [assassin, assassin],
};

export type CardIdentity = keyof typeof artwork;

export function IdentityCardArt({
	identity,
	variant = 0,
	className = "",
}: {
	identity: CardIdentity;
	variant?: 0 | 1;
	className?: string;
}) {
	return <img src={artwork[identity][variant]} alt="" className={`w-full rounded-md ${className}`} />;
}

const identityStyle: Record<CardIdentity, string> = {
	red: "bg-red-100 text-red-950",
	blue: "bg-sky-100 text-sky-950",
	bystander: "bg-stone-200 text-stone-900",
	assassin: "bg-black text-white",
};

const keyStyle: Record<CardIdentity, string> = {
	red: "bg-[#ef6267] text-[#210a0e]",
	blue: "bg-[#4da8ef] text-[#07182b]",
	bystander: "bg-[#efdbb8] text-[#241a10]",
	assassin: "bg-[#242731] text-white",
};

type Face =
	| { state: "hidden" }
	| { state: "key" | "revealed"; identity: CardIdentity; label: string; variant?: 0 | 1 };

function FittedWordLabel({ word, language }: { word: string; language?: string }) {
	const label = useRef<HTMLSpanElement>(null);
	const text = useRef<HTMLSpanElement>(null);

	useLayoutEffect(() => {
		const frame = label.current;
		const wordText = text.current;
		if (!frame || !wordText) return;
		let mounted = true;

		function fitWord() {
			if (!mounted || !frame || !wordText) return;
			const available = frame.clientWidth - 4;
			if (available <= 0) return;
			wordText.style.removeProperty("font-size");
			if (getComputedStyle(wordText).whiteSpace !== "nowrap") return;
			const width = wordText.offsetWidth;
			if (width > available) {
				const baseSize = Number.parseFloat(getComputedStyle(wordText).fontSize);
				wordText.style.fontSize = `${Math.floor(10 * baseSize * available / width) / 10}px`;
			}
		}

		fitWord();
		const sizeObserver = new ResizeObserver(fitWord);
		sizeObserver.observe(frame);
		void document.fonts.ready.then(fitWord);
		return () => {
			mounted = false;
			sizeObserver.disconnect();
		};
	}, [word]);

	return (
		<span ref={label} className="absolute inset-x-[6%] bottom-[10%] grid min-h-[40%] place-items-center overflow-hidden rounded-sm border border-[#7c593b]/25 bg-[#fff9ed] font-extrabold leading-none tracking-tight text-[#302012]">
			<span ref={text} lang={language} className="block w-full px-px py-0.5 text-[0.6875rem] wrap-anywhere sm:w-max sm:p-0 sm:text-[clamp(0.6875rem,2.9vw,1.05rem)] sm:whitespace-nowrap">{word}</span>
		</span>
	);
}

export function WordCard({
	word,
	wordLanguage,
	face = { state: "hidden" },
	selected,
	disabled,
	matchTile,
	motion,
	onSelect,
	onInspect,
	children,
}: {
	word: string;
	wordLanguage?: string;
	face?: Face;
	selected?: boolean;
	disabled?: boolean;
	matchTile?: boolean;
	motion?: "pending" | "revealed";
	onSelect?: () => void;
	onInspect?: () => void;
	children?: ReactNode;
}) {
	const faceStyle = face.state === "hidden"
		? matchTile ? "bg-linear-to-br from-[#fae7c7] to-[#edcf9d] text-[#302012]" : "bg-paper text-ink"
		: (face.state === "key" ? keyStyle : identityStyle)[face.identity];
	const dimensions = matchTile ? "min-h-11 aspect-[3/2] self-start" : "min-h-12";
	const border = selected ? "border-info ring-2 ring-inset ring-info"
		: matchTile && face.state === "hidden" ? "border-[#b99565]" : "border-line";
	const className = `relative flex min-w-0 w-full flex-col items-center justify-center overflow-hidden rounded-lg border px-1 py-1.5 text-center shadow-sm ${dimensions} ${border} ${faceStyle} ${motion === "pending" ? "codenames-tile-pending z-10" : ""}`;
	const description = face.state === "hidden" ? word : `${word} · ${face.label}`;
	const buttonStyle = "touch-manipulation enabled:cursor-pointer enabled:hover:border-info focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info";
	if (matchTile && face.state === "revealed") {
		const artworkStyle = "absolute inset-0 size-full object-cover";
		const revealStyle = `${className} ${motion === "revealed" ? "codenames-tile-revealed" : ""}`;
		const src = artwork[face.identity][face.variant ?? 0];
		return onInspect ? (
			<button type="button" aria-haspopup="dialog" aria-label={description} title={description}
				className={`${revealStyle} ${buttonStyle}`} onClick={onInspect}>
				<img src={src} alt="" className={artworkStyle} />
			</button>
		) : (
			<div className={revealStyle}>
				<img src={src} alt={description} title={description} className={artworkStyle} />
			</div>
		);
	}
	const content = matchTile ? (
		<>
			<span aria-hidden="true"
				className="pointer-events-none absolute inset-[5%] rounded-[0.3rem] border border-current/20 bg-linear-to-br from-white/20 via-transparent to-black/5" />
			<FittedWordLabel word={word} language={wordLanguage} />
			{face.state === "key" && <span className="sr-only">{face.label}</span>}
			{children}
		</>
	) : (
		<>
			{face.state === "revealed" && (
				<IdentityCardArt
					identity={face.identity}
					variant={face.variant}
					className="mb-1 aspect-[3/2] object-cover"
				/>
			)}
			<span className="block max-w-full text-xs font-bold leading-tight [overflow-wrap:anywhere] sm:text-base">
				{word}
			</span>
			{face.state !== "hidden" && (
				<span className={face.state === "key"
					? "sr-only"
					: "block max-w-full text-[0.6875rem] leading-tight [overflow-wrap:anywhere]"}>
					{face.label}
				</span>
			)}
			{children}
		</>
	);

	return onSelect || onInspect ? (
		<button
			type="button"
			className={`${className} ${buttonStyle}`}
				disabled={disabled}
			aria-label={description}
			aria-pressed={onSelect ? selected : undefined}
			aria-haspopup={onInspect ? "dialog" : undefined}
			title={description}
			onClick={onSelect ?? onInspect}
		>
			{content}
		</button>
	) : (
		<div className={className}>{content}</div>
	);
}
