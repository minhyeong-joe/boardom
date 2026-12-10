import type { ReactNode } from "react";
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

export function WordCard({
	word,
	face = { state: "hidden" },
	selected,
	onSelect,
	children,
}: {
	word: string;
	face?: Face;
	selected?: boolean;
	onSelect?: () => void;
	children?: ReactNode;
}) {
	const faceStyle = face.state === "hidden"
		? "bg-paper text-ink"
		: (face.state === "key" ? keyStyle : identityStyle)[face.identity];
	const className = `relative flex min-h-12 min-w-0 w-full flex-col items-center justify-center overflow-hidden rounded-lg border px-1 py-1.5 text-center shadow-sm ${selected ? "border-info ring-2 ring-inset ring-info" : "border-line"} ${faceStyle}`;
	const content = (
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

	return onSelect && face.state !== "revealed" ? (
		<button
			type="button"
			className={`${className} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info`}
			aria-pressed={selected}
			onClick={onSelect}
		>
			{content}
		</button>
	) : (
		<div className={className}>{content}</div>
	);
}
