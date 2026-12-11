import {
	ArrowLeft,
	Clock3,
	LogOut,
	Settings2,
	Volume2,
	VolumeX,
} from "lucide-react";
import {
	SplendorGameEvents,
	type SplendorAction,
	type SplendorActionRequest,
	type SplendorGameEnded,
	type SplendorGameStanding,
	type SplendorGameState,
} from "../../../../shared/splendor-game.mjs";
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_START_EVENT } from "../../../../shared/splendor-room.mjs";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { MIN_PLAYERS_FOR_KICK_VOTE, type RoomVoteRequest, type RoomVoteState } from "../../../../shared/room-votes.mjs";
import { LeaveRoomDialog } from "../../components/LeaveRoomDialog";
import { PlayerProfileDialog } from "../../components/PlayerProfileDialog";
import { RoomChat } from "../../components/RoomChat";
import { RoomSpectators } from "../../components/RoomSpectators";
import { RoomInfo } from "../../components/RoomInfo";
import { RoomActionsMenu } from "../../components/RoomActionsMenu";
import { RoomWaitingControls } from "../../components/RoomWaitingControls";
import { RoomVoteDialog, VoteButtons, VoteCountdown } from "../../components/RoomVoteDialog";
import {
	GameRoomDock,
	GameRoomDockButton,
} from "../../components/GameRoomDock";
import { GameRoomHeader } from "../../components/GameRoomHeader";
import { SplendorRoomSettingsDialog } from "./SplendorRoomSettingsDialog";
import { endEarlyVoteMessages, translateRoom } from "../../i18n/roomText";
import { translations } from "../../i18n/translations";
import { SplendorBoard } from "./components/SplendorBoard";
import { SplendorCardActions, type CardActionTarget } from "./components/SplendorCardActions";
import { SplendorFlights } from "./components/SplendorFlights";
import { IdleIndicator } from "../../components/IdleIndicator";
import { SplendorResultsDialog, SplendorRoomHistory, type SplendorRoomReview } from "./components/SplendorMatchReview";
import { SplendorTurnResolution } from "./components/SplendorTurnResolution";
import type { GemSelection } from "./components/SplendorGemSupply";
import {
	SplendorPlayerArea,
	SplendorPlayers,
} from "./components/SplendorRoomPanels";
import { ChatEvents, RoomEvents, type ChatEntryPayload } from "../../realtime/roomEvents";
import type { RoomChatActivity } from "../../realtime/useRoomSession";
import {
	splendorLobbyText,
	splendorReviewText,
	splendorRoomError,
	splendorRoomText,
	splendorText,
} from "./i18n";
import { SplendorGameResources } from "./SplendorGameResources";
import { useSplendorFeedback } from "./useSplendorFeedback";
import {
	SPLENDOR_LOBBY_PATH,
	useSplendorPlay,
	type RoomResult,
	type SplendorRoomDetail,
} from "./playContext";

