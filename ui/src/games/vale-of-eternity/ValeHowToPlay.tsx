import { BookOpen, Layers } from "lucide-react";
import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { translations } from "../../i18n/translations";
import type { Language } from "../../i18n/translations";
import { CardRepository } from "./components/CardRepository";
import { RuleBookContent } from "./components/RuleBookContent";
import { ValeLanguageContext } from "./i18n";
import "./sprites.css";
import "./reference.css";

const tabs = [
	{ id: "rules", icon: BookOpen, label: "rulebook", search: "" },
	{ id: "cards", icon: Layers, label: "cardRepository", search: "?tab=cards" },
] as const;

type Tab = (typeof tabs)[number]["id"];

export default function ValeHowToPlay({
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
	const messages = translations[language];
	const [search] = useSearchParams();
	const navigate = useNavigate();
	const selected: Tab = search.get("tab") === "cards" ? "cards" : "rules";
	const tabLinks = useRef(new Map<Tab, HTMLAnchorElement>());

	function onTabKeyDown(event: KeyboardEvent<HTMLAnchorElement>, tab: Tab) {
		const next =
			event.key === "Home"
				? tabs[0]
				: event.key === "End"
					? tabs[1]
					: event.key === "ArrowLeft" || event.key === "ArrowRight"
						? tabs[tab === "rules" ? 1 : 0]
						: undefined;
		if (!next) return;
		event.preventDefault();
		tabLinks.current.get(next.id)?.focus();
		if (next.id !== selected) void navigate({ search: next.search });
	}

	return (
		<ValeLanguageContext.Provider value={language}>
			<div className="vale-reference mt-5 min-w-0">
				<header className="vale-reference-banner relative isolate mb-3 grid place-items-center overflow-hidden rounded-2xl px-4 py-6 text-white">
					{banner && <img src={banner} alt="" className="absolute inset-x-0 bottom-0 -z-20 w-full object-cover object-bottom" />}
					<h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
				</header>
				<div
					className="vale-reference-tabs flex gap-1 border-b border-line"
					role="tablist"
					aria-label={messages.howToPlay}
				>
					{tabs.map(({ id, icon: Icon, label, search }) => (
						<Link
							key={id}
							ref={(link) => {
								if (link) tabLinks.current.set(id, link);
								else tabLinks.current.delete(id);
							}}
							to={{ search }}
							role="tab"
							id={`vale-${id}-tab`}
							aria-selected={id === selected}
							aria-controls={`vale-${id}-panel`}
							tabIndex={id === selected ? 0 : -1}
							onKeyDown={(event) => onTabKeyDown(event, id)}
							className="inline-flex min-h-11 items-center gap-2 rounded-t-lg px-3 py-2 font-semibold text-muted no-underline sm:px-4"
						>
							<Icon size={19} aria-hidden="true" className="shrink-0" />
							{messages[label]}
						</Link>
					))}
				</div>
				{tabs.map(({ id }) => (
					<div
						key={id}
						role="tabpanel"
						id={`vale-${id}-panel`}
						aria-labelledby={`vale-${id}-tab`}
						hidden={selected !== id}
						tabIndex={selected === id ? 0 : -1}
						className="min-w-0 rounded-b-2xl border-x border-b border-line bg-paper p-4 sm:p-6"
					>
						{selected === id &&
							(id === "rules" ? (
								<>
									<a
										href={rulebookUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="text-sm font-semibold text-action-green-hover"
									>
										{messages.officialRulebook}
									</a>
									<RuleBookContent />
								</>
							) : (
								<CardRepository />
							))}
					</div>
				))}
			</div>
		</ValeLanguageContext.Provider>
	);
}
