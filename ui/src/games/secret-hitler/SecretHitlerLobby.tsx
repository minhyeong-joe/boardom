import { BookOpen } from "lucide-react";
import { lazy } from "react";
import {
	SECRET_HITLER_DEFAULT_FIRST_PRESIDENT,
	SECRET_HITLER_GAME_ID,
	SECRET_HITLER_PACES,
	SECRET_HITLER_PLAYER_COUNTS,
} from "../../../../shared/secret-hitler-room.mjs";
import { GameResourceBar } from "../../components/GameResourceBar";
import { MultiplayerLobby } from "../../components/MultiplayerLobby";
import type { RoomActions } from "../../components/RoomActionsMenu";
import { games } from "../../data/games";
import { roomLobbyText } from "../../i18n/roomLobbyText";
import { translations } from "../../i18n/translations";
import {
	secretHitlerFirstPresidentOptions,
	secretHitlerPaceHelp,
	secretHitlerRoomError,
	secretHitlerRoomText,
	secretHitlerTitle,
} from "./i18n";
import { SECRET_HITLER_ROOM_PATH } from "./paths";
import { useSecretHitlerPlay } from "./playContext";

const banner = games.find(({ id }) => id === SECRET_HITLER_GAME_ID)?.banner;
const Rulebook = lazy(() =>
	import("./SecretHitlerRulebook").then(({ SecretHitlerRulebook }) => ({
		default: SecretHitlerRulebook,
	})),
);

export function SecretHitlerResources({
	lobby = false,
	roomActions,
}: {
	lobby?: boolean;
	roomActions?: RoomActions;
}) {
	const { language } = useSecretHitlerPlay();
	const labels = roomLobbyText[language];
	const messages = translations[language];
	return (
		<GameResourceBar
			closeLabel={labels.close}
			loadingLabel={messages.loading}
			roomActions={roomActions}
			lobby={
				lobby
					? {
							backTo: "/catalog",
							backLabel: messages.backToCatalog,
							lobbyTitle: labels.lobby,
							gameTitle: secretHitlerTitle[language],
							banner,
							imagePosition: "object-top",
						}
					: undefined
			}
			resource={{
				label: messages.howToPlay,
				icon: BookOpen,
				content: <Rulebook language={language} />,
			}}
		/>
	);
}

export default function SecretHitlerLobby() {
	const { socket, user, language, connection } = useSecretHitlerPlay();
	return (
		<MultiplayerLobby
			socket={socket}
			connection={connection}
			language={language}
			displayName={user.displayName ?? user.username}
			roomPath={SECRET_HITLER_ROOM_PATH}
			labels={{ ...roomLobbyText[language], ...secretHitlerRoomText[language] }}
			roomError={(code) => secretHitlerRoomError(language, code)}
			defaultFirstPlayerMode={SECRET_HITLER_DEFAULT_FIRST_PRESIDENT}
			firstPlayerOptions={secretHitlerFirstPresidentOptions(language)}
			playerCounts={SECRET_HITLER_PLAYER_COUNTS}
			playerCountDropdown
			paceOptions={SECRET_HITLER_PACES}
			paceHelp={secretHitlerPaceHelp[language]}
			spectatorRolesLabel={secretHitlerRoomText[language].spectatorRoles}
			supportsSeatOrder
			showReturnToRoom
			resources={<SecretHitlerResources lobby />}
		/>
	);
}
