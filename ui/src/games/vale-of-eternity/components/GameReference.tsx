import { ArrowLeft, BookOpen, Layers, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { RuleBookContent } from "./RuleBookContent";
import { CardRepository } from "./CardRepository";
import { useI18n } from "../i18n";

export function GameReference({ gameInfoPath }: { gameInfoPath?: string }) {
	const { t } = useI18n();
	const [view, setView] = useState<"rules" | "cards" | null>(null);
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		if (view) dialog.current?.showModal();
	}, [view]);
	const title = t(view === "rules" ? "ruleBook" : "cardRepository");
	return <>
		<nav className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-700/50 bg-slate-900/90 px-4 py-2 text-xs text-slate-300">
			{gameInfoPath && (
				<Link to={gameInfoPath} className="inline-flex items-center gap-2 font-semibold text-slate-200 no-underline hover:text-white hover:underline">
					<ArrowLeft size={14} aria-hidden="true" />{t("backToGame")}
				</Link>
			)}
			<div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
				<button type="button" onClick={() => setView("rules")} className="inline-flex items-center gap-2 hover:text-white">
					<BookOpen size={14} aria-hidden="true" />{t("ruleBook")}
				</button>
				<button type="button" onClick={() => setView("cards")} className="inline-flex items-center gap-2 hover:text-white">
					<Layers size={14} aria-hidden="true" />{t("cardRepository")}
				</button>
			</div>
		</nav>
		{view && createPortal(<dialog ref={dialog} aria-labelledby="game-reference-title"
			onCancel={() => setView(null)} onClose={() => setView(null)}
			className="vale-reference vale-reference-dark vale-game-surface m-auto h-[90dvh] max-h-[90dvh] w-[min(1100px,96vw)] max-w-none rounded-xl border border-slate-600 bg-slate-900 p-0 text-ink backdrop:bg-black/70">
			<div className="flex h-full min-h-0 flex-col">
				<div className="flex items-center justify-between gap-3 border-b border-slate-700 p-4">
					<h2 id="game-reference-title" className="m-0 font-bold">{title}</h2>
					<button type="button" autoFocus onClick={() => setView(null)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-sm hover:bg-slate-600">
						<X size={14} aria-hidden="true" />{t("close")}
					</button>
				</div>
				<div className="min-h-0 flex-1 overflow-auto p-4">{view === "rules" ? <RuleBookContent /> : <CardRepository />}</div>
			</div>
		</dialog>, document.body)}
	</>;
}
