import { useId, useState } from "react";
import {
	BookOpen,
	Clock3,
	Dices,
	Gauge,
	Play,
	Users,
} from "lucide-react";
import { Link } from "react-router";
import { CODENAMES_GAME_ID } from "../../../shared/codenames-room.mjs";
import { CODENAMES_LOBBY_PATH } from "../games/codenames/playContext";
import { CoupHowToPlayDialog } from "../games/coup/CoupHowToPlayDialog";
import { SECRET_HITLER_GAME_ID } from "../../../shared/secret-hitler-room.mjs";
import { SECRET_HITLER_LOBBY_PATH } from "../games/secret-hitler/paths";
import { CatalogFilter } from "../components/CatalogFilter";
import { GamePieceDetailsDialog } from "../components/GamePieceDetailsDialog";
import { useTouchInspection } from "../components/useTouchInspection";
import { complexityTiers, games, playTimeCategories } from "../data/games";
import type { Game } from "../data/games";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";
import { translateRoom } from "../i18n/roomText";
import {
	SPLENDOR_GAME_ID,
	SPLENDOR_LOBBY_PATH,
} from "../games/splendor/playContext";
import {
	VALE_GAME_ID,
	VALE_LOBBY_PATH,
} from "../games/vale-of-eternity/playContext";

function range(min: number, max: number) {
	return min === max ? String(min) : `${min}–${max}`;
}

type ActiveUsersByGame = Partial<Record<string, number>>;

const lobbyPaths: Partial<Record<string, string>> = {
	[VALE_GAME_ID]: VALE_LOBBY_PATH,
	[SPLENDOR_GAME_ID]: SPLENDOR_LOBBY_PATH,
	[CODENAMES_GAME_ID]: CODENAMES_LOBBY_PATH,
	[SECRET_HITLER_GAME_ID]: SECRET_HITLER_LOBBY_PATH,
};

function GameStatus({ gameId, count = 0, language, compact = false }: {
	gameId: string;
	count: number | undefined;
	language: Language;
	compact?: boolean;
}) {
	const messages = translations[language];
	if (!lobbyPaths[gameId]) {
		return <span className="text-sm font-semibold text-muted">{messages.comingSoon}</span>;
	}

	const label = messages.activeUsers(count);
	const color = count > 0 ? "text-positive" : "text-muted";
	const dot = count > 0 ? "bg-positive" : "bg-muted";
	return (
		<span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums ${color}`}
			title={compact ? label : undefined}>
			<span className={`size-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
			{compact ? (
				<>
					<span aria-hidden="true">{count.toLocaleString(language)}</span>
					<span className="sr-only">{label}</span>
				</>
			) : label}
		</span>
	);
}

function GameMetadata({ game, language }: { game: Game; language: Language }) {
	const messages = translations[language];
	const players = range(game.players.min, game.players.max);
	const minutes = range(game.playTime.min, game.playTime.max);

	return (
		<dl className="game-metadata">
			<div>
				<dt>
					<Users size={16} aria-hidden="true" /> {messages.players}
				</dt>
				<dd>{players}</dd>
			</div>
			<div>
				<dt>
					<Clock3 size={16} aria-hidden="true" /> {messages.playTime}
				</dt>
				<dd>
					{minutes}
					{messages.minutesSuffix}
				</dd>
			</div>
			<div>
				<dt>
					<Gauge size={16} aria-hidden="true" /> {messages.complexity}
				</dt>
				<dd>{messages[game.complexity]}</dd>
			</div>
		</dl>
	);
}

function CatalogGameDetails({ game, language, descriptionId }: { game: Game; language: Language; descriptionId?: string }) {
	const messages = translations[language];
	const credits = [
		[messages.publisher, game.publisher],
		[messages.publishedAt, game.publishedAt],
		[messages.designer, game.designer],
		[messages.artist, game.artist],
		[messages.developer, game.developer],
	];

	return (
		<>
			<p id={descriptionId} className="game-description">{game.description[language]}</p>
			<dl className="game-credits">
				{credits.map(([label, value]) => value && (
					<div key={label}>
						<dt>{label}</dt>
						<dd>{value}</dd>
					</div>
				))}
			</dl>
		</>
	);
}

