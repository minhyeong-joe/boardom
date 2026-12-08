import { Layers } from "lucide-react";
import { BoardGameResources } from "../../../components/BoardGameResources";
import { games } from "../../../data/games";
import { RuleBookResource } from "./RuleBookContent";
import { CardRepository } from "./CardRepository";
import { useI18n } from "../i18n";
import { VALE_GAME_ID } from "../playContext";

const game = games.find(({ id }) => id === VALE_GAME_ID);

export function GameReference({ lobby = false }: { lobby?: boolean }) {
	const { lang, t } = useI18n();

	return (
		<BoardGameResources
			game={game}
			language={lang}
			closeLabel={t("close")}
			lobbyTitle={t("lobby")}
			lobby={lobby}
			dialogClassName="vale-reference vale-game-surface"
			renderRulebook={(url) => <RuleBookResource rulebookUrl={url} />}
			extraResources={[
				{ id: "cards", label: t("cardRepository"), icon: Layers, content: <CardRepository /> },
			]}
		/>
	);
}
