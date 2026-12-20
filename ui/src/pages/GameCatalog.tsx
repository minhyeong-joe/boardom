import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import { Clock3, Dices, Gauge, Play, Users } from "lucide-react";
import { Link } from "react-router";
import { CODENAMES_GAME_ID } from "../../../shared/codenames-room.mjs";
import { COUP_GAME_ID } from "../../../shared/coup-room.mjs";
import { CODENAMES_LOBBY_PATH } from "../games/codenames/playContext";
import { COUP_LOBBY_PATH } from "../games/coup/paths";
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
import { BetaTestBadge } from "../components/BetaTestBadge";
import { EXPLODING_KITTENS_ID, EXPLODING_KITTENS_PREVIEW_PATH } from "../games/exploding-kittens/paths";

function range(min: number, max: number) {
	return min === max ? String(min) : `${min}–${max}`;
}

type ActiveUsersByGame = Partial<Record<string, number>>;

const lobbyPaths: Partial<Record<string, string>> = {
	[VALE_GAME_ID]: VALE_LOBBY_PATH,
	[SPLENDOR_GAME_ID]: SPLENDOR_LOBBY_PATH,
	[CODENAMES_GAME_ID]: CODENAMES_LOBBY_PATH,
	[COUP_GAME_ID]: COUP_LOBBY_PATH,
	[SECRET_HITLER_GAME_ID]: SECRET_HITLER_LOBBY_PATH,
};

