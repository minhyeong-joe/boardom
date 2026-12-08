import {
	useState,
	useEffect,
	useEffectEvent,
	useRef,
	type RefObject,
} from "react";
import { useNavigate, useLocation, useParams } from "react-router";
import { toast } from "sonner";
import { MIN_PLAYERS_FOR_KICK_VOTE } from "../../../../../shared/room-votes.mjs";
import { VALE_LOBBY_PATH, useValePlay } from "../playContext";
import { valeAudio } from "../data/audio";
import {
	RoomEvents,
	GameEvents,
	ChatEvents,
	type ChatEntryPayload,
	type RoomDetail,
	type RoomCommandResult,
	type RoomJoinedPayload,
	type RoomLeftPayload,
	type RoomUpdatePayload,
	type RoomUpdatedPayload,
	type RoomPlayerReconnectingPayload,
	type ServerGameState,
	type GameActionPayload,
	type GameEndedPayload,
	type RoomVoteRequest,
	type RoomVoteState,
} from "../sockets/contract";
import type { InteractionPayload } from "../types/game";
import { GameHeader } from "../components/GameHeader";
import { GameEventHistory } from "../components/GameEventHistory";
import { RoomChat } from "../../../components/RoomChat";
import { LeaveRoomDialog } from "../../../components/LeaveRoomDialog";
import { GameRoomDock } from "../../../components/GameRoomDock";
import { PlayerProfileDialog } from "../../../components/PlayerProfileDialog";
import { RoomVoteDialog, VoteCountdown } from "../components/RoomVoteDialog";
import { GameBoard } from "../components/GameBoard";
import { PlayerArea } from "../components/PlayerArea";
import { InteractionModal } from "../components/InteractionModal";
import { GameOverModal } from "../components/GameOverModal";
import { AnimationLayer, type AnimSpec } from "../components/AnimationLayer";
import type {
	GameState,
	GameStatus,
	Player,
	PlayerColor,
	FamilyZone,
	Family,
	StoneCount,
} from "../types/game";
import { CardRepo as C } from "../data/CardRepo";
import type { RoomSettingsFormData } from "../components/RoomSettingsModal";
import { endEarlyVoteMessages, useI18n } from "../i18n";

function playAudio(src: string) {
	new Audio(src).play().catch(() => {});
}

const PLAYER_COLORS: PlayerColor[] = ["purple", "green", "black", "gray"];
const VOTE_BUTTON =
	"flex-1 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

const COLOR_DOT: Record<PlayerColor, string> = {
	purple: "bg-purple-500",
	green: "bg-emerald-500",
	black: "bg-slate-400",
	gray: "bg-gray-400",
};

const FAMILIES: Family[] = ["fire", "water", "earth", "wind", "dragon"];

function reconnectSeconds(
	clock: number,
	disconnectedAt: number,
	reconnectGraceMs: number,
) {
	return Math.max(
		0,
		Math.ceil((disconnectedAt + reconnectGraceMs - clock) / 1000),
	);
}

// ── GameState factories / transformers ───────────────────────────────────────

/**
 * Empty state for the waiting lobby.
 * Players are listed in join order (host first), but no cards, no stones, no active turn.
 */
function buildWaitingState(roomDetail: RoomDetail | null): GameState {
	const players: Player[] = (roomDetail?.players ?? []).map((p, i) => ({
		id: p.userId,
		username: p.displayName,
		avatarId: p.avatarId,
		color: PLAYER_COLORS[i % PLAYER_COLORS.length],
		score: 0,
		stones: { red: 0, blue: 0, purple: 0 },
		summonedCards: [],
		discardedCards: [],
		hand: [],
		handCount: 0,
		activeEffectsUsed: [],
		stoneValueBonus: { red: 0, blue: 0, purple: 0 },
		stoneOverrides: [],
		costReductionAll: 0,
		costReductionByFamily: {},
		isFirstPlayer: i === 0,
		isCurrentTurn: false,
		isReady: p.isReady ?? false,
	}));

	return {
		round: null,
		phase: "",
		activePlayerId: null,
		firstPlayerIndex: 0,
		huntPickOrder: [],
		huntPicksDone: 0,
		players,
		boardZones: FAMILIES.map((fam) => ({ family: fam, cards: [] })),
		boardMarkers: {},
		drawPileCount: 0,
		discardPileCount: 0,
		pendingInteraction: null,
	};
}

/**
 * Converts the server's authoritative state into the UI GameState,
 * resolving card IDs into full Card objects via CardRepo.
 */
function transformServerState(ss: ServerGameState): GameState {
	// huntPickOrder may contain player indices (numbers) or userIds (strings).
	// Normalise to userId strings so the UI can compare against myUserId.
	const huntPickOrder: string[] = (ss.huntPickOrder ?? []).map((entry) =>
		typeof entry === "number"
			? (ss.players[entry]?.userId ?? String(entry))
			: entry,
	);

	const boardZones: FamilyZone[] = FAMILIES.map((fam) => ({
		family: fam,
		cards: (ss.boardZones[fam] ?? []).map((id) => C[id]).filter(Boolean),
	}));

	const boardMarkers: Record<number, string> = {};
	for (const [cardIdStr, uid] of Object.entries(ss.boardMarkers ?? {})) {
		boardMarkers[Number(cardIdStr)] = uid;
	}

	// During hunting, whose turn it is comes from huntPickOrder[huntPicksDone],
	// not activePlayerIndex (which tracks action/resolution phase turns only).
	const huntingActiveUserId =
		ss.phase === "hunting" && huntPickOrder.length > 0
			? (huntPickOrder[ss.huntPicksDone % huntPickOrder.length] ?? null)
			: null;

	const activePlayerId =
		huntingActiveUserId ?? ss.players[ss.activePlayerIndex]?.userId ?? null;

	const players: Player[] = ss.players.map((sp, idx) => ({
		id: sp.userId,
		username: sp.displayName,
		avatarId: sp.avatarId,
		color: sp.color as PlayerColor,
		score: sp.score,
		stones: sp.stones,
		summonedCards: (sp.area ?? []).map((id) => C[id]).filter(Boolean),
		discardedCards: (sp.discard ?? []).map((id) => C[id]).filter(Boolean),
		hand: (sp.hand ?? []).map((id) => C[id]).filter(Boolean),
		handCount: sp.handCount,
		blockedSummonCardIds: sp.blockedSummonCardIds ?? [],
		activeEffectsUsed: sp.activeEffectsUsed ?? [],
		stoneValueBonus: sp.stoneValueBonus ?? { red: 0, blue: 0, purple: 0 },
		stoneOverrides: sp.stoneOverrides ?? [],
		costReductionAll: sp.costReductionAll ?? 0,
		costReductionByFamily: sp.costReductionByFamily ?? {},
		isFirstPlayer: idx === ss.firstPlayerIndex,
		isCurrentTurn: sp.userId === activePlayerId,
		isReady: false,
	}));

	return {
		round: ss.round,
		phase: ss.phase,
		activePlayerId,
		firstPlayerIndex: ss.firstPlayerIndex,
		huntPickOrder,
		huntPicksDone: ss.huntPicksDone ?? 0,
		players,
		boardZones,
		boardMarkers,
		drawPileCount: ss.drawDeckCount,
		discardPileCount: ss.discardPileCount,
		pendingInteraction: ss.pendingInteraction,
	};
}

