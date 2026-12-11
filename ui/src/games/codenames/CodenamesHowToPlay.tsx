import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { HowToPlayBanner } from "../../components/HowToPlayBanner";
import { translations, type Language } from "../../i18n/translations";
import { WordCard, WordCardGrid, type CardIdentity } from "./components/WordCard";
import { codenamesRules, codenamesText } from "./i18n";

const topics = ["setup", "clues", "voting", "reveals", "winning"] as const;
const keyIdentities = [
	"blue", "blue", "red", "bystander", "assassin",
	"red", "bystander", "blue", "red", "bystander",
	"blue", "red", "bystander", "blue", "red",
	"bystander", "blue", "red", "bystander", "blue",
	"red", "blue", "bystander", "red", "blue",
] as const satisfies readonly CardIdentity[];
const revealCards = [0, 2, 3, 4] as const;
const sectionClass = "scroll-mt-6 border-t border-line py-7 [&_p]:mt-2 [&_p]:mb-0";
const headingClass = "m-0 mb-3 text-xl font-bold text-ink sm:text-2xl";

export default function CodenamesHowToPlay({
	language,
	title,
	banner,
}: {
	language: Language;
	title: string;
	banner?: string;
}) {
	return (
		<article className="mt-5 min-w-0 text-ink">
			<HowToPlayBanner language={language} title={title} banner={banner} />
			<div className="mt-3 rounded-2xl border border-line bg-paper px-4 sm:px-8">
				<CodenamesRuleBookContent language={language} />
			</div>
		</article>
	);
}

export function CodenamesRuleBookContent({ language }: { language: Language }) {
	const rules = codenamesRules[language];
	const { identities } = codenamesText[language];
	const [showKey, setShowKey] = useState(true);
	const officialRules = language === "ko"
		? "https://filemanager.czechgames.com/storage/files/codenames/rules/codenames-rules-ko.pdf"
		: "https://www.czechgames.com/games/codenames#rules";

	return (
		<>
			<div className="py-6">
				<p className="m-0">{rules.intro}</p>
				<nav aria-label={translations[language].rulebook} className="mt-4 flex flex-wrap gap-2">
					{topics.map((topic) => (
						<a
							key={topic}
							href={`#codenames-${topic}`}
							className="inline-flex min-h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink no-underline hover:underline"
						>
							{rules[topic]}
						</a>
					))}
				</nav>
			</div>
			<section id="codenames-setup" className={sectionClass}>
				<h2 className={headingClass}>{rules.setup}</h2>
				{rules.setupText.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
			</section>
			<section id="codenames-clues" className={sectionClass}>
				<h2 className={headingClass}>{rules.clues}</h2>
				<p>{rules.clueText}</p>
				<p>{rules.example}</p>
				<div className="mt-4 min-w-0 max-w-3xl">
					<div className="mb-2 flex flex-wrap gap-2">
						{[true, false].map((keyVisible) => (
							<button type="button" key={String(keyVisible)} aria-pressed={showKey === keyVisible}
								className="min-h-10 cursor-pointer rounded-lg border border-line bg-paper px-3 text-sm font-semibold text-muted hover:bg-raised aria-pressed:border-info-line aria-pressed:bg-info-surface aria-pressed:text-info"
								onClick={() => setShowKey(keyVisible)}>
								{keyVisible ? rules.spymasterView : rules.operativeView}
							</button>
						))}
					</div>
					<WordCardGrid label={showKey ? rules.spymasterView : rules.operativeView}>
						{keyIdentities.map((identity, index) => (
							<WordCard
								key={rules.words[index]}
								word={rules.words[index]}
								wordLanguage={language}
								face={showKey ? { state: "key", identity, label: identities[identity] } : undefined}
							/>
						))}
					</WordCardGrid>
				</div>
			</section>
			<section id="codenames-voting" className={sectionClass}>
				<h2 className={headingClass}>{rules.voting}</h2>
				<ol className="m-0 list-decimal space-y-2 ps-5">
					{rules.voteSteps.map((step, index) => (
						<li key={step}>
							{step}
							{index === 0 && <p className="rounded-md bg-info-surface px-3 py-2 text-sm text-info">{rules.chillNote}</p>}
							{index === 1 && <p className="rounded-md bg-info-surface px-3 py-2 text-sm text-info">{rules.voteNote}</p>}
						</li>
					))}
				</ol>
			</section>
			<section id="codenames-reveals" className={sectionClass}>
				<h2 className={headingClass}>{rules.reveals}</h2>
				<ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
					{revealCards.map((cardIndex, index) => {
						const identity = keyIdentities[cardIndex];
						return (
							<li key={identity} className="grid grid-cols-[minmax(4.5rem,24%)_1fr] items-center gap-3 rounded-xl border border-line bg-surface p-3">
								<WordCard word={rules.words[cardIndex]} face={{ state: "revealed", identity, label: identities[identity] }} />
								<div>
									<h3 className="m-0 font-bold">{identities[identity]}</h3>
									<div className="mt-1">{rules.outcomes[index]}</div>
								</div>
							</li>
						);
					})}
				</ul>
			</section>
			<section id="codenames-winning" className={sectionClass}>
				<h2 className={headingClass}>{rules.winning}</h2>
				<p>{rules.winText}</p>
				<a href={officialRules} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 font-semibold">
					{rules.tabletopRules}
					<ArrowUpRight size={16} aria-hidden="true" />
				</a>
			</section>
		</>
	);
}