function GameStatus({
	gameId,
	count = 0,
	language,
	compact = false,
}: {
	gameId: string;
	count: number | undefined;
	language: Language;
	compact?: boolean;
}) {
	const messages = translations[language];
	if (gameId === EXPLODING_KITTENS_ID) {
		return <span className="text-sm font-semibold text-muted">{language === "ko" ? "게임 미리보기" : "Gameplay preview"}</span>;
	}
	if (!lobbyPaths[gameId]) {
		return (
			<span className="text-sm font-semibold text-muted">
				{messages.comingSoon}
			</span>
		);
	}

	const label = messages.activeUsers(count);
	const color = count > 0 ? "text-positive" : "text-muted";
	const dot = count > 0 ? "bg-positive" : "bg-muted";
	return (
		<span
			className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums ${color}`}
			title={compact ? label : undefined}
		>
			<span
				className={`size-2 shrink-0 rounded-full ${dot}`}
				aria-hidden="true"
			/>
			{compact ? (
				<>
					<span aria-hidden="true">{count.toLocaleString(language)}</span>
					<span className="sr-only">{label}</span>
				</>
			) : (
				label
			)}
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

function CatalogGameDetails({
	game,
	language,
	descriptionId,
	showCover = false,
}: {
	game: Game;
	language: Language;
	descriptionId?: string;
	showCover?: boolean;
}) {
	const messages = translations[language];
	const [landscapeCover, setLandscapeCover] = useState(false);
	const cover = showCover ? game.cover : undefined;
	const credits = [
		[messages.publisher, game.publisher],
		[messages.publishedAt, game.publishedAt],
		[messages.designer, game.designer],
		[messages.artist, game.artist],
		[messages.developer, game.developer],
	];
	const description = (
		<p id={descriptionId} className={`game-description ${cover ? "m-0" : "my-3"}`}>
			{game.description[language]}
		</p>
	);

	return (
		<>
			{cover ? (
				<div
					className={`my-3 gap-3 ${landscapeCover ? "grid" : "flex items-start"}`}
				>
					<img
						src={cover}
						alt=""
						className={`rounded-sm object-contain object-top ${landscapeCover ? "max-h-36 w-full" : "h-24 w-20 shrink-0"}`}
						onLoad={({ currentTarget }) => {
							const aspectRatio =
								currentTarget.naturalWidth / currentTarget.naturalHeight;
							setLandscapeCover(aspectRatio >= 1.1);
						}}
					/>
					{description}
				</div>
			) : (
				description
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
		</>
	);
}

function positionGamePreview(preview: HTMLElement, x: number, y: number) {
	const margin = 8;
	const gap = 14;
	const { offsetWidth: width, offsetHeight: height } = preview;
	const viewportWidth = document.documentElement.clientWidth;
	const viewportHeight = document.documentElement.clientHeight;
	const right = x + gap;
	const below = y + gap;
	const left =
		right + width <= viewportWidth - margin ? right : x - gap - width;
	const top =
		below + height <= viewportHeight - margin ? below : y - gap - height;
	preview.style.left = `${Math.max(margin, Math.min(left, viewportWidth - width - margin))}px`;
	preview.style.top = `${Math.max(margin, Math.min(top, viewportHeight - height - margin))}px`;
}

function CatalogGameCard({
	game,
	language,
	activeUsers,
	onInspect,
}: {
	game: Game;
	language: Language;
	activeUsers: number | undefined;
	onInspect?: () => void;
}) {
	const titleId = useId();
	const descriptionId = `${titleId}-description`;
	const title = game.title[language];
	const destination = game.id === EXPLODING_KITTENS_ID ? EXPLODING_KITTENS_PREVIEW_PATH : lobbyPaths[game.id];
	const cardRef = useRef<HTMLLIElement>(null);
	const previewRef = useRef<HTMLDivElement>(null);
	const pointer = useRef({ x: 0, y: 0 });
	const [previewSource, setPreviewSource] = useState<"hover" | "focus" | null>(
		null,
	);
	const activePreview = onInspect ? null : previewSource;

	useLayoutEffect(() => {
		const card = cardRef.current;
		const preview = previewRef.current;
		if (!activePreview || !card || !preview) return;

		const position = () => {
			if (activePreview === "hover") {
				positionGamePreview(preview, pointer.current.x, pointer.current.y);
			} else {
				const { right, top } = card.getBoundingClientRect();
				positionGamePreview(preview, right, top);
			}
		};
		preview.showPopover();
		position();
		const observer = new ResizeObserver(position);
		observer.observe(card);
		observer.observe(preview);
		window.addEventListener("scroll", position, true);
		window.addEventListener("resize", position);
		return () => {
			observer.disconnect();
			window.removeEventListener("scroll", position, true);
			window.removeEventListener("resize", position);
			if (preview.matches(":popover-open")) preview.hidePopover();
		};
	}, [activePreview]);

	useEffect(() => {
		if (!activePreview) return;
		function dismissPreview(event: KeyboardEvent) {
			if (event.key === "Escape") setPreviewSource(null);
		}
		window.addEventListener("keydown", dismissPreview);
		return () => window.removeEventListener("keydown", dismissPreview);
	}, [activePreview]);

	const summary = (
		<>
			<div className="game-banner" aria-hidden="true">
				{game.banner ? <img src={game.banner} alt="" /> : <Dices size={44} />}
			</div>
			<div className="p-4">
				<div className="mb-3 grid justify-items-start gap-1">
					{game.betaTest ? (
						<h2
							className="flex flex-wrap items-center gap-x-2 gap-y-1"
							id={titleId}
						>
							<span>{title}</span>
							<BetaTestBadge language={language} />
						</h2>
					) : (
						<h2 id={titleId}>{title}</h2>
					)}
					<GameStatus
						gameId={game.id}
						count={activeUsers}
						language={language}
						compact
					/>
				</div>
				<GameMetadata game={game} language={language} />
			</div>
		</>
	);

	if (onInspect) {
		return (
			<li className="game-card">
				{summary}
				<button
					type="button"
					className="game-card-touch-target"
					aria-labelledby={titleId}
					aria-haspopup="dialog"
					onClick={onInspect}
				/>
			</li>
		);
	}

	const surfaceProps = {
		className: "game-card-surface",
		"aria-labelledby": titleId,
		"aria-describedby": descriptionId,
		onFocus(event: FocusEvent<HTMLElement>) {
			if (event.currentTarget.matches(":focus-visible")) {
				setPreviewSource((source) => source ?? "focus");
			}
		},
		onBlur() {
			setPreviewSource((source) => (source === "focus" ? null : source));
		},
	};

	return (
		<li
			ref={cardRef}
			className="game-card"
			onPointerEnter={(event) => {
				if (event.pointerType !== "touch") {
					pointer.current = { x: event.clientX, y: event.clientY };
					setPreviewSource("hover");
				}
			}}
			onPointerMove={(event) => {
				const preview = previewRef.current;
				if (
					event.pointerType === "touch" ||
					activePreview !== "hover" ||
					!preview
				)
					return;
				pointer.current = { x: event.clientX, y: event.clientY };
				positionGamePreview(preview, event.clientX, event.clientY);
			}}
			onPointerLeave={(event) => {
				if (event.pointerType === "touch") return;
				const focused =
					event.currentTarget.contains(document.activeElement) &&
					document.activeElement?.matches(":focus-visible");
				setPreviewSource((source) =>
					source === "hover" ? (focused ? "focus" : null) : source,
				);
			}}
		>
			{destination ? (
				<Link {...surfaceProps} to={destination}>
					{summary}
				</Link>
			) : (
				<div {...surfaceProps} role="group" tabIndex={0}>
					{summary}
				</div>
			)}
			<div
				ref={previewRef}
				popover="manual"
				className="pointer-events-none fixed inset-auto m-0 max-h-[calc(100dvh-1rem)] w-[min(21rem,calc(100%-1rem))] overflow-hidden rounded-xl border border-line bg-paper p-4 text-ink shadow-xl"
			>
				<p className="m-0 text-base font-bold">{title}</p>
				<CatalogGameDetails
					game={game}
					language={language}
					descriptionId={descriptionId}
					showCover
				/>
			</div>
		</li>
	);
}

function CatalogGameDialog({
	game,
	language,
	activeUsers,
	onClose,
}: {
	game: Game;
	language: Language;
	activeUsers: number | undefined;
	onClose: () => void;
}) {
	const lobbyPath = lobbyPaths[game.id];
	return (
		<GamePieceDetailsDialog
			title={game.title[language]}
			closeLabel={translateRoom(language, "close")}
			onClose={onClose}
		>
			<div className="mt-3">
				{game.banner && (
					<div className="game-banner mb-3 rounded-lg" aria-hidden="true">
						<img src={game.banner} alt="" />
					</div>
				)}
				<GameStatus gameId={game.id} count={activeUsers} language={language} />
				<div className="mt-3">
					<GameMetadata game={game} language={language} />
				</div>
				<CatalogGameDetails game={game} language={language} />
				{lobbyPath && (
					<Link
						className="game-action game-action-play mt-4 w-full"
						to={lobbyPath}
					>
						<Play size={18} aria-hidden="true" />
						{translations[language].play}
					</Link>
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

export function GameCatalog({
	language,
	activeUsersByGame,
}: {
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
						<CatalogGameCard
							key={game.id}
							game={game}
							language={language}
							activeUsers={activeUsersByGame[game.id]}
							onInspect={
								touchInspection && game.id !== EXPLODING_KITTENS_ID ? () => setInspectedGame(game) : undefined
							}
						/>
					))}
				</ul>
			) : (
				<p role="status">{messages.noMatchingGames}</p>
			)}
			{inspectedGame && (
				<CatalogGameDialog
					game={inspectedGame}
					language={language}
					activeUsers={activeUsersByGame[inspectedGame.id]}
					onClose={() => setInspectedGame(undefined)}
				/>
			)}
		</section>
	);
}