// ── Component ────────────────────────────────────────────────────────────────

function capturePositions(): Map<string, DOMRect> {
	const m = new Map<string, DOMRect>();
	document.querySelectorAll("[data-anim]").forEach((el) => {
		const key = (el as HTMLElement).dataset.anim!;
		m.set(key, el.getBoundingClientRect());
	});
	return m;
}

function computeAnimations(
	prev: GameState,
	next: GameState,
	positions: Map<string, DOMRect>,
): AnimSpec[] {
	const specs: AnimSpec[] = [];
	const ts = Date.now();
	const center = (key: string) => {
		const r = positions.get(key);
		return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
	};

	const prevBoardIds = new Set(
		prev.boardZones.flatMap((z) => z.cards.map((c) => c.id)),
	);
	const nextBoardIds = new Set(
		next.boardZones.flatMap((z) => z.cards.map((c) => c.id)),
	);
	for (const cardId of prevBoardIds) {
		if (nextBoardIds.has(cardId)) continue;
		const from = center(`board-card-${cardId}`);
		if (!from) continue;
		for (const np of next.players) {
			const pp = prev.players.find((p) => p.id === np.id);
			if (!pp) continue;
			const dRed = np.stones.red - pp.stones.red;
			const dBlue = np.stones.blue - pp.stones.blue;
			const dPurple = np.stones.purple - pp.stones.purple;
			if (dRed > 0 || dBlue > 0 || dPurple > 0) {
				const toDiscard = center("discard-pile");
				if (toDiscard)
					specs.push({
						id: `sell-card-${cardId}-${ts}`,
						fromX: from.x,
						fromY: from.y,
						toX: toDiscard.x,
						toY: toDiscard.y,
						content: "card-back",
					});
				const toStones = center(`stones-${np.id}`);
				if (toStones) {
					if (dRed > 0)
						specs.push({
							id: `sell-r-${ts}`,
							fromX: from.x,
							fromY: from.y,
							toX: toStones.x,
							toY: toStones.y,
							content: "stone-1",
						});
					if (dBlue > 0)
						specs.push({
							id: `sell-b-${ts}`,
							fromX: from.x,
							fromY: from.y,
							toX: toStones.x,
							toY: toStones.y,
							content: "stone-3",
						});
					if (dPurple > 0)
						specs.push({
							id: `sell-p-${ts}`,
							fromX: from.x,
							fromY: from.y,
							toX: toStones.x,
							toY: toStones.y,
							content: "stone-6",
						});
				}
				break;
			}
			if (np.handCount > pp.handCount) {
				const to = center(`hand-${np.id}`);
				if (to)
					specs.push({
						id: `tame-${cardId}-${ts}`,
						fromX: from.x,
						fromY: from.y,
						toX: to.x,
						toY: to.y,
						content: "card-back",
					});
				break;
			}
		}
	}

	if (next.drawPileCount < prev.drawPileCount) {
		const from = center("draw-pile");
		if (from) {
			for (const np of next.players) {
				const pp = prev.players.find((p) => p.id === np.id);
				if (!pp || np.handCount <= pp.handCount) continue;
				const to = center(`hand-${np.id}`);
				if (to)
					specs.push({
						id: `draw-${np.id}-${ts}`,
						fromX: from.x,
						fromY: from.y,
						toX: to.x,
						toY: to.y,
						content: "card-back",
					});
				break;
			}
		}
	}

	for (const np of next.players) {
		const pp = prev.players.find((p) => p.id === np.id);
		if (!pp) continue;
		const delta = np.score - pp.score;
		if (delta <= 0) continue;
		const to = center(`score-${np.id}`);
		if (!to) continue;
		const from = center(`stones-${np.id}`) ?? to;
		specs.push({
			id: `score-${np.id}-${ts}`,
			fromX: from.x,
			fromY: from.y,
			toX: to.x,
			toY: to.y,
			content: { score: `+${delta}` },
		});
	}

	return specs;
}

type GameRoomRouteProps = {
	roomNavigationGuardRef: RefObject<((destination: string) => void) | null>;
	accountPageOpen: boolean;
};

export default function GameRoomRoute({
	roomNavigationGuardRef,
	accountPageOpen,
}: GameRoomRouteProps) {
	const { roomId } = useParams();
	return roomId ? (
		<GameRoom
			key={roomId}
			roomId={roomId}
			roomNavigationGuardRef={roomNavigationGuardRef}
			accountPageOpen={accountPageOpen}
		/>
	) : null;
}

