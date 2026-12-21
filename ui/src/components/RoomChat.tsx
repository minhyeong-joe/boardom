import { HatGlasses, MessageSquare, Volume2, VolumeX } from "lucide-react";
import { GameRoomDockButton, GameRoomDockPinButton } from "./GameRoomDock";
import type { GameRoomDockPin } from "./useGameRoomDock";
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type FormEvent,
} from "react";
import type { Socket } from "socket.io-client";
import type { Language } from "../i18n/translations";
import { translateRoom, type RoomTextKey } from "../i18n/roomText";
import type { RoomChatActivity } from "../realtime/useRoomSession";
import {
	ChatEvents,
	type ChatEntry,
	type ChatEntryPayload,
	type ChatHistoryResult,
	type ChatSendResult,
} from "../realtime/roomEvents";

const MAX_MESSAGE_LENGTH = 100;
const teamNameColors = { red: "text-danger-red", blue: "text-info" };
const endEarlyVoteMessages = {
	passed: "endEarlyVotePassed",
	rejected: "endEarlyVoteRejected",
	expired: "endEarlyVoteExpired",
	cancelled: "endEarlyVoteCancelled",
} as const;

export function RoomChat({
	socket,
	language,
	roomId,
	userId,
	open,
	pin,
	chatActivity: {
		unreadRoomId,
		markRead,
		sound: { enabled: soundEnabled, toggle: toggleSound, play },
	},
	onToggle,
	profileMemberIds,
	onOpenProfile,
	endEarlyPassedMessage,
	readOnlyReason,
	privateSession,
}: {
	socket: Socket;
	language: Language;
	roomId: string;
	userId: string;
	open: boolean;
	pin: GameRoomDockPin;
	chatActivity: RoomChatActivity;
	onToggle: () => void;
	profileMemberIds: ReadonlySet<string>;
	onOpenProfile: (userId: string) => void;
	endEarlyPassedMessage?: string;
	readOnlyReason?: string;
	privateSession?: {
		matchId: string;
		title: string;
		visibility: string;
		events: Readonly<Record<keyof typeof ChatEvents, string>>;
	};
}) {
	const t = (key: RoomTextKey, values?: Record<string, string | number>) =>
		translateRoom(language, key, values);
	const [entries, setEntries] = useState<ChatEntry[]>([]);
	const [status, setStatus] = useState<"connecting" | "ready" | "failed">(
		"connecting",
	);
	const [historyAttempt, setHistoryAttempt] = useState(0);
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);
	const [sendFailed, setSendFailed] = useState(false);
	const [cooldownUntil, setCooldownUntil] = useState(0);
	const [secondsLeft, setSecondsLeft] = useState(0);
	const [unreadActivity, setUnreadActivity] = useState(false);
	const matchId = privateSession?.matchId;
	const { HISTORY, SEND, ENTRY } = privateSession?.events ?? ChatEvents;
	const title = privateSession?.title ?? t("roomChat");
	const panelId = privateSession ? "match-chat" : "room-chat";
	const unread = unreadActivity || (!matchId && unreadRoomId === roomId);
	const viewport = useRef<HTMLDivElement>(null);
	const isOpen = useRef(false);
	const following = useRef(true);
	const lastEntryId = useRef(0);
	const pendingRequestId = useRef<string | null>(null);
	const setRetryAfter = useCallback((retryAfterMs: number) => {
		setCooldownUntil(retryAfterMs ? Date.now() + retryAfterMs : 0);
		setSecondsLeft(Math.ceil(retryAfterMs / 1000));
	}, []);

	useEffect(() => {
		isOpen.current = open;
		following.current = true;
	}, [open]);

	useEffect(() => {
		if (open && following.current && viewport.current) {
			viewport.current.scrollTop = viewport.current.scrollHeight;
			if (status === "ready" && !matchId) markRead(roomId, lastEntryId.current);
		}
	}, [entries, markRead, matchId, open, roomId, status]);

	useEffect(() => {
		let generation = 0;
		let synced = false;
		const canSeeLatest = () => isOpen.current && following.current;
		const disconnect = () => {
			generation++;
			synced = false;
			setStatus("connecting");
		};
		const load = () => {
			const request = ++generation;
			setStatus("connecting");
			// Apply the snapshot before Socket.IO delivers the next live entry.
			socket
				.timeout(5000)
				.emit(
					HISTORY,
					{ roomId, matchId },
					(error: Error | null, result: ChatHistoryResult) => {
						if (request !== generation) return;
						if (error || !result.ok) {
							setStatus("failed");
							return;
						}
						const previousId = lastEntryId.current;
						if (
							previousId &&
							!canSeeLatest() &&
							result.entries.some(
								(entry) => entry.id > previousId && entry.userId !== userId,
							)
						) {
							setUnreadActivity(true);
						}
						lastEntryId.current = result.entries.at(-1)?.id ?? 0;
						setEntries(result.entries);
						setRetryAfter(result.retryAfterMs);
						synced = true;
						setStatus("ready");
					},
				);
		};
		const receive = ({
			roomId: entryRoomId,
			matchId: entryMatchId,
			entry,
		}: ChatEntryPayload) => {
			if (
				!synced ||
				entryRoomId !== roomId ||
				entryMatchId !== matchId ||
				entry.id <= lastEntryId.current
			)
				return;
			lastEntryId.current = entry.id;
			setEntries((previous) => [...previous, entry]);
			if (entry.userId === userId) return;
			if (!canSeeLatest()) setUnreadActivity(true);
			else if (entry.kind === "message" && !matchId) markRead(roomId, entry.id);
			if (
				(matchId && entry.kind === "message") ||
				entry.kind === "join" ||
				(entry.kind === "ready" && entry.isReady)
			)
				play(entry.kind);
		};
		socket.on(ENTRY, receive);
		socket.on("connect", load);
		socket.on("disconnect", disconnect);
		if (socket.connected) load();
		return () => {
			generation++;
			socket.off(ENTRY, receive);
			socket.off("connect", load);
			socket.off("disconnect", disconnect);
		};
	}, [
		roomId,
		matchId,
		userId,
		historyAttempt,
		socket,
		setRetryAfter,
		markRead,
		play,
		HISTORY,
		ENTRY,
	]);

	useEffect(() => {
		const update = () => {
			const remaining = Math.max(
				0,
				Math.ceil((cooldownUntil - Date.now()) / 1000),
			);
			setSecondsLeft(remaining);
			if (remaining === 0) setCooldownUntil(0);
		};
		if (!cooldownUntil) return;
		const timer = window.setInterval(update, 250);
		return () => window.clearInterval(timer);
	}, [cooldownUntil]);

	const canSend =
		!readOnlyReason &&
		status === "ready" &&
		!sending &&
		cooldownUntil === 0 &&
		Boolean(draft.trim());
	const send = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!canSend || !socket.connected) return;
		setSending(true);
		setSendFailed(false);
		const requestId = (pendingRequestId.current ??= Array.from(
			crypto.getRandomValues(new Uint8Array(16)),
			(byte) => byte.toString(16).padStart(2, "0"),
		).join(""));
		try {
			const result: ChatSendResult = await socket
				.timeout(5000)
				.emitWithAck(SEND, { roomId, matchId, text: draft, requestId });
			if (result.ok || result.code === "RATE_LIMITED") {
				setRetryAfter(result.retryAfterMs);
			} else {
				setSendFailed(true);
			}
			if (result.ok && pendingRequestId.current === requestId) {
				pendingRequestId.current = null;
				setDraft("");
				play("sent");
			}
		} catch {
			setSendFailed(true);
		} finally {
			setSending(false);
		}
	};

	const systemText = (entry: Exclude<ChatEntry, { kind: "message" }>) => {
		switch (entry.kind) {
			case "join":
				return t("chatJoined");
			case "leave":
				return t("chatLeft");
			case "kicked":
				return t("chatKicked");
			case "end-early-vote":
				if (entry.outcome === "passed" && endEarlyPassedMessage)
					return endEarlyPassedMessage;
				return t(endEarlyVoteMessages[entry.outcome]);
			case "ready":
				return t(entry.isReady ? "chatReady" : "chatNotReady");
			case "role":
				return t(
					entry.role === "spectator" ? "chatNowSpectating" : "chatNowPlaying",
				);
		}
	};

	return (
		<aside className="room-ui text-ink">
			<GameRoomDockButton
				label={title}
				accessibleLabel={unread ? `${title} · ${t("chatUnread")}` : title}
				icon={privateSession ? HatGlasses : MessageSquare}
				iconOnly
				open={open}
				controls={panelId}
				onClick={() => {
					if (!open) setUnreadActivity(false);
					onToggle();
				}}
			>
				{unread && (
					<span
						className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-amber-300 ring-2 ring-paper"
						aria-hidden="true"
					/>
				)}
			</GameRoomDockButton>
			{open && (
				<section
					id={panelId}
					aria-label={title}
					className="game-room-dock-panel absolute bottom-full right-0 mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-line bg-canvas/95 shadow-2xl"
				>
					<div className="flex items-center justify-between border-b border-line px-3 py-1">
						<div>
							<h2 className="text-sm font-semibold">{title}</h2>
							{privateSession && (
								<p className="text-xs text-muted">
									{privateSession.visibility}
								</p>
							)}
						</div>
						<div className="flex items-center gap-1">
							<GameRoomDockPinButton language={language} pin={pin} compact />
							<button
								type="button"
								aria-pressed={soundEnabled}
								aria-label={t("chatSound")}
								title={t("chatSound")}
								className="flex size-9 cursor-pointer items-center justify-center rounded-lg hover:bg-surface"
								onClick={toggleSound}
							>
								{soundEnabled ? (
									<Volume2 size={14} aria-hidden="true" />
								) : (
									<VolumeX size={14} aria-hidden="true" />
								)}
							</button>
						</div>
					</div>
					<div
						ref={viewport}
						role="log"
						aria-label={title}
						tabIndex={0}
						className="h-[min(18rem,35dvh)] min-h-0 overflow-y-auto overscroll-contain px-3 py-2 text-sm"
						onScroll={(event) => {
							const el = event.currentTarget;
							following.current =
								el.scrollHeight - el.scrollTop - el.clientHeight < 32;
							if (following.current) {
								setUnreadActivity(false);
								if (status === "ready" && !matchId)
									markRead(roomId, lastEntryId.current);
							}
						}}
					>
						{!entries.length && status === "ready" && (
							<p className="text-muted">{t("chatEmpty")}</p>
						)}
						<ol className="space-y-2">
							{entries.map((entry) => {
								const isMessage = entry.kind === "message";
								const [beforeName, afterName] = isMessage
									? ["", ` ${entry.text}`]
									: systemText(entry).split("{name}");
								const authorId = entry.userId;
								const nameColor =
									isMessage && entry.team
										? teamNameColors[entry.team]
										: authorId === userId
											? "text-warning"
											: "text-info";
								return (
									<li key={entry.id} className="flex items-baseline gap-2">
										<time
											className="shrink-0 text-xs text-muted"
											dateTime={new Date(entry.createdAt).toISOString()}
										>
											{new Date(entry.createdAt).toLocaleTimeString([], {
												hour: "2-digit",
												minute: "2-digit",
											})}
										</time>
										<p
											className={`min-w-0 wrap-anywhere ${isMessage ? "text-ink" : "text-muted"}`}
										>
											{beforeName}
											{authorId &&
												(profileMemberIds.has(authorId) ? (
													<button
														type="button"
														aria-haspopup="dialog"
														className={`cursor-pointer rounded-sm font-bold hover:underline ${nameColor}`}
														onClick={() => onOpenProfile(authorId)}
													>
														{entry.username}
													</button>
												) : (
													<strong className={nameColor}>
														{entry.username}
													</strong>
												))}
											{afterName}
										</p>
									</li>
								);
							})}
						</ol>
					</div>
					<form onSubmit={send} className="border-t border-line p-2">
						{status === "connecting" && (
							<p role="status" className="mb-1 px-1 text-xs text-muted">
								{t("chatConnecting")}
							</p>
						)}
						{status === "failed" && (
							<div className="mb-1 flex items-center gap-2 px-1 text-xs text-warning">
								<p role="status">{t("chatLoadFailed")}</p>
								<button
									type="button"
									className="cursor-pointer underline"
									onClick={() => setHistoryAttempt((attempt) => attempt + 1)}
								>
									{t("chatRetry")}
								</button>
							</div>
						)}
						{!readOnlyReason && secondsLeft > 0 && (
							<p className="mb-1 px-1 text-xs text-warning">
								{t("chatCooldown", { seconds: secondsLeft })}
							</p>
						)}
						{!readOnlyReason && sendFailed && (
							<p role="status" className="mb-1 px-1 text-xs text-warning">
								{t("chatSendFailed")}
							</p>
						)}
						{readOnlyReason ? (
							<p className="px-1 py-1 text-xs text-muted">{readOnlyReason}</p>
						) : (
							<div className="flex gap-2">
								<input
									type="text"
									autoFocus
									data-room-chat-input
									aria-label={t("chatMessage")}
									placeholder={t("chatMessage")}
									value={draft}
									maxLength={MAX_MESSAGE_LENGTH}
									readOnly={sending}
									onChange={(event) => {
										pendingRequestId.current = null;
										setSendFailed(false);
										setDraft(event.target.value);
									}}
									className="min-h-11 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2 py-2 text-sm text-ink placeholder-muted"
								/>
								<button
									type="submit"
									disabled={!canSend}
									className="cursor-pointer rounded-lg bg-action-gold px-3 text-sm font-semibold text-white enabled:hover:bg-action-gold-hover disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted"
								>
									{t("chatSend")}
								</button>
							</div>
						)}
					</form>
				</section>
			)}
		</aside>
	);
}
