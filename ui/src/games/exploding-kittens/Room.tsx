import { Bot, Clock3, Volume2, VolumeX } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
	EXPLODING_KITTENS_FIRST_PLAYER_MODES,
	EXPLODING_KITTENS_PACES,
	EXPLODING_KITTENS_PLAYER_COUNTS,
} from "../../../../shared/exploding-kittens-room.mjs";
import { DEFAULT_ROOM_SEAT_ORDER } from "../../../../shared/room-seats.mjs";
import { GameRoomDock, GameRoomDockButton, GameRoomDockCloseButton, GameRoomDockPinButton } from "../../components/GameRoomDock";
import { LeaveRoomDialog } from "../../components/LeaveRoomDialog";
import { PlayerProfileDialog } from "../../components/PlayerProfileDialog";
import { RoomChat } from "../../components/RoomChat";
import { RoomSettingsDialog } from "../../components/RoomSettingsDialog";
import { RoomSeatReadiness } from "../../components/RoomSeatReadiness";
import { StandardRoomHeader } from "../../components/StandardRoomHeader";
import { useGameRoomDock } from "../../components/useGameRoomDock";
import { useRoomEndEarly } from "../../components/useRoomEndEarly";
import { roomLobbyText, roomSeatText } from "../../i18n/roomLobbyText";
import { translateRoom } from "../../i18n/roomText";
import { translations } from "../../i18n/translations";
import { RoomEvents } from "../../realtime/roomEvents";
import { roomToast } from "../../realtime/roomToast";
import type { RoomChatActivity } from "../../realtime/useRoomSession";
import { PlayerSeat } from "./GamePieces";
import explodingKittensCover from "../../assets/exploding-kittens/original2.webp";
import {
	cardText,
	kittensFirstPlayerOptions,
	kittensRoomError,
	kittensRoomText,
	matchProgress,
	matchText,
} from "./i18n";
import {
	EXPLODING_KITTENS_LOBBY_PATH,
	EXPLODING_KITTENS_ROOM_PATH,
} from "./paths";
import { useKittensPlay, type KittensRoomDetail } from "./playContext";
import { ExplodingKittensResources } from "./Resources";
import { KittensHistory, KittensMatch, KittensResult } from "./Match";
import { useMatchSocket } from "./useMatchSocket";
import "./gameArea.css";

const exitOptions = { replace: true, state: { skipAutoResume: true } };
type RoomReply =
	| { ok: true; roomDetail?: KittensRoomDetail }
	| { ok: false; code: string };
type RoomUpdate = { roomDetail?: KittensRoomDetail };
type RoomAction =
	| typeof RoomEvents.UPDATE
	| typeof RoomEvents.LEAVE
	| typeof RoomEvents.SET_ROLE
	| typeof RoomEvents.READY;

