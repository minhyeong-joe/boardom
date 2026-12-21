import { ArrowLeft, BookOpen } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { EXPLODING_KITTENS_GAME_ID } from "../../../../shared/exploding-kittens-room.mjs";
import { GameBanner } from "../../components/GameBanner";
import { GameResourceBar } from "../../components/GameResourceBar";
import type { RoomActions } from "../../components/RoomActionsMenu";
import { games } from "../../data/games";
import { roomLobbyText } from "../../i18n/roomLobbyText";
import { translations, type Language } from "../../i18n/translations";
import { EXPLODING_KITTENS_LOBBY_PATH } from "./paths";

const HowToPlay = lazy(() => import("./HowToPlay"));
const game = games.find(({ id }) => id === EXPLODING_KITTENS_GAME_ID)!;

export function ExplodingKittensResources({
	language,
	lobby = false,
	roomActions,
}: {
	language: Language;
	lobby?: boolean;
	roomActions?: RoomActions;
}) {
	const messages = translations[language];
	const labels = roomLobbyText[language];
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
							gameTitle: game.title[language],
							lobbyTitle: labels.lobby,
							banner: game.banner,
							imagePosition: "object-[center_40%]",
							bannerClassName: "lg:py-13",
						}
					: undefined
			}
			resource={{
				label: messages.howToPlay,
				icon: BookOpen,
				content: (
					<HowToPlay language={language} rulebookUrl={game.rulebook?.url} />
				),
			}}
		/>
	);
}

export default function ExplodingKittensResourcePage({
	language,
	resource,
	signedIn,
}: {
	language: Language;
	resource: "rules" | "cards";
	signedIn: boolean;
}) {
	const messages = translations[language];
	const labels = roomLobbyText[language];
	return (
		<div className="grid w-full max-w-5xl min-w-0 gap-4">
			<nav className="flex flex-wrap gap-2">
				<Link
					to={signedIn ? EXPLODING_KITTENS_LOBBY_PATH : "/"}
					className="game-back-link"
				>
					<ArrowLeft size={18} aria-hidden="true" />
					{signedIn ? labels.backToLobby : messages.signIn}
				</Link>
			</nav>
			<GameBanner
				title={game.title[language]}
				heading={messages.howToPlay}
				banner={game.banner}
				imagePosition="object-center"
			/>
			<Suspense fallback={<p role="status">{messages.loading}</p>}>
				<HowToPlay
					key={resource}
					initialTab={resource}
					language={language}
					rulebookUrl={game.rulebook?.url}
				/>
			</Suspense>
		</div>
	);
}
