import { ArrowUpRight } from "lucide-react";
import { SPLENDOR_GEMS } from "../../../../shared/splendor-room.mjs";
import { HowToPlayBanner } from "../../components/HowToPlayBanner";
import { translations, type Language } from "../../i18n/translations";
import { AssetDetails } from "./components/AssetDetails";
import { Card } from "./components/Card";
import { Gem } from "./components/Gem";
import { Noble } from "./components/Noble";
import {
	splendorRules,
	splendorText,
	type GemName,
} from "./i18n";

const exampleCard = {
	tier: 2,
	bonus: "ruby",
	number: 1,
	prestige: 2,
	costGem: "onyx",
	cost: 5,
} as const;
const exampleNoble = {
	id: "catherine",
	prestige: 3,
	requirements: ["sapphire", "emerald", "ruby"],
	amount: 3,
} as const;

const anatomy = [
	{ id: "card-prestige", label: "prestige", position: "top-[8%] -left-3" },
	{ id: "card-bonus", label: "bonus", position: "top-[8%] -right-3" },
	{ id: "card-cost", label: "cost", position: "bottom-[8%] -left-3" },
] as const;

const topics = [
	{ id: "your-turn", label: "yourTurn" },
	{ id: "development-cards", label: "developmentCards" },
	{ id: "nobles", label: "nobles" },
	{ id: "winning", label: "winning" },
] as const;

const sectionClass = "scroll-mt-6 border-t border-line py-7";
const headingClass = "mt-0 mb-3 text-xl font-bold text-ink sm:text-2xl";
const actionClass =
	"flex flex-col items-start gap-3 rounded-xl border border-line p-3 sm:flex-row sm:items-center sm:p-4 [&_h3]:m-0 [&_p]:mt-1 [&_p]:mb-0";
const exampleClass =
	"flex min-h-20 shrink-0 items-center justify-center gap-2 rounded-lg bg-surface p-2 sm:w-56";
const calloutClass =
	"inline-grid size-7 shrink-0 place-items-center rounded-full border border-line bg-paper text-sm font-bold text-ink";
const noteClass = "rounded-md border-s-4 px-3 py-2.5";
const importantClass = `${noteClass} border-warning-line bg-warning-surface text-warning`;
const reminderClass = `${noteClass} border-info-line bg-info-surface text-info`;

function GemAmount({
	gem,
	count,
	language,
	imageSize = "size-7.5",
}: {
	gem: GemName;
	count?: number;
	language: Language;
	imageSize?: string;
}) {
	return (
		<span className="inline-flex items-center gap-0.5 align-middle font-bold">
			{count}
			<Gem
				gem={gem}
				alt={splendorText[language].gems[gem]}
				className={`${imageSize} object-contain`}
			/>
		</span>
	);
}

export default function SplendorHowToPlay({
	language,
	title,
	banner,
	rulebookUrl,
}: {
	language: Language;
	title: string;
	banner?: string;
	rulebookUrl: string;
}) {
	return (
		<article className="mt-5 min-w-0 text-ink">
			<HowToPlayBanner
				language={language}
				title={title}
				banner={banner}
				imagePosition="object-bottom sm:object-[center_67%]"
			/>
			<div className="mt-3 rounded-2xl border border-line bg-paper px-4 sm:px-8">
				<SplendorRuleBookContent language={language} rulebookUrl={rulebookUrl} />
			</div>
		</article>
	);
}