export default function SplendorRoom({
	accountPageOpen,
	chatActivity,
}: {
	accountPageOpen: boolean;
	chatActivity: RoomChatActivity;
}) {
	const { socket, user, language, connection } = useSplendorPlay();
	const { roomId } = useParams();
	const { state, pathname } = useLocation();
	const navigate = useNavigate();
	const labels = splendorLobbyText[language];
	const [room, setRoom] = useState<SplendorRoomDetail | null>(() =>
		state?.roomDetail?.id === roomId ? state.roomDetail : null,
	);
	const [resumeAttempt, setResumeAttempt] = useState(0);
	const [roomSync, setRoomSync] = useState<{ roomId: string | undefined; socketId: string; ok: boolean }>();
	const [gameSync, setGameSync] = useState<{
		roomId: string; socketId: string; state: SplendorGameState | null;
	}>();
	const [matchReview, setMatchReview] = useState<SplendorRoomReview>();
	const [dismissedResult, setDismissedResult] = useState<string>();
	const [leaving, setLeaving] = useState(false);
	const [starting, setStarting] = useState(false);
	const [editing, setEditing] = useState(false);
	const [endEarlyPrompt, setEndEarlyPrompt] = useState(false);
	const [roomVote, setVote] = useState<NonNullable<RoomVoteState["vote"]> & { roomId: string; deadline: number }>();
	const [dismissedVoteId, setDismissedVoteId] = useState<string>();
	const [votePending, setVotePending] = useState(false);
	const voteSubmitting = useRef(false);
	const [panel, setPanel] = useState<"chat" | "history" | null>(null);
	const [profileMemberId, setProfileMemberId] = useState<string>();
	const [cardChoice, setCardChoice] = useState<{
		roomId: string; matchId: string; revision: number; socketId: string; target: CardActionTarget;
	}>();
	const dockPanelId = useId();
	const hasRoom = room?.id === roomId;
	const currentSync = roomSync?.roomId === roomId && roomSync?.socketId === socket.id ? roomSync : undefined;
	const roomReady = connection === "connected" && currentSync?.ok === true;
	const currentGameSync = gameSync?.roomId === roomId && gameSync?.socketId === socket.id ? gameSync : undefined;
	const waiting = room?.status === "waiting";
	const game = hasRoom && roomReady && !waiting ? currentGameSync?.state ?? null : null;
	const syncFailed = connection === "connected" &&
		(currentSync?.ok === false || (roomReady && !waiting && currentGameSync?.state === null));
	const roomLabels = splendorRoomText[language];
	const review = matchReview?.roomId === roomId ? matchReview : undefined;
	const ending = review?.ending;
	const vote = roomVote?.roomId === roomId ? roomVote : undefined;
	const { board, capture, flights, soundEnabled, toggleSound } = useSplendorFeedback(
		game, socket.id, roomReady && !accountPageOpen, ending ? review?.matchId : undefined,
	);

	const [leaveDestination, setLeaveDestination] = useState<string | null>(null);

	useEffect(() => {
		let mounted = true;
		let gameVersion = 0;
		let playerNames: Record<string, string> = {};
		const returnToLobby = (code: string) => {
			toast.error(splendorRoomError(language, code), { position: "top-right" });
			void navigate(SPLENDOR_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
		};
		const update = ({ roomDetail }: { roomDetail: SplendorRoomDetail }) => {
			if (roomDetail.id !== roomId) return;
			playerNames = Object.fromEntries(roomDetail.players.map(({ userId, displayName }) => [userId, displayName]));
			setRoom(roomDetail);
			if (roomDetail.status === "waiting") {
				gameVersion++;
				setGameSync(undefined);
				setEndEarlyPrompt(false);
			}
		};
		const memberLeft = (event: {
			roomId: string;
			roomDetail?: SplendorRoomDetail;
		}) => {
			if (event.roomId !== roomId) return;
			if (event.roomDetail) update({ roomDetail: event.roomDetail });
			else returnToLobby("NOT_IN_ROOM");
		};
		const roomError = ({ code }: { code: string }) =>
			toast.error(splendorRoomError(language, code), { position: "top-right" });
		const reconnecting = ({ userId }: { userId: string }) =>
			setRoom(
				(current) =>
					current && {
						...current,
						players: current.players.map((player) =>
							player.userId === userId
								? { ...player, isConnected: false }
								: player,
						),
					},
			);
		const replaced = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("REPLACED");
		};
		const kicked = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("KICKED");
		};
		const spectatingDisabled = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("SPECTATING_DISABLED");
		};
		const receiveVote = (event: RoomVoteState) => {
			if (event.roomId !== roomId) return;
			const { vote } = event;
			setVote(vote ? { ...vote, roomId: event.roomId, deadline: performance.now() + vote.remainingMs } : undefined);
			if (vote) setEndEarlyPrompt(false);
		};
		const voteStarted = (event: { roomId: string }) => {
			if (event.roomId === roomId) {
				toast.info(translateRoom(language, "endEarlyVoteStarted"), { position: "top-right" });
			}
		};
		const voteChat = ({ roomId: entryRoomId, entry }: ChatEntryPayload) => {
			if (entryRoomId !== roomId) return;
			if (entry.kind === "end-early-vote") {
				toast.info(translateRoom(language, endEarlyVoteMessages[entry.outcome]), { position: "top-right" });
			} else if (entry.kind === "kicked") {
				toast.warning(translateRoom(language, "chatKicked", { name: entry.username }), { position: "top-right" });
			}
		};
		const disconnectVotes = () => {
			setVote(undefined);
			setEndEarlyPrompt(false);
		};
		const receiveGame = (incoming: SplendorGameState, live = true) => {
			const socketId = socket.id;
			if (!socketId || incoming.roomId !== roomId) return;
			if (live) capture(incoming, socketId);
			gameVersion++;
			const knownNames = playerNames;
			setMatchReview((current) => {
				const previous = current?.matchId === incoming.matchId ? current : undefined;
				if (previous && (previous.ending || previous.revision > incoming.revision)) return previous;
				return {
					roomId: incoming.roomId,
					matchId: incoming.matchId,
					revision: incoming.revision,
					firstPlayerId: incoming.firstPlayerId,
					playerNames: { ...previous?.playerNames, ...knownNames },
					history: incoming.history,
					ending: incoming.finalStandings ? { reason: "finished", standings: incoming.finalStandings } : undefined,
				};
			});
			setGameSync((current) => {
				const prior = current?.state;
				if (current?.socketId === socketId && prior?.matchId === incoming.matchId && prior.revision >= incoming.revision) {
					return current;
				}
				return { roomId: incoming.roomId, socketId, state: incoming };
			});
		};
		const gameEnded = (event: SplendorGameEnded) => {
			if (event.roomId !== roomId) return;
			gameVersion++;
			setGameSync((current) => current?.state?.matchId === event.matchId ? undefined : current);
			if (event.reason === "session_expired" && !event.finalStandings) {
				returnToLobby("NOT_IN_ROOM");
				return;
			}
			const fallbackReview = { roomId: event.roomId, matchId: event.matchId, revision: 0, playerNames, history: [] };
			setMatchReview((current) => ({
				...(current?.matchId === event.matchId ? current : fallbackReview),
				ending: {
					reason: event.reason,
					standings: event.finalStandings,
					exitTo: event.reason === "session_expired" ? SPLENDOR_LOBBY_PATH : undefined,
				},
			}));
		};
		const requestGame = async (socketId: string) => {
			if (!roomId) return;
			// Broadcasts take precedence over a request that was already in flight.
			const requestedAt = gameVersion;
			const stillCurrent = () => mounted && socket.id === socketId && gameVersion === requestedAt;
			try {
				const result: RoomResult<{ state: SplendorGameState | null }> = await socket
					.timeout(5_000)
					.emitWithAck(SplendorGameEvents.REQUEST_STATE, { roomId });
				if (!stillCurrent()) return;
				if (result.ok && result.state) {
				receiveGame(result.state, false);
					return;
				}
			} catch {
				if (!stillCurrent()) return;
			}
			setGameSync((current) =>
				current?.roomId === roomId && current.socketId === socketId && current.state
					? current
					: { roomId, socketId, state: null },
			);
		};
		const resume = async () => {
			const socketId = socket.id;
			if (!socketId) return;
			try {
				const result: RoomResult<{ roomDetail: SplendorRoomDetail }> =
					await socket
						.timeout(5_000)
						.emitWithAck(RoomEvents.RESUME, { roomId });
				if (!mounted || socket.id !== socketId) return;
				if (result.ok) {
					update(result);
					setRoomSync({ roomId, socketId, ok: true });
					if (result.roomDetail.status === "in-progress") void requestGame(socketId);
				} else {
					returnToLobby(result.code);
				}
			} catch {
				if (mounted && socket.id === socketId)
					setRoomSync({ roomId, socketId, ok: false });
			}
		};

		socket.on(RoomEvents.JOINED, update);
		socket.on(RoomEvents.UPDATED, update);
		socket.on(RoomEvents.LEFT, memberLeft);
		socket.on(RoomEvents.ERROR, roomError);
		socket.on(RoomEvents.REPLACED, replaced);
		socket.on(RoomEvents.KICKED, kicked);
		socket.on(RoomEvents.SPECTATING_DISABLED, spectatingDisabled);
		socket.on(RoomEvents.PLAYER_RECONNECTING, reconnecting);
		socket.on(RoomEvents.VOTE_STATE, receiveVote);
		socket.on(RoomEvents.END_EARLY_VOTE_STARTED, voteStarted);
		socket.on(ChatEvents.ENTRY, voteChat);
		socket.on(SplendorGameEvents.STATE, receiveGame);
		socket.on(SplendorGameEvents.ENDED, gameEnded);
		socket.on("connect", resume);
		socket.on("disconnect", disconnectVotes);
		if (socket.connected) void resume();
		return () => {
			mounted = false;
			socket.off(RoomEvents.JOINED, update);
			socket.off(RoomEvents.UPDATED, update);
			socket.off(RoomEvents.LEFT, memberLeft);
			socket.off(RoomEvents.ERROR, roomError);
			socket.off(RoomEvents.REPLACED, replaced);
			socket.off(RoomEvents.KICKED, kicked);
			socket.off(RoomEvents.SPECTATING_DISABLED, spectatingDisabled);
			socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting);
			socket.off(RoomEvents.VOTE_STATE, receiveVote);
			socket.off(RoomEvents.END_EARLY_VOTE_STARTED, voteStarted);
			socket.off(ChatEvents.ENTRY, voteChat);
			socket.off(SplendorGameEvents.STATE, receiveGame);
			socket.off(SplendorGameEvents.ENDED, gameEnded);
			socket.off("connect", resume);
			socket.off("disconnect", disconnectVotes);
		};
	}, [capture, language, navigate, resumeAttempt, roomId, socket]);

	async function start() {
		if (!socket.connected || !roomReady || starting) return;
		setStarting(true);
		try {
			const result: RoomResult<{ roomDetail: SplendorRoomDetail }> =
				await socket
					.timeout(5_000)
					.emitWithAck(SPLENDOR_START_EVENT, { roomId });
			if (result.ok) setRoom(result.roomDetail);
			else
				toast.error(splendorRoomError(language, result.code), {
					position: "top-right",
				});
		} catch {
			toast.error(labels.roomRequestTimeout, { position: "top-right" });
		} finally {
			setStarting(false);
		}
	}

	async function leave(destination: string) {
		if (!socket.connected || !roomReady || leaving) return;
		setLeaving(true);
		try {
			const result: RoomResult<{ finalStandings?: SplendorGameStanding[] }> = await socket
				.timeout(5_000)
				.emitWithAck(RoomEvents.LEAVE, { roomId });
			if (result.ok && result.finalStandings && review && review.matchId === game?.matchId) {
				setLeaveDestination(null);
				setMatchReview({ ...review, ending: { reason: "player_left", standings: result.finalStandings, exitTo: destination } });
				return;
			}
			if (result.ok || result.code === "NOT_IN_ROOM") {
				void navigate(destination, { replace: true });
			} else {
				toast.error(splendorRoomError(language, result.code), {
					position: "top-right",
				});
			}
		} catch {
			toast.error(labels.roomRequestTimeout, { position: "top-right" });
		} finally {
			setLeaving(false);
		}
	}

	const syncError = syncFailed && (
		<div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-3">
			<p role="status" className="m-0">{labels.roomRequestTimeout}</p>
			<button type="button" className="secondary-button" onClick={() => {
				setRoomSync(undefined);
				setGameSync(undefined);
				setResumeAttempt((attempt) => attempt + 1);
			}}>{translations[language].retry}</button>
		</div>
	);

	if (!hasRoom || !room)
		return (
			<>
				<Link className="game-back-link" to={SPLENDOR_LOBBY_PATH}>
					<ArrowLeft size={18} aria-hidden="true" /> {labels.backToLobby}
				</Link>
				{syncError || (connection === "connected" && <p role="status">{labels.roomConnecting}</p>)}
			</>
		);

	const player = room.players.find((member) => member.userId === user.id);
	const members = [...room.players, ...room.spectators];
	const profileMember = members.find((member) => member.userId === profileMemberId);
	const spectator = room.spectators.some((member) => member.userId === user.id);
	const connected = roomReady && (waiting || game !== null) && !leaving && !ending?.exitTo;
	const role = player ? "spectator" : "player";
	const canEndEarly = !!player && !waiting && game?.phase !== "finished";
	const canKickVote = connected && !!player && !vote && !votePending &&
		room.players.length >= MIN_PLAYERS_FOR_KICK_VOTE &&
		profileMember?.userId !== user.id && room.players.some(({ userId }) => userId === profileMember?.userId);
	const canOpenEndEarly = canEndEarly && !vote && !votePending;
	const voteBlocked = !connected || accountPageOpen;
	const activeBallot = vote && !vote.hasVoted && dismissedVoteId !== vote.id ? vote : undefined;

	const turnOptions = connected && !accountPageOpen ? game?.you?.turnOptions : null;
	const canChooseAction = turnOptions?.type === "action" && !turnOptions.canPass;
	const turnResolution = turnOptions?.type === "action"
		? (turnOptions.canPass ? { type: "pass" as const } : null)
		: turnOptions;
	const openChoice = canChooseAction && cardChoice?.roomId === game?.roomId && cardChoice?.matchId === game?.matchId &&
		cardChoice?.revision === game?.revision && cardChoice?.socketId === socket.id
		? cardChoice : undefined;

	async function submitAction(action: SplendorAction): Promise<RoomResult> {
		if (!turnOptions || !socket.connected || !game) return { ok: false, code: "STALE_STATE" };
		const request: SplendorActionRequest = {
			roomId: game.roomId,
			matchId: game.matchId,
			revision: game.revision,
			action,
		};
		const result: RoomResult<{ matchId: string; revision: number }> =
			await socket.timeout(5_000).emitWithAck(SplendorGameEvents.ACTION, request);
		if (!result.ok && (result.code === "STALE_STATE" || result.code === "NO_ACTIVE_GAME")) {
			setResumeAttempt((attempt) => attempt + 1);
		}
		return result;
	}

	async function submitVote(payload: RoomVoteRequest | { voteId: string; yes: boolean }) {
		if (!connected || !socket.connected || !player || voteSubmitting.current) return;
		voteSubmitting.current = true;
		setVotePending(true);
		try {
			const result: RoomResult = await socket.timeout(5_000).emitWithAck(
				"kind" in payload ? RoomEvents.VOTE_START : RoomEvents.VOTE_CAST,
				{ roomId, ...payload },
			);
			if (!result.ok) {
				toast.error(translateRoom(language, result.code === "VOTE_ACTIVE" ? "voteActive" : "voteUnavailable"), { position: "top-right" });
			}
		} catch {
			toast.error(labels.roomRequestTimeout, { position: "top-right" });
			if (socket.connected) {
				setVote(undefined);
				setResumeAttempt((attempt) => attempt + 1);
			}
		} finally {
			voteSubmitting.current = false;
			setVotePending(false);
		}
	}

	async function takeGems(tokens: GemSelection) {
		return (await submitAction({ type: "take-tokens", tokens })).ok;
	}

	function openCard(target: CardActionTarget) {
		if (!game || !socket.id || !canChooseAction) return;
		setCardChoice({ roomId: game.roomId, matchId: game.matchId, revision: game.revision, socketId: socket.id, target });
	}

	const isHost = room.hostUserId === user.id;
	const activePlayer = room.players.find((member) => member.userId === game?.activePlayerId);
	const maxScore = room.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE;
	const roomInfo = {
		name: room.name,
		host: members.find((member) => member.userId === room.hostUserId)?.displayName ?? room.hostUsername,
		isPrivate: !room.isPublic,
		settings: {
			allowSpectators: !!room.allowSpectators,
			firstPlayerLabel: labels.firstPlayerModes[room.firstPlayerMode ?? "rotating"],
			maxScore: { label: labels.maxScore, value: maxScore },
		},
		t: (key: Parameters<typeof translateRoom>[1]) => translateRoom(language, key),
	};
	const t = roomInfo.t;
	const readyToStart =
		room.players.length >= 2 &&
		room.players.every((member) => member.isConnected && (member.userId === room.hostUserId || member.isReady));
	const startHint =
		room.players.length < 2
			? roomLabels.needPlayers
			: roomLabels.waitingForReady;
	const actionClass =
		"inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 whitespace-nowrap border-0 bg-transparent p-0 text-sm text-muted hover:text-ink sm:min-w-0";

	return (
		<>
			{syncError}
			{!accountPageOpen && <GameRoomHeader
				identity={
					<>
						<RoomInfo {...roomInfo} />
						<RoomSpectators
							spectators={room.allowSpectators ? room.spectators : undefined}
							label={labels.spectators}
							closeLabel={labels.close}
							myPlayerId={user.id}
							onOpenProfile={setProfileMemberId}
							idleIndicator={<IdleIndicator label={translateRoom(language, "memberIdle")} />}
						/>
					</>
				}
				resources={<SplendorGameResources />}
				progress={
					<>
						<RoomWaitingControls
							status={waiting ? "waiting" : "in-progress"}
							isHost={isHost}
							isSpectator={spectator}
							canPlay={room.currentPlayers < room.maxPlayers}
							canStartGame={readyToStart && !starting}
							startDisabledHint={readyToStart ? undefined : startHint}
							ready={player?.isReady}
							disabled={!connected}
							onSwitchRole={room.allowSpectators ? () => socket.emit(RoomEvents.SET_ROLE, { roomId, role }) : undefined}
							onStartGame={() => void start()}
							onReady={player ? () => socket.emit(RoomEvents.READY) : undefined}
							t={roomInfo.t}
						/>
						{game && (
							<p
								role="status"
								className="m-0 min-w-0 wrap-anywhere text-sm text-muted"
							>
								{game.finalRound === game.round ? roomLabels.finalRound : roomLabels.round(game.round)}
								{" · "}
								{roomLabels.targetPrestige(game.maxScore ?? maxScore)}
								{activePlayer && (
									<>
										{" · "}
										<strong className={activePlayer.userId === user.id ? "text-positive" : "text-ink"}>
											{activePlayer.userId === user.id
												? splendorText[language].yourTurn
												: roomLabels.turn(activePlayer.displayName)}
										</strong>
									</>
								)}
							</p>
						)}
						{!waiting && !game && !syncFailed && connection === "connected" && (
							<p role="status" className="m-0 text-sm text-muted">{roomLabels.gameSyncing}</p>
						)}
						{vote?.hasVoted && <span role="status" className="text-sm text-muted">{t("voteWaiting")}</span>}
						<button
							type="button"
							className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-raised hover:text-ink aria-pressed:text-ink"
							aria-label={roomLabels.gameSound}
							aria-pressed={soundEnabled}
							title={roomLabels.gameSound}
							onClick={toggleSound}
						>
							{soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
						</button>
					</>
				}
				mobileActions={
					<RoomActionsMenu
						info={roomInfo}
						t={roomInfo.t}
						disabled={!connected}
						onSettings={isHost && waiting ? () => setEditing(true) : undefined}
						onEndEarly={canOpenEndEarly ? () => setEndEarlyPrompt(true) : undefined}
						onLeave={() => setLeaveDestination(SPLENDOR_LOBBY_PATH)}
					/>
				}
				actions={
					<>
						{isHost && waiting && (
							<button
								type="button"
								className={actionClass}
								disabled={!connected}
								aria-label={labels.roomSettings}
								onClick={() => setEditing(true)}
							>
								<Settings2 size={16} aria-hidden="true" />
								<span className="hidden sm:inline">{labels.settings}</span>
							</button>
						)}
						{canEndEarly && (
							<button type="button" className={actionClass} aria-haspopup="dialog"
								disabled={!connected || !canOpenEndEarly} onClick={() => setEndEarlyPrompt(true)}>
								{t("endEarly")}
							</button>
						)}
						<button
							type="button"
							className={actionClass}
							disabled={!connected}
							aria-label={labels.leaveRoom}
							onClick={() => setLeaveDestination(SPLENDOR_LOBBY_PATH)}
						>
							<LogOut size={16} aria-hidden="true" />
							<span className="hidden sm:inline">{labels.leave}</span>
						</button>
					</>
				}
			/>}
			<article ref={board} className="splendor-room">
				{game && turnResolution && (
					<SplendorTurnResolution
						key={`${game.matchId}:${game.revision}:${socket.id}`}
						game={game}
						choice={turnResolution}
						language={language}
						suspended={!!(leaveDestination || profileMember)}
						onSubmit={submitAction}
					/>
				)}
				<div className="splendor-room-table">
					<SplendorPlayers
						players={room.players}
						hostId={room.hostUserId}
						game={game}
						waiting={waiting}
						onOpenProfile={setProfileMemberId}
					/>
					<SplendorBoard
						game={game}
						language={language}
						onTakeGems={canChooseAction ? takeGems : undefined}
						onOpenCard={canChooseAction ? openCard : undefined}
					/>
				</div>
				<footer className="splendor-room-footer">
					{player && <SplendorPlayerArea player={player} game={game} onOpenCard={canChooseAction ? openCard : undefined} />}
				</footer>
			</article>
			{flights && <SplendorFlights key={game?.revision} flights={flights} />}
			{game && openChoice && (
				<SplendorCardActions
					target={openChoice.target}
					game={game}
					language={language}
					onSubmit={submitAction}
					onClose={() => setCardChoice(undefined)}
				/>
			)}
			<GameRoomDock open={panel !== null} onClose={() => setPanel(null)}>
				<GameRoomDockButton
					label={roomLabels.history}
					icon={Clock3}
					open={panel === "history"}
					controls={dockPanelId}
					onClick={() =>
						setPanel((current) => (current === "history" ? null : "history"))
					}
				/>
				{roomId && roomReady && (
					<RoomChat
						key={roomId}
						socket={socket}
						language={language}
						roomId={roomId}
						userId={user.id}
						open={!accountPageOpen && panel === "chat"}
						chatActivity={chatActivity}
						onToggle={() => setPanel((current) => current === "chat" ? null : "chat")}
						profileMemberIds={new Set(members.filter((member) => member.userId !== user.id).map((member) => member.userId))}
						onOpenProfile={setProfileMemberId}
					/>
				)}
				{panel === "history" && (
					<SplendorRoomHistory
						id={dockPanelId}
						review={review}
						playerNames={Object.fromEntries(room.players.map(({ userId, displayName }) => [userId, displayName]))}
						language={language}
						onClose={() => setPanel(null)}
						onViewResults={() => setDismissedResult(undefined)}
					/>
				)}
			</GameRoomDock>
			{!accountPageOpen && editing && waiting && (
				<SplendorRoomSettingsDialog
					currentSettings={{
						name: room.name,
						maxPlayers: room.maxPlayers,
						maxScore,
						firstPlayerMode: room.firstPlayerMode ?? "rotating",
						allowSpectators: room.allowSpectators ?? false,
					}}
					isPrivate={!room.isPublic}
					minPlayers={room.currentPlayers}
					spectators={room.spectators}
					isSpectator={spectator}
					disableSubmit={!connected}
					onClose={() => setEditing(false)}
					onSave={({ password, ...settings }, confirmRemoveSpectators) => {
						const changedPassword =
							password === undefined
								? undefined
								: password.trim()
									? password
									: null;
						socket.emit(RoomEvents.UPDATE, {
							...settings,
							roomId,
							confirmRemoveSpectators,
							password: changedPassword,
							isPublic:
								changedPassword === undefined
									? room.isPublic
									: changedPassword === null,
						});
						setEditing(false);
					}}
				/>
			)}
			{!accountPageOpen && profileMember && (
				<PlayerProfileDialog
					key={profileMember.userId}
					member={profileMember}
					language={language}
					kickVoteLabel={t("kickVote")}
					roomPath={pathname}
					onClose={() => setProfileMemberId(undefined)}
					onKickVote={canKickVote ? () => {
						setProfileMemberId(undefined);
						void submitVote({ kind: "kick", targetUserId: profileMember.userId });
					} : undefined}
				/>
			)}
			{!accountPageOpen && leaveDestination && (
				<LeaveRoomDialog
					message={!waiting && player ? roomLabels.leaveInProgress : translateRoom(language, "leaveConfirm")}
					leaveLabel={translateRoom(language, "leave")}
					cancelLabel={translateRoom(language, "cancel")}
					disabled={!connected}
					isPending={() => leaving}
					onClose={() => setLeaveDestination(null)}
					onConfirm={() => void leave(leaveDestination)}
				/>
			)}
			{ending?.standings && review?.matchId !== dismissedResult && (!accountPageOpen || ending.exitTo) && (
				<SplendorResultsDialog
					ending={ending}
					language={language}
					onClose={() => {
						setDismissedResult(review?.matchId);
						if (ending.exitTo) void navigate(ending.exitTo, { replace: true, state: { skipAutoResume: true } });
					}}
				/>
			)}
			{endEarlyPrompt && canEndEarly && !vote && (
				<RoomVoteDialog title={t("endEarly")} description={t("endEarlyQuestion")} blocked={voteBlocked}
					onDismiss={() => { if (!votePending) setEndEarlyPrompt(false); }}>
					<div className="mt-4 grid grid-cols-2 gap-2">
						<button type="button" className="primary-button" disabled={votePending} onClick={() => void submitVote({ kind: "end-early" })}>
							{t("startVote")}
						</button>
						<button type="button" autoFocus className="secondary-button" disabled={votePending} onClick={() => setEndEarlyPrompt(false)}>
							{t("cancel")}
						</button>
					</div>
				</RoomVoteDialog>
			)}
			{activeBallot && (
				<RoomVoteDialog key={activeBallot.id} blocked={voteBlocked}
					title={t(activeBallot.kind === "kick" ? "kickVote" : "endEarly")}
					description={activeBallot.kind === "kick"
						? translateRoom(language, waiting ? "kickVoteQuestion" : "kickVoteInGameQuestion", {
							name: activeBallot.targetName ?? splendorReviewText[language].unknownPlayer,
						})
						: t("endEarlyQuestion")}
					onDismiss={() => { if (!votePending) setDismissedVoteId(activeBallot.id); }}>
					<div className="mt-4"><VoteCountdown deadline={activeBallot.deadline} label={t("voteTimeRemaining")} /></div>
					<VoteButtons yesLabel={t("voteYes")} noLabel={t("voteNo")} disabled={votePending}
						onVote={(yes) => void submitVote({ voteId: activeBallot.id, yes })} />
				</RoomVoteDialog>
			)}
		</>
	);
}