function CatalogGameCard({ game, language, activeUsers, onInspect, onOpenGuide }: {
	game: Game;
	language: Language;
	activeUsers: number | undefined;
	onInspect?: () => void;
	onOpenGuide?: () => void;
}) {
	const titleId = useId();
	const descriptionId = `${titleId}-description`;
	const title = game.title[language];
	const destination = lobbyPaths[game.id];
	const guideLabel = translations[language].howToPlay;
	const guideFooter = onOpenGuide && (
		<button type="button" aria-haspopup="dialog" aria-label={`${title} · ${guideLabel}`} onClick={onOpenGuide}
			className="relative flex min-h-11 items-center justify-center gap-2 border-t border-line bg-info-surface px-4 text-sm font-semibold text-info hover:bg-raised focus-visible:outline-offset-[-3px]">
			<BookOpen size={16} aria-hidden="true" />{guideLabel}
		</button>
	);
	const summary = (
		<>
			<div className="game-banner" aria-hidden="true">
				{game.banner ? <img src={game.banner} alt="" /> : <Dices size={44} />}
			</div>
			<div className="p-4">
				<div className="mb-3 grid justify-items-start gap-1">
					<h2 id={titleId}>{title}</h2>
					<GameStatus gameId={game.id} count={activeUsers} language={language} compact />
				</div>
				<GameMetadata game={game} language={language} />
			</div>
		</>
	);

	if (onInspect) {
		return (
			<li className="game-card">
				{summary}
				<button type="button" className="game-card-touch-target" aria-labelledby={titleId} aria-haspopup="dialog" onClick={onInspect} />
				{guideFooter}
			</li>
		);
	}

	const content = (
		<>
			{summary}
			<div className="game-card-preview">
				<p className="m-0 text-base font-bold">{title}</p>
				<CatalogGameDetails game={game} language={language} descriptionId={descriptionId} />
			</div>
		</>
	);
	return (
		<li className="game-card">
			{destination ? (
				<Link className="game-card-surface" to={destination} aria-labelledby={titleId} aria-describedby={descriptionId}>
					{content}
				</Link>
			) : (
				<div className={`game-card-surface ${onOpenGuide ? "relative" : ""}`} role="group" tabIndex={0}
					aria-labelledby={titleId} aria-describedby={descriptionId}>
					{content}
				</div>
			)}
			{guideFooter}
		</li>
	);
}

function CatalogGameDialog({ game, language, activeUsers, onClose, onOpenGuide }: {
	game: Game;
	language: Language;
	activeUsers: number | undefined;
	onClose: () => void;
	onOpenGuide?: () => void;
}) {
	const lobbyPath = lobbyPaths[game.id];
	return (
		<GamePieceDetailsDialog title={game.title[language]} closeLabel={translateRoom(language, "close")} onClose={onClose}>
			<div className="mt-3">
				{game.banner && <div className="game-banner mb-3 rounded-lg" aria-hidden="true"><img src={game.banner} alt="" /></div>}
				<GameStatus gameId={game.id} count={activeUsers} language={language} />
				<div className="mt-3"><GameMetadata game={game} language={language} /></div>
				<CatalogGameDetails game={game} language={language} />
				{lobbyPath && (
					<Link className="game-action game-action-play mt-4 w-full" to={lobbyPath}>
						<Play size={18} aria-hidden="true" />{translations[language].play}
					</Link>
				)}
				{onOpenGuide && (
					<button type="button" aria-haspopup="dialog" className="game-action game-action-play mt-4 w-full" onClick={onOpenGuide}>
						<BookOpen size={18} aria-hidden="true" />{translations[language].howToPlay}
					</button>
				)}
			</div>
		</GamePieceDetailsDialog>
	);
}

