import { lazy, Suspense, useState } from "react";
import {
	ArrowLeft,
	BookOpen,
	Clock3,
	Dices,
	Gauge,
	Play,
	Users,
} from "lucide-react";
import { Link, Navigate, useParams } from "react-router";
import { CODENAMES_GAME_ID } from "../../../shared/codenames-room.mjs";
import { CODENAMES_LOBBY_PATH } from "../games/codenames/playContext";
import { CatalogFilter } from "../components/CatalogFilter";
import { complexityTiers, games, playTimeCategories } from "../data/games";
import type { Game } from "../data/games";
import { translations } from "../i18n/translations";
import type { Language } from "../i18n/translations";
import {
	SPLENDOR_GAME_ID,
	SPLENDOR_LOBBY_PATH,
} from "../games/splendor/playContext";
import {
	VALE_GAME_ID,
	VALE_LOBBY_PATH,
} from "../games/vale-of-eternity/playContext";

const ValeHowToPlay = lazy(
	() => import("../games/vale-of-eternity/ValeHowToPlay"),
);
const SplendorHowToPlay = lazy(
	() => import("../games/splendor/SplendorHowToPlay"),
);
const CodenamesHowToPlay = lazy(
	() => import("../games/codenames/CodenamesHowToPlay"),
);

function range(min: number, max: number) {
	return min === max ? String(min) : `${min}–${max}`;
}

type ActiveUsersByGame = Partial<Record<string, number>>;

const lobbyPaths: Partial<Record<string, string>> = {
	[VALE_GAME_ID]: VALE_LOBBY_PATH,
	[SPLENDOR_GAME_ID]: SPLENDOR_LOBBY_PATH,
	[CODENAMES_GAME_ID]: CODENAMES_LOBBY_PATH,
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
						<li key={game.id}>
							<Link className="game-card" to={`/catalog/${game.id}`}>
								<div className="game-banner" aria-hidden="true">
									{game.banner ? (
										<img src={game.banner} alt="" />
									) : (
										<Dices size={44} />
									)}
								</div>
								<div className="p-4">
									<div className="mb-3 grid justify-items-start gap-1">
										<h2>{game.title[language]}</h2>
										<GameStatus gameId={game.id} count={activeUsersByGame[game.id]} language={language} compact />
									</div>
									<GameMetadata game={game} language={language} />
								</div>
							</Link>
						</li>
					))}
				</ul>
			) : (
				<p role="status">{messages.noMatchingGames}</p>
			)}
		</section>
	);
}

function GameBackLink({ to, label }: { to: string; label: string }) {
	return (
		<Link className="game-back-link" to={to}>
			<ArrowLeft size={18} aria-hidden="true" />
			{label}
		</Link>
	);
}

export function GameDetail({
	language,
	view = "detail",
	activeUsersByGame,
}: {
	language: Language;
	view?: "detail" | "rules" | "room";
	activeUsersByGame?: ActiveUsersByGame;
}) {
	const { gameId } = useParams();
	const game = games.find(({ id }) => id === gameId);
	const messages = translations[language];

	if (!game) {
		return (
			<section className="panel game-subpage">
				<GameBackLink to="/catalog" label={messages.backToCatalog} />
				<h1>{messages.gameNotFound}</h1>
			</section>
		);
	}

	const title = game.title[language];
	const lobbyPath = lobbyPaths[game.id];
	if (view === "room" && lobbyPath) {
		return <Navigate to={lobbyPath} replace />;
	}
	if (view === "rules" && game.id === "vale-of-eternity" && game.rulebook) {
		return (
			<section className="game-detail vale-how-to-play">
				<GameBackLink to={`/catalog/${game.id}`} label={messages.backToGame} />
				<Suspense fallback={<p role="status">{messages.loading}</p>}>
					<ValeHowToPlay
						language={language}
						title={title}
						banner={game.banner}
						rulebookUrl={game.rulebook.url}
					/>
				</Suspense>
			</section>
		);
	}
	if (view === "rules" && game.id === "splendor" && game.rulebook) {
		return (
			<section className="game-detail min-w-0">
				<GameBackLink to={`/catalog/${game.id}`} label={messages.backToGame} />
				<Suspense fallback={<p role="status">{messages.loading}</p>}>
					<SplendorHowToPlay
						language={language}
						title={title}
						banner={game.banner}
						rulebookUrl={game.rulebook.url}
					/>
				</Suspense>
			</section>
		);
	}

	if (view === "rules" && game.id === "codenames") {
		return (
			<section className="game-detail min-w-0">
				<GameBackLink to={`/catalog/${game.id}`} label={messages.backToGame} />
				<Suspense fallback={<p role="status">{messages.loading}</p>}>
					<CodenamesHowToPlay
						language={language}
						title={title}
						banner={game.banner}
					/>
				</Suspense>
			</section>
		);
	}

	if (view !== "detail") {
		return (
			<section className="panel game-subpage">
				<GameBackLink to={`/catalog/${game.id}`} label={messages.backToGame} />
				<h1>{title}</h1>
				{view === "rules" && game.rulebook ? (
					<>
						<h2>{messages.howToPlay}</h2>
						<ol>
							{game.rulebook.phases?.map((phase) => (
								<li key={phase.en}>{phase[language]}</li>
							))}
						</ol>
						<a href={game.rulebook.url}>{messages.officialRulebook}</a>
					</>
				) : (
					<p>
						{view === "room" && game.rulebook
							? messages.roomPlaceholder
							: messages.comingSoon}
					</p>
				)}
			</section>
		);
	}

	const credits = [
		[messages.publisher, game.publisher],
		[messages.publishedAt, game.publishedAt],
		[messages.designer, game.designer],
		[messages.artist, game.artist],
		[messages.developer, game.developer],
	];

	return (
		<article className="game-detail">
			<GameBackLink to="/catalog" label={messages.backToCatalog} />
			<div className="game-detail-layout">
				<div
					className={
						game.cover ? "game-detail-cover" : "game-detail-cover aspect-square"
					}
					aria-hidden="true"
				>
					{game.cover ? (
						<img className="h-auto w-full" src={game.cover} alt="" />
					) : (
						<Dices size={72} />
					)}
				</div>
				<div className="game-detail-content">
					<h1>{title}</h1>
					<GameMetadata game={game} language={language} />
					<p className="game-description">{game.description[language]}</p>
					<p className="mt-0 mb-2">
						<GameStatus gameId={game.id} count={activeUsersByGame?.[game.id]} language={language} />
					</p>
					{(game.rulebook || lobbyPath) && (
						<div className="game-actions">
							<Link
								className="game-action game-action-play"
								to={lobbyPath ?? "room"}
							>
								<Play size={23} aria-hidden="true" />
								{messages.play}
							</Link>
							<Link className="game-action game-action-learn" to="rules">
								<BookOpen size={23} aria-hidden="true" />
								{messages.howToPlay}
							</Link>
						</div>
					)}

					<dl className="game-credits">
						{credits.map(
							([label, value]) =>
								value && (
									<div key={label}>
										<dt>{label}</dt>
										<dd>{value}</dd>
									</div>
								),
						)}
					</dl>
				</div>
			</div>
		</article>
	);
}
