import { BookOpen, Layers } from "lucide-react";
import { GameResourceBar } from "../../../components/GameResourceBar";
import { games } from "../../../data/games";
import { translations } from "../../../i18n/translations";
import { RuleBookResource } from "./RuleBookContent";
import { CardRepository } from "./CardRepository";
import { useI18n } from "../i18n";
import { VALE_GAME_ID } from "../playContext";

const game = games.find(({ id }) => id === VALE_GAME_ID);

export function GameReference({ lobby = false }: { lobby?: boolean }) {
	const { lang, t } = useI18n();
	const messages = translations[lang];
	if (!game?.rulebook) return null;

	return (
		<GameResourceBar
			closeLabel={t("close")}
			loadingLabel={messages.loading}
			dialogClassName="vale-reference vale-game-surface"
			lobby={lobby ? {
				backTo: `/catalog/${game.id}`,
				backLabel: messages.backToGame,
				gameTitle: game.title[lang],
				lobbyTitle: t("lobby"),
				banner: game.banner,
			} : undefined}
			resources={[
				{ id: "rules", label: messages.howToPlay, icon: BookOpen, content: <RuleBookResource rulebookUrl={game.rulebook.url} /> },
				{ id: "cards", label: t("cardRepository"), icon: Layers, content: <CardRepository /> },
			]}
		/>
	);
}