const playerCounts = Array.from(
	{ length: Math.max(...games.map((game) => game.players.max)) },
	(_, index) => index + 1,
).filter((count) =>
	games.some(({ players }) => count >= players.min && count <= players.max),
);

export function GameCatalog({ language, activeUsersByGame }: {
	language: Language;
	activeUsersByGame: ActiveUsersByGame;
}) {
	const [search, setSearch] = useState("");
	const [selectedPlayers, setSelectedPlayers] = useState<number[]>([]);
	const [selectedTimes, setSelectedTimes] = useState<
		Game["playTime"]["category"][]
	>([]);
	const [selectedComplexities, setSelectedComplexities] = useState<
		Game["complexity"][]
	>([]);
	const [inspectedGame, setInspectedGame] = useState<Game>();
	const [showCoupGuide, setShowCoupGuide] = useState(false);
	const touchInspection = useTouchInspection();
	const messages = translations[language];
	const query = search.trim().toLowerCase();
	const matchingGames = games.filter(
		(game) =>
			Object.values(game.title).some((title) =>
				title.toLowerCase().includes(query),
			) &&
			(!selectedPlayers.length ||
				selectedPlayers.some(
					(count) => count >= game.players.min && count <= game.players.max,
				)) &&
			(!selectedTimes.length ||
				selectedTimes.includes(game.playTime.category)) &&
			(!selectedComplexities.length ||
				selectedComplexities.includes(game.complexity)),
	);

	function resetFilters() {
		setSearch("");
		setSelectedPlayers([]);
		setSelectedTimes([]);
		setSelectedComplexities([]);
	}

	return (
		<section className="game-catalog" aria-label={messages.catalog}>
			<div className="catalog-filters mb-6 flex flex-wrap items-end gap-3">
				<label>
					{messages.searchGames}
					<input
						type="search"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</label>
				<CatalogFilter
					label={messages.players}
					anyLabel={messages.anyPlayers}
					options={playerCounts.map((count) => ({
						value: count,
						label: String(count),
					}))}
					selected={selectedPlayers}
					onChange={setSelectedPlayers}
				/>
				<CatalogFilter
					label={messages.playTime}
					anyLabel={messages.anyPlayTime}
					options={playTimeCategories.map((category) => ({
						value: category,
						label: messages[category],
					}))}
					selected={selectedTimes}
					onChange={setSelectedTimes}
				/>
				<CatalogFilter
					label={messages.complexity}
					anyLabel={messages.anyComplexity}
					options={complexityTiers.map((tier) => ({
						value: tier,
						label: messages[tier],
					}))}
					selected={selectedComplexities}
					onChange={setSelectedComplexities}
				/>
				<button
					type="button"
					className="secondary-button"
					onClick={resetFilters}
				>
					{messages.resetFilters}
				</button>
			</div>
			{matchingGames.length ? (
				<ul className="game-grid m-0 grid list-none gap-4 p-0">
					{matchingGames.map((game) => (
						<CatalogGameCard key={game.id} game={game} language={language} activeUsers={activeUsersByGame[game.id]}
							onInspect={touchInspection ? () => setInspectedGame(game) : undefined}
							onOpenGuide={game.id === "coup" ? () => setShowCoupGuide(true) : undefined} />
					))}
				</ul>
			) : (
				<p role="status">{messages.noMatchingGames}</p>
			)}
			{inspectedGame && (
				<CatalogGameDialog game={inspectedGame} language={language} activeUsers={activeUsersByGame[inspectedGame.id]}
					onClose={() => setInspectedGame(undefined)}
					onOpenGuide={inspectedGame.id === "coup" ? () => setShowCoupGuide(true) : undefined} />
			)}
			{showCoupGuide && <CoupHowToPlayDialog language={language} onClose={() => setShowCoupGuide(false)} />}
		</section>
	);
}