export function SplendorRuleBookContent({ language, rulebookUrl }: {
	language: Language;
	rulebookUrl: string;
}) {
	const messages = translations[language];
	const labels = splendorText[language];
	const rules = splendorRules[language];
	const gemAmount = (gem: GemName, count?: number) => (
		<GemAmount gem={gem} count={count} language={language} />
	);
	const gemExample = (gem: GemName) => (
		<AssetDetails language={language} label={labels.gems[gem]}>
			<Gem gem={gem} alt="" className="size-16 object-contain" />
		</AssetDetails>
	);
	const nobleRequirements = (imageSize?: string) =>
		exampleNoble.requirements.map((gem) => (
			<GemAmount
				key={gem}
				gem={gem}
				count={exampleNoble.amount}
				language={language}
				imageSize={imageSize}
			/>
		));
	const anatomyDescriptions = {
		"card-prestige": rules.cardPrestige(exampleCard.prestige),
		"card-bonus": rules.cardBonus(gemAmount(exampleCard.bonus, 1)),
		"card-cost": rules.cardCost(
			gemAmount(exampleCard.costGem, exampleCard.cost),
		),
	};
	const cardDetails = (
		<dl className="m-0 mt-3 grid grid-cols-[auto_auto] items-center gap-x-5 gap-y-1.5 border-t border-line pt-3">
			<dt>{labels.prestige}</dt>
			<dd className="m-0 font-bold">{exampleCard.prestige}</dd>
			<dt>{labels.bonus}</dt>
			<dd className="m-0">
				<GemAmount
					gem={exampleCard.bonus}
					language={language}
					imageSize="size-7.5"
				/>
			</dd>
			<dt>{labels.cost}</dt>
			<dd className="m-0">
				<GemAmount
					gem={exampleCard.costGem}
					count={exampleCard.cost}
					language={language}
					imageSize="size-7.5"
				/>
			</dd>
		</dl>
	);

	return (
		<div className="mx-auto max-w-4xl leading-relaxed text-ink">
			<div className="py-6">
				<p className="m-0 max-w-2xl text-base text-muted">{rules.intro}</p>
				<nav
					className="mt-4 flex flex-wrap gap-2"
					aria-label={messages.howToPlay}
				>
					{topics.map((topic) => (
						<a
							key={topic.id}
							href={`#${topic.id}`}
							className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-positive no-underline hover:bg-surface hover:underline"
						>
							{labels[topic.label]}
						</a>
					))}
				</nav>
			</div>

			<section id="your-turn" className={sectionClass}>
				<h2 className={headingClass}>{labels.yourTurn}</h2>
				<p className="text-muted">{rules.oneAction}</p>
				<ul className="mt-4 grid list-none gap-3 p-0">
					<li className={actionClass}>
						<div className={exampleClass}>
							{gemExample("diamond")}
							{gemExample("sapphire")}
							{gemExample("emerald")}
						</div>
						<div>
							<h3 className="font-bold">{rules.takeDifferentTitle}</h3>
							<p className="text-muted">
								{rules.takeDifferent(gemAmount("gold"))}
							</p>
						</div>
					</li>
					<li className={actionClass}>
						<div className={exampleClass}>
							{gemExample("ruby")}
							{gemExample("ruby")}
						</div>
						<div>
							<h3 className="font-bold">{rules.takeSameTitle}</h3>
							<p className="text-muted">
								{rules.takeSame(gemAmount("gold"))}
							</p>
						</div>
					</li>
					<li className={actionClass}>
						<div className={exampleClass}>
							<AssetDetails language={language} label={labels.level(1)} size="large">
								<Card tier={1} alt="" className="h-30 w-auto" />
							</AssetDetails>
							{gemExample("gold")}
						</div>
						<div>
							<h3 className="font-bold">{rules.reserveTitle}</h3>
							<p className="text-muted">
								{rules.reserve(gemAmount("gold", 1))}
							</p>
						</div>
					</li>
					<li className={actionClass}>
						<div className={exampleClass}>
							<AssetDetails language={language}
								label={labels.level(exampleCard.tier)}
								details={cardDetails}
								size="large"
							>
								<Card
									{...exampleCard}
									alt=""
									className="h-30 w-auto"
								/>
							</AssetDetails>
						</div>
						<div>
							<h3 className="font-bold">{rules.buyTitle}</h3>
							<p className="text-muted">{rules.buy(gemAmount("gold"))}</p>
						</div>
					</li>
				</ul>
				<p className={reminderClass}>
					<strong>{labels.reminder}.</strong> {rules.refill}
				</p>
				<p className={importantClass}>
					<strong>{labels.important}.</strong>{" "}
					{rules.tokenLimit(gemAmount("gold"))}
				</p>
			</section>

			<section id="development-cards" className={sectionClass}>
				<h2 className={headingClass}>{labels.developmentCards}</h2>
				<div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
					<div className="relative mx-3 shrink-0">
						<Card
							{...exampleCard}
							alt=""
							className="block w-36 shadow sm:w-40"
						/>
						{anatomy.map((part, index) => (
							<a
								key={part.id}
								href={`#${part.id}`}
								aria-label={labels[part.label]}
								className={`${calloutClass} absolute shadow-sm no-underline hover:bg-raised ${part.position}`}
							>
								{index + 1}
							</a>
						))}
					</div>
					<div>
						<dl className="m-0 space-y-3">
							{anatomy.map((part, index) => (
								<div key={part.id} id={part.id} className="scroll-mt-6">
									<dt className="flex items-center gap-2 font-bold">
										<span aria-hidden="true" className={calloutClass}>
											{index + 1}
										</span>
										{labels[part.label]}
									</dt>
									<dd className="m-0 ms-9 text-muted">
										{anatomyDescriptions[part.id]}
										{part.id === "card-bonus" && (
											<p className="mt-2 mb-0 rounded-md border border-line bg-raised p-2 text-sm text-ink">
												{rules.bonusRuleNote}
											</p>
										)}
									</dd>
								</div>
							))}
						</dl>
						<p className={reminderClass}>
							<strong>{labels.reminder}.</strong>{" "}
							{rules.paymentExample(
								gemAmount(exampleCard.costGem, 2),
								gemAmount(exampleCard.costGem, exampleCard.cost - 2),
							)}
						</p>
					</div>
				</div>
				<ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 rounded-lg border border-line p-3 text-sm text-muted">
					{SPLENDOR_GEMS.map((gem) => (
						<li key={gem} className="flex items-center gap-1.5">
							<Gem gem={gem} alt="" className="size-9 object-contain" />
							{labels.gems[gem]}
						</li>
					))}
				</ul>
			</section>

			<section id="nobles" className={sectionClass}>
				<h2 className={headingClass}>{labels.nobles}</h2>
				<div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
					<AssetDetails language={language}
						label={labels.nobleNames.catherine}
						details={
							<dl className="m-0 mt-2 grid gap-1 border-t border-line pt-2">
								<dt>{labels.prestige}</dt>
								<dd className="m-0 font-bold">{exampleNoble.prestige}</dd>
								<dt>{labels.requirements}</dt>
								<dd className="m-0 flex flex-wrap gap-x-2">
									{nobleRequirements("size-5")}
								</dd>
							</dl>
						}
					>
						<Noble
							noble={exampleNoble.id}
							label=""
							className="w-28 shrink-0 rounded-lg shadow sm:w-32"
						/>
					</AssetDetails>
					<div className="space-y-2 text-muted">
						<p className="mt-0">
							{rules.nobleVisit(
								<span className="inline-flex flex-wrap gap-x-2 align-middle">
									{nobleRequirements()}
								</span>,
							)}
						</p>
						<p>{rules.noblePrestige(exampleNoble.prestige)}</p>
						<p className={importantClass}>
							<strong>{labels.important}.</strong> {rules.nobleLimit}
						</p>
					</div>
				</div>
			</section>

			<section id="winning" className={sectionClass}>
				<h2 className={headingClass}>{labels.winning}</h2>
				<div className="space-y-2 text-muted">
					<p>{rules.score}</p>
					<p className={importantClass}>
						<strong>{labels.important}.</strong> {rules.finalRound}
					</p>
					<p>{rules.houseRuleScore}</p>
					<p>{rules.winner}</p>
				</div>
			</section>

			<footer className="border-t border-line py-4">
				<a
					href={rulebookUrl}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1.5 text-sm font-semibold text-positive underline underline-offset-4"
				>
					{messages.officialRulebook}{" "}
					<ArrowUpRight size={16} aria-hidden="true" />
				</a>
			</footer>
		</div>
	);
}