function GameRoom({
	roomId,
	roomNavigationGuardRef,
	accountPageOpen,
}: GameRoomRouteProps & { roomId: string }) {
	const location = useLocation();
	const navigate = useNavigate();
	const { socket, member: user, connection } = useValePlay();
	const { t, cardName, lang } = useI18n();

	const [roomInfo, setRoomInfo] = useState<RoomDetail | null>(() => {
		const detail = (location.state as { roomDetail?: RoomDetail } | null)
			?.roomDetail;
		return detail?.id === roomId ? detail : null;
	});
	const [gameStatus, setGameStatus] = useState<GameStatus>(
		() => (roomInfo?.status as GameStatus | undefined) ?? "waiting",
	);
	const [gameState, setGameState] = useState<GameState>(() =>
		buildWaitingState(roomInfo),
	);
	const [roomSync, setRoomSync] = useState<{
		socketId: string;
		includesGameState: boolean;
	} | null>(null);
	const roomReady =
		connection === "connected" &&
		roomSync !== null &&
		roomSync.socketId === socket.id &&
		(roomInfo?.status === "waiting" || roomSync.includesGameState);

	const [anims, setAnims] = useState<AnimSpec[]>([]);
	if (accountPageOpen && anims.length > 0) setAnims([]);
	const [viewedPlayerId, setViewedPlayerId] = useState<string>();
	const viewedPlayerRef = useRef<string | undefined>(undefined);
	const [gameResult, setGameResult] =
		useState<ServerGameState["finalStandings"]>();
	const [exitAfterResult, setExitAfterResult] = useState<string | null>(null);
	const leavePending = useRef(false);
	const [leaveDestination, setLeaveDestination] = useState<string | null>(null);
	const [kicked, setKicked] = useState(false);
	const [roomVote, setRoomVote] = useState<
		(NonNullable<RoomVoteState["vote"]> & { deadline: number }) | null
	>(null);
	const [endEarlyPrompt, setEndEarlyPrompt] = useState(false);
	const [dismissedVoteId, setDismissedVoteId] = useState<string>();
	const [votePending, setVotePending] = useState(false);
	const hasRoom = roomInfo !== null && !kicked;
	const syncIdle = useEffectEvent(() => {
		if (socket.connected)
			socket.emit(RoomEvents.SET_IDLE, { roomId, isIdle: accountPageOpen });
	});
	useEffect(() => {
		if (!hasRoom) return;
		roomNavigationGuardRef.current = setLeaveDestination;
		return () => {
			roomNavigationGuardRef.current = null;
		};
	}, [hasRoom, roomNavigationGuardRef]);
	const [openPanel, setOpenPanel] = useState<"chat" | "history" | null>(null);
	const [profileMemberId, setProfileMemberId] = useState<string>();
	const [selfReconnectStart, setSelfReconnectStart] = useState<number | null>(
		null,
	);
	const [playerDisconnectTimes, setPlayerDisconnectTimes] = useState<
		Record<string, number>
	>({});
	const [clock, setClock] = useState(Date.now);

	// Refs keep socket callbacks in sync with latest state without re-registering listeners
	const roomInfoRef = useRef(roomInfo);
	const gameStatusRef = useRef(gameStatus);
	const gameStateRef = useRef(gameState);
	useEffect(() => {
		roomInfoRef.current = roomInfo;
	}, [roomInfo]);
	useEffect(() => {
		gameStatusRef.current = gameStatus;
	}, [gameStatus]);
	useEffect(() => {
		gameStateRef.current = gameState;
	}, [gameState]);

	// Tick every second while any reconnect timer is active
	useEffect(() => {
		const hasActive =
			selfReconnectStart !== null ||
			Object.keys(playerDisconnectTimes).length > 0;
		if (!hasActive) return;
		const id = setInterval(() => setClock(Date.now()), 1000);
		return () => clearInterval(id);
	}, [selfReconnectStart, playerDisconnectTimes]);

	const handleGameEnded = useEffectEvent((payload: GameEndedPayload) => {
		if (payload.roomId && payload.roomId !== roomId) return;
		const { reason, finalStandings } = payload;
		if (finalStandings) {
			if (reason === "session_expired") setExitAfterResult(VALE_LOBBY_PATH);
			playAudio(valeAudio.gameEnd);
			setGameResult(finalStandings);
		} else if (reason === "session_expired") {
			if (exitAfterResult) return;
			toast.error(t("roomUnavailable"));
			// Another tab may own the room now; do not reclaim it automatically.
			navigate(VALE_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
			return;
		}
		setAnims([]);
		setGameStatus("waiting");
		setGameState(buildWaitingState(roomInfoRef.current));
	});

	useEffect(() => {
		const interactionLabel: Record<string, string> = {
			target: t("interactionTarget"),
			card: t("interactionCard"),
			cards: t("interactionCards"),
			choice: t("interactionChoice"),
			discardThenSummon: t("interactionDiscardThenSummon"),
			stoneOverflow: t("interactionStoneOverflow"),
		};
		const applyRoom = (detail: RoomDetail) => {
			roomInfoRef.current = detail;
			setRoomInfo(detail);
			setPlayerDisconnectTimes((prev) =>
				Object.fromEntries(
					Object.entries(prev).filter(([id]) =>
						detail.players.some(
							(player) => player.userId === id && !player.isConnected,
						),
					),
				),
			);
			if (detail.status === "waiting") {
				setRoomSync((current) =>
					current?.includesGameState ? { ...current, includesGameState: false } : current,
				);
				setEndEarlyPrompt(false);
				setGameStatus("waiting");
				setGameState(buildWaitingState(detail));
			}
		};

		const onJoined = (payload: RoomJoinedPayload) => {
			if (payload.roomDetail.id !== roomId) return;
			if (payload.roomDetail.status === "waiting" && socket.id) {
				setRoomSync({ socketId: socket.id, includesGameState: false });
				setSelfReconnectStart(null);
			}
			const prevPlayers = roomInfoRef.current?.players ?? [];
			const joined = payload.roomDetail.players.find(
				(p) => !prevPlayers.some((pp) => pp.userId === p.userId),
			);
			applyRoom(payload.roomDetail);
			if (joined && joined.userId !== user.userId) {
				toast.success(t("roomPlayerJoined", { name: joined.displayName }), {
					position: "top-right",
				});
			}
		};

		const onLeft = (payload: RoomLeftPayload) => {
			if (payload.roomId !== roomId || !payload.roomDetail) return;
			const prevPlayers = roomInfoRef.current?.players ?? [];
			const left = prevPlayers.find(
				(p) =>
					!payload.roomDetail!.players.some((pp) => pp.userId === p.userId),
			);
			applyRoom(payload.roomDetail);
			if (left && !payload.kicked)
				toast.warning(t("roomPlayerLeft", { name: left.displayName }), {
					position: "top-right",
				});
		};

		const onUpdated = (payload: RoomUpdatedPayload) => {
			if (payload.roomDetail.id !== roomId) return;
			const prev = roomInfoRef.current;
			const prevPlayers = prev?.players ?? [];
			const gameStarting = payload.roomDetail.status !== "waiting";
			for (const newP of payload.roomDetail.players) {
				const prevP = prevPlayers.find((p) => p.userId === newP.userId);
				if (
					prevP &&
					prevP.isReady !== newP.isReady &&
					gameStatusRef.current === "waiting" &&
					!gameStarting
				) {
					if (newP.isReady)
						toast.success(t("roomPlayerReady", { name: newP.displayName }), {
							position: "top-right",
						});
					else
						toast.warning(t("roomPlayerNotReady", { name: newP.displayName }), {
							position: "top-right",
						});
				}
			}
			if (
				prev &&
				(prev.name !== payload.roomDetail.name ||
					prev.pace !== payload.roomDetail.pace ||
					prev.maxPlayers !== payload.roomDetail.maxPlayers ||
					prev.isPrivate !== payload.roomDetail.isPrivate)
			) {
				toast.success(t("roomSettingsUpdated"), {
					position: "top-right",
				});
			}
			applyRoom(payload.roomDetail);
		};

		const onPlayerReconnecting = ({
			userId: dcUserId,
			username: dcUsername,
		}: RoomPlayerReconnectingPayload) => {
			setRoomInfo((prev) => {
				if (!prev) return prev;
				return {
					...prev,
					players: prev.players.map((p) =>
						p.userId === dcUserId
							? { ...p, isConnected: false, isIdle: false }
							: p,
					),
				};
			});
			const now = Date.now();
			setClock(now);
			setPlayerDisconnectTimes((prev) => ({ ...prev, [dcUserId]: now }));
			toast.warning(t("roomPlayerDisconnected", { name: dcUsername }), {
				position: "top-right",
			});
		};

		socket.on(RoomEvents.JOINED, onJoined);
		socket.on(RoomEvents.LEFT, onLeft);
		socket.on(RoomEvents.UPDATED, onUpdated);
		socket.on(RoomEvents.PLAYER_RECONNECTING, onPlayerReconnecting);

		const onReplaced = (payload: { roomId: string }) => {
			if (payload.roomId !== roomId) return;
			toast.warning(t("roomConnectionReplaced"), {
				position: "top-right",
			});
			navigate(VALE_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
		};
		socket.on(RoomEvents.REPLACED, onReplaced);
		const onSpectatingDisabled = (payload: { roomId: string }) => {
			if (payload.roomId !== roomId) return;
			toast.info(t("spectatingDisabled"), {
				position: "top-right",
			});
			navigate(VALE_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
		};
		const onRoomError = ({ message }: { message: string }) => {
			toast.error(message);
		};
		const onRoomVote = (payload: RoomVoteState) => {
			if (payload.roomId !== roomId) return;
			const { vote } = payload;
			setRoomVote(
				vote
					? { ...vote, deadline: performance.now() + vote.remainingMs }
					: null,
			);
			if (vote) setEndEarlyPrompt(false);
		};
		const onEndEarlyVoteStarted = (payload: { roomId: string }) => {
			if (payload.roomId === roomId)
				toast.info(t("endEarlyVoteStarted"), { position: "top-right" });
		};
		const onVoteChat = (payload: ChatEntryPayload) => {
			if (payload.roomId !== roomId) return;
			const { entry } = payload;
			if (entry.kind === "end-early-vote") {
				toast.info(t(endEarlyVoteMessages[entry.outcome]), {
					position: "top-right",
				});
			} else if (entry.kind === "kicked") {
				toast.warning(t("chatKicked", { name: entry.username }), {
					position: "top-right",
				});
			}
		};
		const onKicked = (payload: { roomId: string }) => {
			if (payload.roomId === roomId) setKicked(true);
		};
		socket.on(RoomEvents.VOTE_STATE, onRoomVote);
		socket.on(RoomEvents.END_EARLY_VOTE_STARTED, onEndEarlyVoteStarted);
		socket.on(ChatEvents.ENTRY, onVoteChat);
		socket.on(RoomEvents.KICKED, onKicked);
		socket.on(RoomEvents.SPECTATING_DISABLED, onSpectatingDisabled);
		socket.on(RoomEvents.ERROR, onRoomError);

		// ── Game events ───────────────────────────────────────────────────

		const onGameState = (ss: ServerGameState) => {
			const socketId = socket.id;
			if (ss.roomId !== roomId || !socketId) return;
			setRoomSync((current) =>
				current?.socketId === socketId && current.includesGameState
					? current
					: { socketId, includesGameState: true },
			);
			setSelfReconnectStart(null);
			if (ss.phase === "finished") {
				if (gameStatusRef.current === "in-progress")
					playAudio(valeAudio.gameEnd);
				setGameResult(ss.finalStandings);
				return;
			}

			const newState = transformServerState(ss);
			const prevState = gameStateRef.current;
			const viewpointChanged = viewedPlayerRef.current !== ss.viewedPlayerId;
			viewedPlayerRef.current = ss.viewedPlayerId;
			setViewedPlayerId(ss.viewedPlayerId);
			if (viewpointChanged) setAnims([]);
			const newAnims = viewpointChanged
				? []
				: computeAnimations(prevState, newState, capturePositions());
			if (gameStatusRef.current === "in-progress") {
				const anyScoreUp = newState.players.some((np) => {
					const pp = prevState.players.find((p) => p.id === np.id);
					return pp && np.score > pp.score;
				});
				if (anyScoreUp) playAudio(valeAudio.ding);
			}
			setGameResult(undefined);
			setGameStatus("in-progress");
			setGameState(newState);
			if (newAnims.length > 0) setAnims((prev) => [...prev, ...newAnims]);
		};

		const onGameError = ({ message }: { code: string; message: string }) => {
			playAudio(valeAudio.error);
			toast.error(message);
		};

		const onGameEnded = (payload: GameEndedPayload) => handleGameEnded(payload);

		const onGameAction = (payload: GameActionPayload) => {
			const { action, username, cardId, stonesGained, interactionType } =
				payload;
			if (action === "start") playAudio(valeAudio.select);
			else if (action === "hunt-pick") playAudio(valeAudio.marker);
			else if (action === "sell") {
				playAudio(valeAudio.card);
				playAudio(valeAudio.coin);
			} else if (action === "end-turn") {
				playAudio(valeAudio.select);
			} else if (
				action === "tame" ||
				action === "summon" ||
				action === "remove"
			) {
				playAudio(valeAudio.card);
			}
			const displayCardName =
				cardId != null ? cardName(C[cardId]) || `#${cardId}` : "";

			const stoneNodes = (stones: typeof stonesGained) => {
				if (!stones) return null;
				const parts: React.ReactNode[] = [];
				if (stones.red)
					parts.push(
						<span key="r" className="inline-flex items-center gap-0.5">
							{stones.red}
							<span className="vale-sprite description-stone-1 inline-block" />
						</span>,
					);
				if (stones.blue)
					parts.push(
						<span key="b" className="inline-flex items-center gap-0.5">
							{stones.blue}
							<span className="vale-sprite description-stone-3 inline-block" />
						</span>,
					);
				if (stones.purple)
					parts.push(
						<span key="p" className="inline-flex items-center gap-0.5">
							{stones.purple}
							<span className="vale-sprite description-stone-6 inline-block" />
						</span>,
					);
				return parts.length ? (
					<span className="inline-flex items-center gap-1">{parts}</span>
				) : null;
			};

			let msg: React.ReactNode;
			switch (action) {
				case "start":
					msg = t("gameStarted");
					break;
				case "hunt-pick":
					msg = (
						<span>
							{username} {t("hunted")} <b>{displayCardName}</b>
						</span>
					);
					break;
				case "sell": {
					const s = stoneNodes(stonesGained);
					msg = s ? (
						<span>
							{username} {t("sold")} <b>{displayCardName}</b> {t("for")} {s}
						</span>
					) : (
						<span>
							{username} {t("sold")} <b>{displayCardName}</b>
						</span>
					);
					break;
				}
				case "tame":
					msg = (
						<span>
							{username} {t("tamed")} <b>{displayCardName}</b>
						</span>
					);
					break;
				case "summon":
					msg = (
						<span>
							{username} {t("summonedLog")} <b>{displayCardName}</b>
						</span>
					);
					break;
				case "remove":
					msg = (
						<span>
							{username} {t("removed")} <b>{displayCardName}</b>
						</span>
					);
					break;
				case "activate":
					msg = (
						<span>
							{username} {t("activated")} <b>{displayCardName}</b>
						</span>
					);
					break;
				// case "respond":
				// 	msg = interactionType ? (
				// 		<span>
				// 			{username} resolved:{" "}
				// 			{interactionLabel[interactionType] ?? interactionType}
				// 		</span>
				// 	) : (
				// 		<span>{username} responded</span>
				// 	);
				// 	break;
				case "end-turn":
					msg = (
						<span>
							{username} {t("endedTurn")}
						</span>
					);
					break;
				case "interaction":
					msg = interactionType ? (
						<span>
							{username} {t("must")}{" "}
							{interactionLabel[interactionType] ?? interactionType}
							{displayCardName ? (
								<>
									{" "}
									{t("for")} <b>{displayCardName}</b>
								</>
							) : (
								""
							)}
						</span>
					) : (
						<span>
							{username} {t("isResponding")}
						</span>
					);
					break;
			}

			if (msg)
				toast(msg, {
					position: "bottom-right",
				});
		};

		const onGameInteraction = (payload: InteractionPayload) => {
			const player = gameStateRef.current.players.find(
				(p) => p.id === payload.forUserId,
			);
			const username = player?.username ?? t("aPlayer");
			const label = interactionLabel[payload.type] ?? payload.type;
			toast(
				<span>
					{username} {t("must")} {label}.
				</span>,
				{
					position: "bottom-right",
				},
			);
		};

		socket.on(GameEvents.STATE, onGameState);
		socket.on(GameEvents.ERROR, onGameError);
		socket.on(GameEvents.ENDED, onGameEnded);
		socket.on(GameEvents.ACTION, onGameAction);
		socket.on(GameEvents.INTERACTION, onGameInteraction);

		// If the socket was already connected before this effect ran (e.g. page
		// refresh: UserContext connects the socket before [user] triggers this
		// effect), request a fresh snapshot so we don't miss the server's initial
		// game:state emission.
		const onConnectRequestState = () => {
			socket.emit(GameEvents.REQUEST_STATE, { roomId });
			syncIdle();
		};
		socket.on("connect", onConnectRequestState);
		if (socket.connected) {
			socket.emit(GameEvents.REQUEST_STATE, { roomId });
		}

		const onOwnDisconnect = (reason: string) => {
			setRoomSync(null);
			setRoomVote(null);
			setEndEarlyPrompt(false);
			if (reason === "io server disconnect" || reason === "io client disconnect") return;
			const now = Date.now();
			setClock(now);
			setSelfReconnectStart(now);
		};
		socket.on("disconnect", onOwnDisconnect);

		return () => {
			socket.off(RoomEvents.JOINED, onJoined);
			socket.off(RoomEvents.LEFT, onLeft);
			socket.off(RoomEvents.UPDATED, onUpdated);
			socket.off(RoomEvents.PLAYER_RECONNECTING, onPlayerReconnecting);
			socket.off(RoomEvents.REPLACED, onReplaced);
			socket.off(RoomEvents.SPECTATING_DISABLED, onSpectatingDisabled);
			socket.off(RoomEvents.ERROR, onRoomError);
			socket.off(RoomEvents.VOTE_STATE, onRoomVote);
			socket.off(RoomEvents.END_EARLY_VOTE_STARTED, onEndEarlyVoteStarted);
			socket.off(ChatEvents.ENTRY, onVoteChat);
			socket.off(RoomEvents.KICKED, onKicked);
			socket.off(GameEvents.STATE, onGameState);
			socket.off(GameEvents.ERROR, onGameError);
			socket.off(GameEvents.ENDED, onGameEnded);
			socket.off(GameEvents.ACTION, onGameAction);
			socket.off(GameEvents.INTERACTION, onGameInteraction);
			socket.off("connect", onConnectRequestState);
			socket.off("disconnect", onOwnDisconnect);
		};
	}, [user, roomId, socket, t, cardName, navigate]);

	useEffect(() => {
		if (hasRoom) syncIdle();
	}, [accountPageOpen, hasRoom]);

	// Auto-end resolution turn when player has no activatable active effects
	useEffect(() => {
		if (
			!user ||
			!roomReady ||
			gameState.phase !== "resolution" ||
			gameState.pendingInteraction ||
			gameStatus === "finished"
		)
			return;
		const me = gameState.players.find((p) => p.id === user.userId);
		if (!me || gameState.activePlayerId !== user.userId) return;
		const hasActivatable = me.summonedCards.some((card) => {
			const hasActive = card.effects.some((e) => e.type === "active");
			if (!hasActive || me.activeEffectsUsed.includes(card.id)) return false;
			// Genie Exalted (50): activatable as long as any other active card exists in area
			if (card.id === 50) {
				return me.summonedCards.some(
					(c) => c.id !== 50 && c.effects.some((e) => e.type === "active"),
				);
			}
			return true;
		});
		if (hasActivatable) return;
		const socketId = socket.id;
		const timer = setTimeout(() => {
			if (socket.connected && socket.id === socketId) socket.emit(GameEvents.END_TURN);
		}, 1000);
		return () => clearTimeout(timer);
	}, [
		user,
		socket,
		roomReady,
		gameStatus,
		gameState.phase,
		gameState.pendingInteraction,
		gameState.activePlayerId,
		gameState.players,
	]);

	if (!user) return null;
	if (kicked) {
		const returnToLobby = () =>
			navigate(VALE_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
		return (
			<RoomVoteDialog
				title={t("kickedTitle")}
				description={t("kickedDescription")}
				onDismiss={returnToLobby}
			>
				<button
					type="button"
					autoFocus
					onClick={returnToLobby}
					className="primary-button mt-4 w-full"
				>
					{t("kickedContinue")}
				</button>
			</RoomVoteDialog>
		);
	}

	if (!roomInfo) {
		return accountPageOpen || connection !== "connected" ? null : (
			<div className="vale-play-board vale-game-surface flex min-h-48 items-center justify-center">
				<p className="text-muted text-sm animate-pulse">
					{t("roomConnecting")}
				</p>
			</div>
		);
	}

	// ── Derived values ───────────────────────────────────────────────────────

	const myPlayerId = user.userId;
	const reconnectGraceMs = roomInfo.reconnectGraceMs ?? 60_000;
	const remainingReconnectSeconds = selfReconnectStart === null
		? 0
		: reconnectSeconds(clock, selfReconnectStart, reconnectGraceMs);
	const spectators = roomInfo?.spectators ?? [];
	const profileMembers = [...roomInfo.players, ...spectators].filter(
		(member) => member.userId !== myPlayerId,
	);
	const profileMember = profileMembers.find(
		(member) => member.userId === profileMemberId,
	);
	const isSpectator = spectators.some((member) => member.userId === myPlayerId);
	const canVote = roomInfo.players.some(
		(player) => player.userId === myPlayerId,
	);
	const canKickVote =
		canVote &&
		roomInfo.players.length >= MIN_PLAYERS_FOR_KICK_VOTE &&
		roomInfo.players.some((player) => player.userId === profileMember?.userId);
	const voteDialogBlocked =
		accountPageOpen ||
		!roomReady ||
		Boolean(leaveDestination || profileMember || gameResult) ||
		gameState.pendingInteraction?.forUserId === myPlayerId;
	const voteTitle = t(roomVote?.kind === "kick" ? "kickVote" : "endEarly");
	const voteDescription =
		roomVote?.kind === "kick"
			? t(
					gameStatus === "in-progress"
						? "kickVoteInGameQuestion"
						: "kickVoteQuestion",
					{ name: roomVote.targetName ?? t("aPlayer") },
				)
			: t("endEarlyQuestion");
	const canChooseView = isSpectator && gameStatus === "in-progress";
	const displayedPlayerId = isSpectator
		? canChooseView
			? viewedPlayerId
			: undefined
		: myPlayerId;
	const myPlayer = gameState.players.find((p) => p.id === displayedPlayerId);
	const opponents = gameState.players.filter((p) => p.id !== displayedPlayerId);
	const isMyTurn = !isSpectator && gameState.activePlayerId === myPlayerId;
	const isHost = roomInfo?.hostUserId === myPlayerId;
	const roomHostName = isHost
		? user.displayName
		: (roomInfo?.hostUsername ?? "");

	/** userId of whose turn it is to pick during hunting (now derived from activePlayerId) */
	const activeHunterUserId =
		gameState.phase === "hunting" ? gameState.activePlayerId : null;

	// ── Handlers ─────────────────────────────────────────────────────────────

	const handleRoomLeave = () => {
		setLeaveDestination(VALE_LOBBY_PATH);
	};

	const sendVoteCommand = async (
		event: typeof RoomEvents.VOTE_START | typeof RoomEvents.VOTE_CAST,
		payload: RoomVoteRequest | { voteId: string; yes: boolean },
	) => {
		if (!roomReady || !socket.connected || votePending) return;
		const isEndEarly =
			("kind" in payload ? payload.kind : roomVote?.kind) === "end-early";
		setVotePending(true);
		try {
			const result: { ok: boolean; code?: string } = await socket
				.timeout(5000)
				.emitWithAck(event, { roomId, ...payload });
			if (!result.ok && isEndEarly)
				toast.error(
					t(result.code === "VOTE_ACTIVE" ? "voteActive" : "voteUnavailable"),
				);
		} catch {
			if (isEndEarly) toast.error(t("roomRequestTimeout"));
			if (socket.connected) socket.emit(GameEvents.REQUEST_STATE, { roomId });
		} finally {
			setVotePending(false);
		}
	};

	const confirmLeave = async () => {
		if (!roomReady || !socket.connected || !leaveDestination || leavePending.current) return;
		leavePending.current = true;
		try {
			const result: RoomCommandResult<RoomLeftPayload> = await socket
				.timeout(5000)
				.emitWithAck(RoomEvents.LEAVE, { roomId });
			if (result.ok) {
				if (result.finalStandings) {
					setExitAfterResult(leaveDestination);
					playAudio(valeAudio.gameEnd);
					setAnims([]);
					setGameStatus("waiting");
					setGameState(buildWaitingState(roomInfoRef.current));
					setGameResult(result.finalStandings);
				} else {
					navigate(leaveDestination, { replace: true });
				}
				return;
			}
			toast.error(result.message);
			socket.emit(GameEvents.REQUEST_STATE, { roomId });
		} catch {
			toast.error(t("roomRequestTimeout"));
			if (socket.connected) socket.emit(GameEvents.REQUEST_STATE, { roomId });
		} finally {
			leavePending.current = false;
			setLeaveDestination(null);
		}
	};

	const handleReady = () => {
		socket.emit(RoomEvents.READY);
	};

	const handleStartGame = () => {
		socket.emit(GameEvents.START);
	};

	const handleUpdateRoom = (
		data: RoomSettingsFormData,
		confirmRemoveSpectators = false,
	) => {
		if (!roomInfo) return;
		const payload: RoomUpdatePayload = {
			roomId: roomInfo.id,
			name: data.name,
			pace: data.pace,
			maxPlayers: data.maxPlayers,
			allowSpectators: data.allowSpectators,
			firstPlayerMode: data.firstPlayerMode,
			confirmRemoveSpectators,
			...(data.password !== undefined && {
				password: data.password || null,
				isPrivate: data.password !== "",
			}),
		};
		socket.emit(RoomEvents.UPDATE, payload);
	};

	// ── Game action handlers ──────────────────────────────────────────────

	const handleHuntPick = (cardId: number) => {
		socket.emit(GameEvents.HUNT_PICK, { cardId });
	};

	const handleSell = (cardId: number) => {
		socket.emit(GameEvents.SELL, { cardId });
	};

	const handleTame = (cardId: number) => {
		socket.emit(GameEvents.TAME, { cardId });
	};

	const handleSummon = (cardId: number, payment: StoneCount) => {
		socket.emit(GameEvents.SUMMON, { cardId, payment });
	};

	const handleRemove = (cardId: number, payment: StoneCount) => {
		socket.emit(GameEvents.REMOVE, { cardId, payment });
	};

	const handleActivate = (cardId: number) => {
		if (
			gameState.pendingInteraction?.type === "genieActivation" &&
			gameState.pendingInteraction?.forUserId === myPlayerId
		) {
			socket.emit(GameEvents.RESPOND, {
				value: cardId,
				interactionId: gameState.pendingInteraction.interactionId,
			});
		} else {
			socket.emit(GameEvents.ACTIVATE, { cardId });
		}
	};

	const handleEndTurn = () => {
		socket.emit(GameEvents.END_TURN);
	};

	const handleRespond = (
		value: string | number | number[] | string[] | Record<string, number>,
	) => {
		socket.emit(GameEvents.RESPOND, {
			value,
			interactionId: gameState.pendingInteraction?.interactionId,
		});
	};

	// ── Render ───────────────────────────────────────────────────────────────

	const board = accountPageOpen || !roomReady ? null : (
		<div className="relative flex min-w-0 flex-col">
			<GameHeader
				status={gameStatus}
				round={gameState.round}
				phase={gameState.phase}
				players={gameState.players}
				activePlayerId={gameState.activePlayerId}
				myPlayerId={myPlayerId}
				onLeave={handleRoomLeave}
				onEndEarly={
					canVote && gameStatus === "in-progress"
						? () => {
								if (roomVote)
									toast.info(t("voteActive"), { position: "top-right" });
								else setEndEarlyPrompt(true);
							}
						: undefined
				}
				onStartGame={handleStartGame}
				roomName={roomInfo?.name ?? ""}
				roomHost={roomHostName}
				isPrivate={roomInfo?.isPrivate ?? false}
				isHost={isHost}
				isSpectator={isSpectator}
				spectators={roomInfo.allowSpectators ? spectators : undefined}
				onOpenProfile={setProfileMemberId}
				canPlay={roomInfo.currentPlayers < roomInfo.maxPlayers}
				onSwitchRole={
					roomInfo.allowSpectators
						? () =>
								socket.emit(RoomEvents.SET_ROLE, {
									roomId,
									role: isSpectator ? "player" : "spectator",
								})
						: undefined
				}
				roomSettings={{
					name: roomInfo?.name ?? "",
					maxPlayers: roomInfo?.maxPlayers ?? 4,
					allowSpectators: roomInfo?.allowSpectators ?? false,
					pace: roomInfo?.pace ?? "chill",
					firstPlayerMode: roomInfo.firstPlayerMode ?? "rotating",
				}}
				currentPlayerCount={roomInfo?.currentPlayers ?? 0}
				onSaveSettings={handleUpdateRoom}
				onReady={handleReady}
				roomPlayers={roomInfo?.players ?? []}
			/>
			{roomVote && (
				<div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-paper px-3 py-2 text-sm">
					{roomVote.hasVoted ? (
						<span role="status">{t("voteWaiting")}</span>
					) : (
						<button
							type="button"
							aria-haspopup="dialog"
							onClick={() => setDismissedVoteId(undefined)}
							className="cursor-pointer font-semibold text-ink hover:underline"
						>
							{voteTitle}
						</button>
					)}
					<div className="w-40 max-w-full">
						<VoteCountdown deadline={roomVote.deadline} />
					</div>
				</div>
			)}

			<div className="mx-auto flex w-full min-w-0 max-w-[90rem] flex-col gap-3 p-3">
				{/* Opponents row */}
				{opponents.length > 0 && (
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{opponents.map((p) => {
							const roomPlayer = roomInfo.players.find(
								(rp) => rp.userId === p.id,
							);
							const isConnected = roomPlayer?.isConnected ?? true;
							const disconnectedAt = playerDisconnectTimes[p.id];
							const opponentIsHost = roomInfo.hostUserId === p.id;
							const opponentIsReady = roomPlayer?.isReady ?? false;
							return (
								<div
									key={p.id}
									className={`flex-1 min-w-0 relative ${canChooseView ? "cursor-pointer rounded-lg hover:ring-1 hover:ring-amber-400" : ""}`}
									onClick={
										canChooseView
											? () =>
													socket.emit(GameEvents.VIEW_PLAYER, {
														roomId,
														playerId: p.id,
													})
											: undefined
									}
								>
									{canChooseView && (
										<button
											type="button"
											className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:rounded focus:bg-paper focus:px-2 focus:py-1"
										>
											{t("viewPlayer", { name: p.username })}
										</button>
									)}
									{!isConnected && (
										<div className="absolute inset-0 bg-black/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
											<span className="rounded-full bg-paper px-3 py-1 text-ink text-xs font-medium animate-pulse">
												{t("reconnecting")}
												{disconnectedAt !== undefined &&
													` (${reconnectSeconds(clock, disconnectedAt, reconnectGraceMs)}s)`}
											</span>
										</div>
									)}
									<PlayerArea
										player={p}
										disableCardExpansion={canChooseView}
										isSelf={false}
										isActive={p.id === gameState.activePlayerId}
										gameStatus={gameStatus}
										isHost={opponentIsHost}
										isReady={opponentIsReady}
										isIdle={isConnected && roomPlayer?.isIdle}
										onOpenProfile={
											roomPlayer ? () => setProfileMemberId(p.id) : undefined
										}
										round={gameState.round}
										turnNumber={
											gameState.round !== null
												? ((gameState.players.findIndex((x) => x.id === p.id) -
														gameState.firstPlayerIndex +
														gameState.players.length) %
														gameState.players.length) +
													1
												: undefined
										}
									/>
								</div>
							);
						})}
					</div>
				)}

				{/* Game board */}
				<GameBoard
					zones={gameState.boardZones}
					drawPileCount={gameState.drawPileCount}
					discardPileCount={gameState.discardPileCount}
					myPlayerColor={myPlayer?.color}
					myUserId={myPlayerId}
					players={gameState.players}
					boardMarkers={gameState.boardMarkers}
					phase={gameState.phase}
					activeHunterUserId={activeHunterUserId}
					isMyTurn={isMyTurn}
					onHuntPick={handleHuntPick}
					onSell={handleSell}
					onTame={handleTame}
				/>

				{/* Score strip */}
				<div className="vale-board-area bg-surface/50 backdrop-blur-sm rounded-lg border border-line/50 px-3 py-2 flex items-center gap-3 flex-wrap">
					<span className={`text-muted text-[10px] flex-shrink-0 ${lang === "en" ? "uppercase tracking-widest" : ""}`}>
						{t("scores")}
					</span>
					<div className="flex items-center gap-4 flex-wrap flex-1">
						{gameState.players.map((p) => (
							<div key={p.id} className="flex items-center gap-1.5">
								<div className={`w-2 h-2 rounded-full ${COLOR_DOT[p.color]}`} />
								{p.id === myPlayerId ? (
									<span className="text-muted text-xs">{p.username}</span>
								) : (
									<button
										type="button"
										aria-haspopup="dialog"
										className="cursor-pointer rounded-sm text-xs text-muted hover:underline"
										onClick={() => setProfileMemberId(p.id)}
									>
										{p.username}
									</button>
								)}
								<span className="text-ink text-xs font-bold">{p.score}</span>
								{/* {p.isFirstPlayer && (
										<span className="text-warning text-[9px]">★</span>
									)} */}
								{p.score >= 60 && (
									<span className="text-warning text-[10px] font-bold">
										60+
									</span>
								)}
							</div>
						))}
					</div>
					<span className="text-muted text-[10px] flex-shrink-0">
						{t("scoreEndCondition")}
					</span>
				</div>

				{/* My player area */}
				{myPlayer && (
					<PlayerArea
						player={myPlayer}
						isSelf={true}
						isMyTurn={isMyTurn}
						phase={gameState.phase}
						round={gameState.round}
						gameStatus={gameStatus}
						turnNumber={
							gameState.round !== null
								? ((gameState.players.findIndex((x) => x.id === myPlayer.id) -
										gameState.firstPlayerIndex +
										gameState.players.length) %
										gameState.players.length) +
									1
								: undefined
						}
						isHost={isHost}
						isIdle={
							roomInfo.players.find((p) => p.userId === myPlayer.id)?.isIdle
						}
						onOpenProfile={
							isSpectator ? () => setProfileMemberId(myPlayer.id) : undefined
						}
						isReady={
							roomInfo.players.find((p) => p.userId === myPlayerId)?.isReady ??
							false
						}
						genieActivationOptions={
							gameState.pendingInteraction?.type === "genieActivation" &&
							gameState.pendingInteraction?.forUserId === myPlayerId
								? ((
										gameState.pendingInteraction.context as {
											options?: number[];
										}
									).options ?? [])
								: undefined
						}
						onSummon={isSpectator ? undefined : handleSummon}
						onRemove={isSpectator ? undefined : handleRemove}
						onActivate={isSpectator ? undefined : handleActivate}
						onEndTurn={isSpectator ? undefined : handleEndTurn}
					/>
				)}
			</div>
		</div>
	);

	return (
		<div
			className={
				accountPageOpen
					? "contents"
					: "vale-play-board vale-game-surface relative min-w-0 pb-16"
			}
		>
			{!accountPageOpen && !roomReady && connection !== "unavailable" && connection !== "sessionUnavailable" &&
				(connection === "connected" || selfReconnectStart !== null) && (
				<p className="mb-3 text-sm text-muted" role="status">
					{connection === "connected"
						? t("roomSyncing")
						: remainingReconnectSeconds > 0
							? t("roomHeld", { seconds: remainingReconnectSeconds })
							: t("roomHoldExpired")}
				</p>
			)}
			<GameRoomDock
				className="vale-game-surface"
				open={!!openPanel}
				onClose={() => setOpenPanel(null)}
			>
				<div hidden={accountPageOpen}>
					<GameEventHistory
						roomId={roomId}
						open={!accountPageOpen && openPanel === "history"}
						onToggle={() =>
							setOpenPanel((panel) => (panel === "history" ? null : "history"))
						}
					/>
				</div>
				<RoomChat
					socket={socket}
					language={lang}
					roomId={roomId}
					userId={myPlayerId}
					profileMemberIds={
						new Set(
							accountPageOpen
								? []
								: profileMembers.map((member) => member.userId),
						)
					}
					onOpenProfile={setProfileMemberId}
					open={openPanel === "chat"}
					onToggle={() =>
						setOpenPanel((panel) => (panel === "chat" ? null : "chat"))
					}
				/>
			</GameRoomDock>

			{board}
			{roomReady && !accountPageOpen && profileMember && (
				<PlayerProfileDialog
					language={lang}
					kickVoteLabel={t("kickVote")}
					key={profileMember.userId}
					member={profileMember}
					roomPath={location.pathname}
					onClose={() => setProfileMemberId(undefined)}
					onKickVote={
						canKickVote
							? () => {
									setProfileMemberId(undefined);
									void sendVoteCommand(RoomEvents.VOTE_START, {
										kind: "kick",
										targetUserId: profileMember.userId,
									});
								}
							: undefined
					}
				/>
			)}
			{endEarlyPrompt && !roomVote && gameStatus === "in-progress" && (
				<RoomVoteDialog
					title={t("endEarly")}
					description={t("endEarlyQuestion")}
					blocked={voteDialogBlocked}
					onDismiss={() => setEndEarlyPrompt(false)}
				>
					<div className="mt-4 flex gap-2">
						<button
							type="button"
							className={`${VOTE_BUTTON} bg-action-green text-white hover:bg-action-green-hover`}
							disabled={votePending}
							onClick={() =>
								void sendVoteCommand(RoomEvents.VOTE_START, {
									kind: "end-early",
								})
							}
						>
							{t("startVote")}
						</button>
						<button
							type="button"
							autoFocus
							className={`${VOTE_BUTTON} bg-raised hover:bg-interactive`}
							onClick={() => setEndEarlyPrompt(false)}
						>
							{t("cancel")}
						</button>
					</div>
				</RoomVoteDialog>
			)}
			{roomVote && !roomVote.hasVoted && dismissedVoteId !== roomVote.id && (
				<RoomVoteDialog
					title={voteTitle}
					blocked={voteDialogBlocked}
					description={voteDescription}
					onDismiss={() => setDismissedVoteId(roomVote.id)}
				>
					<div className="mt-4">
						<VoteCountdown deadline={roomVote.deadline} />
					</div>
					<div className="mt-3 flex gap-2">
						<button
							type="button"
							className={`${VOTE_BUTTON} bg-action-green text-white hover:bg-action-green-hover`}
							disabled={votePending}
							onClick={() =>
								void sendVoteCommand(RoomEvents.VOTE_CAST, {
									voteId: roomVote.id,
									yes: true,
								})
							}
						>
							{t("voteYes")}
						</button>
						<button
							type="button"
							autoFocus
							className={`${VOTE_BUTTON} bg-raised hover:bg-interactive`}
							disabled={votePending}
							onClick={() =>
								void sendVoteCommand(RoomEvents.VOTE_CAST, {
									voteId: roomVote.id,
									yes: false,
								})
							}
						>
							{t("voteNo")}
						</button>
					</div>
				</RoomVoteDialog>
			)}
			{roomReady && !accountPageOpen && (
				<AnimationLayer
					anims={anims}
					onAnimDone={(id) =>
						setAnims((prev) => prev.filter((a) => a.id !== id))
					}
				/>
			)}

			{/* Leave confirmation modal */}
			{roomReady && leaveDestination && (
				<LeaveRoomDialog
					message={t(gameStatus === "in-progress" && !isSpectator ? "leaveForfeitConfirm" : "leaveConfirm")}
					leaveLabel={t("leave")}
					cancelLabel={t("cancel")}
					isPending={() => leavePending.current}
					onClose={() => setLeaveDestination(null)}
					onConfirm={confirmLeave}
				/>
			)}

			{/* Game over modal */}
			{roomReady && gameResult && (!accountPageOpen || exitAfterResult) && (
				<GameOverModal
					players={gameResult}
					onClose={() => {
						setGameResult(undefined);
						if (exitAfterResult)
							navigate(exitAfterResult, {
								replace: true,
								state: { skipAutoResume: true },
							});
						setExitAfterResult(null);
					}}
				/>
			)}

			{/* Interaction modal (card effect requires player input) */}
			{roomReady && !accountPageOpen && gameState.pendingInteraction && (
				<InteractionModal
					key={
						gameState.pendingInteraction.interactionId ??
						`${gameState.pendingInteraction.cardId}-${gameState.pendingInteraction.type}`
					}
					interaction={gameState.pendingInteraction}
					myUserId={myPlayerId}
					players={gameState.players}
					onRespond={handleRespond}
					onCancel={() =>
						socket.emit(GameEvents.CANCEL, {
							interactionId: gameState.pendingInteraction?.interactionId,
						})
					}
				/>
			)}
		</div>
	);
}
