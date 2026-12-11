import { BookOpen, Layers } from "lucide-react";
import { useRef, useState } from "react";
import { BoardGameResources } from "../../../components/BoardGameResources";
import type { RoomActions } from "../../../components/RoomActionsMenu";
import { games } from "../../../data/games";
import { translations } from "../../../i18n/translations";
import { RuleBookResource } from "./RuleBookContent";
import { CardRepository } from "./CardRepository";
import { useI18n } from "../i18n";
import { VALE_GAME_ID } from "../playContext";

const game = games.find(({ id }) => id === VALE_GAME_ID);

function ValeGuide({ rulebookUrl }: { rulebookUrl: string }) {
	const { lang } = useI18n();
	const messages = translations[lang];
	const top = useRef<HTMLDivElement>(null);
	const [showCards, setShowCards] = useState(false);
	const sections = [
		{ cards: false, label: messages.rulebook, Icon: BookOpen },
		{ cards: true, label: messages.cardRepository, Icon: Layers },
	];

	return (
		<div ref={top}>
			<div className="sticky top-0 z-10 mb-4 flex flex-wrap gap-2 border-b border-line bg-paper pb-3"
				role="group" aria-label={messages.howToPlay}>
				{sections.map(({ cards, label, Icon }) => (
					<button key={label} type="button" aria-pressed={showCards === cards}
						className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-muted hover:bg-raised aria-pressed:border-positive-line aria-pressed:bg-positive-surface aria-pressed:text-positive"
						onClick={() => {
							if (showCards === cards) return;
							setShowCards(cards);
							top.current?.scrollIntoView({ block: "start" });
						}}>
						<Icon size={16} aria-hidden="true" />{label}
					</button>
				))}
			</div>
			{showCards ? <CardRepository /> : <RuleBookResource rulebookUrl={rulebookUrl} />}
		</div>
	);
}

export function GameReference({ lobby = false, roomActions }: { lobby?: boolean; roomActions?: RoomActions }) {
	const { lang, t } = useI18n();

	return (
		<BoardGameResources
			game={game}
			language={lang}
			closeLabel={t("close")}
			lobbyTitle={t("lobby")}
			lobby={lobby}
			roomActions={roomActions}
			dialogClassName="vale-reference vale-game-surface"
			renderRulebook={(url) => <ValeGuide rulebookUrl={url} />}
		/>
	);
}