export default function ExplodingKittensRoom({
	accountPageOpen,
	chatActivity,
}: {
	accountPageOpen: boolean;
	chatActivity: RoomChatActivity;
}) {
	const { roomId } = useParams();
	const { socket, connection, language, user } = useKittensPlay();
	const navigate = useNavigate();
	const labels = roomLobbyText[language];
	const text = kittensRoomText[language];
	const play = matchText[language];
	const messages = translations[language];
	const [snapshot, setSnapshot] = useState<{
		room: KittensRoomDetail;
		socketId: string;
	}>();
	const [retry, setRetry] = useState(0);
	const [syncFailed, setSyncFailed] = useState(false);
	const [dialog, setDialog] = useState<"settings" | "leave">();
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const pending = useRef(false);
	const [profileId, setProfileId] = useState<string>();
	const [sound, setSound] = useState(true);
	const historyId = useId();
	const { panel, closePanel, togglePanel, pin } = useGameRoomDock();
	const room = snapshot?.room.id === roomId ? snapshot?.room : undefined;
	const match = useMatchSocket(socket, roomId, connection, language);
	const game = match.game;
	const living = game?.seats.filter(seat => !seat.placement) ?? [];
	const practice = game?.seats.some(seat => seat.isBot) ?? false;
	const endEarly = useRoomEndEarly({
		socket, language, roomId, ready: match.ready, blocked: accountPageOpen || !!dialog || !!profileId,
		eligible: room?.status === "in-progress" && living.length > 1 &&
			(living.some(seat => seat.userId === user.id) || (practice && room.players.some(seat => seat.userId === user.id))),
		question: translateRoom(language, "endEarlyQuestion"), passedMessage: play.ended,
	});
	const ready =
		!!room &&
		connection === "connected" &&
		snapshot?.socketId === socket.id &&
		!syncFailed;

	useEffect(() => {
		if (!roomId) return;
		let mounted = true;

		function receive({ roomDetail }: RoomUpdate) {
			if (!roomDetail || roomDetail.id !== roomId || !socket.id) return;
			setSnapshot({ room: roomDetail, socketId: socket.id });
			setSyncFailed(false);
		}

		function removed({ roomId: removedId }: { roomId: string }) {
			if (removedId === roomId)
				void navigate(EXPLODING_KITTENS_LOBBY_PATH, exitOptions);
		}

		function left(payload: { roomId: string } & RoomUpdate) {
			if (payload.roomDetail) receive(payload);
			else removed(payload);
		}

		async function resume() {
			const socketId = socket.id;
			try {
				const reply: RoomReply = await socket
					.timeout(5_000)
					.emitWithAck(RoomEvents.RESUME, { roomId });
				if (!mounted || socket.id !== socketId) return;
				if (reply.ok) receive(reply);
				else if (
					reply.code === "NOT_IN_ROOM" ||
					reply.code === "ROOM_NOT_FOUND"
				)
					void navigate(EXPLODING_KITTENS_LOBBY_PATH, exitOptions);
				else setSyncFailed(true);
			} catch {
				if (mounted && socket.connected && socket.id === socketId)
					setSyncFailed(true);
			}
		}

		const roomEvents = [
			RoomEvents.JOINED,
			RoomEvents.UPDATED,
			RoomEvents.PLAYER_RECONNECTING,
		];
		const removalEvents = [
			RoomEvents.REPLACED,
			RoomEvents.KICKED,
			RoomEvents.SPECTATING_DISABLED,
		];
		roomEvents.forEach((event) => socket.on(event, receive));
		removalEvents.forEach((event) => socket.on(event, removed));
		socket.on(RoomEvents.LEFT, left);
		socket.on("connect", resume);
		if (socket.connected) void resume();

		return () => {
			mounted = false;
			roomEvents.forEach((event) => socket.off(event, receive));
			removalEvents.forEach((event) => socket.off(event, removed));
			socket.off(RoomEvents.LEFT, left);
			socket.off("connect", resume);
		};
	}, [navigate, retry, roomId, socket]);

	async function submit(command: RoomAction, settings?: object) {
		if (!ready || pending.current || accountPageOpen) return;
		const socketId = socket.id;
		pending.current = true;
		setBusy(true);
		setError("");
		function report(message: string) {
			if (command === RoomEvents.UPDATE || command === RoomEvents.LEAVE)
				setError(message);
			else roomToast(message, "error");
		}
		try {
			const reply: RoomReply = await socket
				.timeout(5_000)
				.emitWithAck(command, { ...settings, roomId });
			if (socket.id !== socketId) return;
			if (
				command === RoomEvents.LEAVE &&
				(reply.ok || reply.code === "NOT_IN_ROOM")
			) {
				void navigate(EXPLODING_KITTENS_LOBBY_PATH, exitOptions);
			} else if (!reply.ok) {
				report(kittensRoomError(language, reply.code));
			} else if (command === RoomEvents.UPDATE) {
				setDialog(undefined);
			}
		} catch {
			report(labels.roomRequestTimeout);
		} finally {
			pending.current = false;
			setBusy(false);
		}
	}

	function openDialog(next: "settings" | "leave") {
		setError("");
		setDialog(next);
	}

	if (!room)
		return (
			<div className="mx-auto mt-6 grid w-[calc(100%-2rem)] max-w-md gap-3 rounded-xl border border-line bg-paper p-4">
				<p role="status">
					{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}
				</p>
				{syncFailed && (
					<button
						type="button"
						className="secondary-button w-fit"
						onClick={() => setRetry((value) => value + 1)}
					>
						{messages.retry}
					</button>
				)}
				<Link
					className="game-back-link w-fit"
					to={EXPLODING_KITTENS_LOBBY_PATH}
					state={exitOptions.state}
				>
					{labels.backToLobby}
				</Link>
			</div>
		);

	const player = room.players.find((member) => member.userId === user.id);
	const isSpectator = room.spectators.some(
		(member) => member.userId === user.id,
	);
	const isHost = room.hostUserId === user.id;
	const waiting = room.status === "waiting";
	const canStartGame = room.startIssue === null && !game;
	const firstPlayer =
		room.firstPlayerMode ?? EXPLODING_KITTENS_FIRST_PLAYER_MODES[0];
	const seatOrder = room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER;
	const members = [...room.players, ...room.spectators];
	const profile = members.find((member) => member.userId === profileId);
	const disabled = !ready || busy || match.busy || accountPageOpen || (room.status === "in-progress" && !game);
	const startIssues: Record<string, string> = play.startIssues;

	return (
		<>
			<StandardRoomHeader
				status={room.status}
				roomName={room.name}
				roomHost={room.hostUsername}
				invite={{
					lobbyPath: EXPLODING_KITTENS_LOBBY_PATH,
					roomId: room.id,
					token: room.inviteToken,
				}}
				isPrivate={room.isPrivate}
				isHost={isHost}
				isSpectator={isSpectator}
				spectators={room.spectators}
				myPlayerId={user.id}
				language={language}
				currentPlayers={room.status === "in-progress" && game ? game.seats.length : room.currentPlayers}
				maxPlayers={room.maxPlayers}
				settings={{
					allowSpectators: !!room.allowSpectators,
					firstPlayerLabel: text.firstPlayer[firstPlayer].label,
					seatOrder,
					pace: room.pace,
				}}
				canPlay={room.currentPlayers < room.maxPlayers}
				canStartGame={canStartGame}
				startDisabledHint={room.startIssue ? startIssues[room.startIssue] : undefined}
				onStartGame={waiting && !game ? () => { if (!disabled) match.start(false); } : undefined}
				amIReady={player?.isReady}
				disabled={disabled}
				resources={(actions) => (
					<ExplodingKittensResources
						language={language}
						roomActions={actions}
					/>
				)}
				seatShuffle={{ socket, roomId: room.id }}
				gameProgress={
					<div className="flex items-center gap-3">
						<span className="text-sm font-medium" role="status">
							{game ? matchProgress(language, game) : labels.roomConnecting}
							{practice && ` · ${play.practice}`}
						</span>
						<button type="button" aria-label={play.sound} aria-pressed={sound}
							className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-raised"
							onClick={() => setSound(!sound)}>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
					</div>
				}
				additionalProgress={waiting && !game && isHost && room.testBotsEnabled && room.currentPlayers < room.maxPlayers
					? <button type="button" className="secondary-button inline-flex items-center gap-2"
						disabled={disabled || room.botStartIssue !== null}
						title={room.botStartIssue ? startIssues[room.botStartIssue] : undefined}
						onClick={() => match.start(true)}><Bot size={17} aria-hidden="true" />{play.bots}</button> : undefined}
				onOpenProfile={setProfileId}
				onLeave={() => openDialog("leave")}
				onSettings={() => openDialog("settings")}
				onEndEarly={endEarly.onEndEarly}
				onSwitchRole={
					room.allowSpectators
						? () =>
								void submit(RoomEvents.SET_ROLE, {
									role: isSpectator ? "player" : "spectator",
								})
						: undefined
				}
				onReady={
					waiting && player
						? () => void submit(RoomEvents.READY, { isReady: !player.isReady })
						: undefined
				}
				t={(key) => translateRoom(language, key)}
			/>

			<div className="room-ui ek-surface mx-auto w-full max-w-7xl px-3 pb-24 pt-4 sm:px-5">
				{syncFailed && (
					<div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper p-3">
						<p role="status">{labels.roomRequestTimeout}</p>
						<button
							type="button"
							className="secondary-button"
							onClick={() => setRetry((value) => value + 1)}
						>
							{messages.retry}
						</button>
					</div>
				)}
				{game ? <KittensMatch key={game.matchId} game={game} language={language} userId={user.id}
					spectator={isSpectator} disabled={disabled} stream={match.ready && !accountPageOpen ? socket.id : undefined}
					timerSound={sound && !accountPageOpen && game.timer?.isOwner ? { socket, roomId: room.id } : undefined}
					sound={sound} onAction={action => { if (!disabled) match.act(action); }}
					onWatch={userId => { if (!disabled && isSpectator) match.watch(userId); }} />
				: room.status === "in-progress" ? <div className="grid gap-2">
					<p role="status">{match.failed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
					{match.failed && <button type="button" className="secondary-button w-fit" onClick={() => void match.refresh()}>{messages.retry}</button>}
				</div> : <section
					className="ek-table min-h-72 py-8 sm:min-h-88"
					aria-label={text.waiting}
				>
					<div className="mx-auto grid max-w-lg justify-items-center gap-2 text-center">
						<div className="w-60 sm:w-72">
							<img
								src={explodingKittensCover}
								alt="Exploding Kittens"
								className="w-full h-full object-cover"
							/>
						</div>
						<h1 className="text-2xl font-bold">
							{waiting
								? text.waiting
								: room.status === "finished"
									? labels.gameOver
									: labels.inProgress}
						</h1>
						<p role="status" className="text-sm leading-relaxed">
							{waiting && canStartGame ? play.waitForHost : play.waitRoom}
						</p>
					</div>
					<div className="ek-opponents">
						{room.players.map((member, index) => (
							<PlayerSeat
								key={member.userId}
								name={member.displayName}
								avatar={member.avatarId}
								seat={index}
								text={cardText[language]}
								onOpenProfile={() => setProfileId(member.userId)}
								detail={
									!member.isConnected
										? labels.reconnecting
										: member.userId === room.hostUserId
											? labels.host
											: <RoomSeatReadiness isReady={member.isReady} language={language} />
								}
							/>
						))}
					</div>
				</section>}
			</div>

			{!accountPageOpen && (
				<GameRoomDock
					open={panel !== null}
					onClose={closePanel}
					pinned={pin.pinned}
				>
					{game && <GameRoomDockButton label={play.history} icon={Clock3} open={panel === "history"}
						controls={historyId} onClick={() => togglePanel("history")} />}
					<RoomChat
						key={room.id}
						socket={socket}
						language={language}
						roomId={room.id}
						userId={user.id}
						open={panel === "chat"}
						pin={pin}
						chatActivity={chatActivity}
						onToggle={() => togglePanel("chat")}
						profileMemberIds={new Set(members.map((member) => member.userId))}
						onOpenProfile={setProfileId}
						readOnlyReason={isSpectator && room.status === "in-progress" ? play.spectatorChat : undefined}
						endEarlyPassedMessage={play.ended}
					/>
					{game && panel === "history" && <section id={historyId} aria-labelledby={`${historyId}-title`}
						className="game-room-dock-panel absolute right-0 bottom-full mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-line bg-paper shadow-xl">
						<header className="flex items-center justify-between border-b border-line px-3 py-1">
							<h2 id={`${historyId}-title`} className="m-0 text-sm font-semibold">{play.history}</h2>
							<div className="flex gap-1"><GameRoomDockPinButton language={language} pin={pin} />
								<GameRoomDockCloseButton label={labels.close} onClose={closePanel} /></div>
						</header>
						<KittensHistory game={game} language={language} />
					</section>}
				</GameRoomDock>
			)}
			{!accountPageOpen && endEarly.dialogs}
			{!accountPageOpen && game?.result && !dialog && <KittensResult game={game} language={language} disabled={disabled}
				onReturn={() => match.act({ type: "return-to-waiting" })} />}
			{!accountPageOpen && profile && (
				<PlayerProfileDialog
					key={profile.userId}
					member={profile}
					language={language}
					roomPath={`${EXPLODING_KITTENS_ROOM_PATH}/${room.id}`}
					onClose={() => setProfileId(undefined)}
					hostTransfer={
						isHost
							? { socket, roomId: room.id, disabled: disabled || !waiting }
							: undefined
					}
				/>
			)}
			{!accountPageOpen && dialog === "settings" && isHost && waiting && (
				<RoomSettingsDialog
					t={(key) =>
						key === "cancel"
							? messages.cancel
							: key === "firstPlayerMode"
								? translateRoom(language, key)
								: key === "firstPlayerModeHelp"
									? text.firstPlayerModeHelp
									: labels[key]
					}
					minimumPlayersLabel={labels.minimumRoomPlayers}
					playerCounts={EXPLODING_KITTENS_PLAYER_COUNTS}
					playerCountDropdown
					firstPlayerOptions={kittensFirstPlayerOptions(language)}
					isPrivate={room.isPrivate}
					minPlayers={room.currentPlayers}
					seatOrderText={roomSeatText[language]}
					paceSettings={{
						language,
						options: EXPLODING_KITTENS_PACES,
						help: text.paceHelp,
					}}
					currentSettings={{
						name: room.name,
						maxPlayers: room.maxPlayers,
						firstPlayerMode: firstPlayer,
						seatOrder,
						allowSpectators: !!room.allowSpectators,
						pace: room.pace,
					}}
					spectators={room.spectators}
					isSpectator={isSpectator}
					pending={busy}
					disableSubmit={!ready}
					error={error}
					onClose={() => setDialog(undefined)}
					onSave={({ password, ...settings }, confirmRemoveSpectators) =>
						void submit(RoomEvents.UPDATE, {
							...settings,
							password,
							isPrivate: password === undefined ? undefined : !!password.trim(),
							confirmRemoveSpectators,
						})
					}
				/>
			)}
			{!accountPageOpen && dialog === "leave" && (
				<LeaveRoomDialog
					message={error || translateRoom(language, "leaveConfirm")}
					leaveLabel={labels.leaveRoom}
					cancelLabel={messages.cancel}
					disabled={disabled}
					isPending={() => pending.current}
					onClose={() => setDialog(undefined)}
					onConfirm={() => void submit(RoomEvents.LEAVE)}
				/>
			)}
		</>
	);
}
