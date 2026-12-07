import { MessageSquare, Volume2, VolumeX } from "lucide-react";
import { GameRoomDockButton } from "./GameRoomDock";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import type { Language } from "../i18n/translations";
import { translateRoom, type RoomTextKey } from "../i18n/roomText";
import answerTone from "../assets/audio/answer-tone.wav";
import message from "../assets/audio/message.mp3";
import userEntrance from "../assets/audio/user-entrance.wav";
import {
	ChatEvents,
	type ChatEntry,
	type ChatEntryPayload,
	type ChatHistoryResult,
	type ChatSendResult,
} from "../realtime/roomEvents";

const SOUND_KEY = "vale-room-chat-sound";
const MESSAGE_SOUND = message;
const MESSAGE_GAIN = 1.2;
const MAX_MESSAGE_LENGTH = 100;
const endEarlyVoteMessages = {
	passed: "endEarlyVotePassed",
	rejected: "endEarlyVoteRejected",
	expired: "endEarlyVoteExpired",
	cancelled: "endEarlyVoteCancelled",
} as const;

function notificationSound(entry: ChatEntry) {
	if (entry.kind === "join") return userEntrance;
	if (entry.kind === "ready" && entry.isReady) return answerTone;
	if (entry.kind === "message") return MESSAGE_SOUND;
}

export function RoomChat({
	socket,
	language,
	roomId,
	userId,
	open,
	onToggle,
	profileMemberIds,
	onOpenProfile,
}: {
	socket: Socket;
	language: Language;
	roomId: string;
	userId: string;
	open: boolean;
	onToggle: () => void;
	profileMemberIds: ReadonlySet<string>;
	onOpenProfile: (userId: string) => void;
}) {
	const t = (key: RoomTextKey, values?: Record<string, string | number>) => translateRoom(language, key, values);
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
	const [unread, setUnread] = useState(false);
	const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(SOUND_KEY) !== "off");
	const soundEnabledRef = useRef(soundEnabled);
	const sounds = useRef(new Map<string, HTMLAudioElement>());
	const messageAudioContext = useRef<AudioContext | null>(null);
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
		const clips = sounds.current;
		return () => {
			clips.forEach((audio) => audio.pause());
			clips.clear();
			void messageAudioContext.current?.close().catch(() => {});
			messageAudioContext.current = null;
		};
	}, []);

	useEffect(() => {
		isOpen.current = open;
		following.current = true;
	}, [open]);

	useEffect(() => {
		if (open && following.current && viewport.current) {
			viewport.current.scrollTop = viewport.current.scrollHeight;
		}
	}, [entries, open]);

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
					ChatEvents.HISTORY,
					{ roomId },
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
							setUnread(true);
						}
						lastEntryId.current = result.entries.at(-1)?.id ?? 0;
						setEntries(result.entries);
						setRetryAfter(result.retryAfterMs);
						synced = true;
						setStatus("ready");
					},
				);
		};
		const receive = ({ roomId: entryRoomId, entry }: ChatEntryPayload) => {
			if (!synced || entryRoomId !== roomId || entry.id <= lastEntryId.current)
				return;
			lastEntryId.current = entry.id;
			setEntries((previous) => [...previous, entry]);
			if (entry.userId === userId) return;
			if (!canSeeLatest()) setUnread(true);
			const source = notificationSound(entry);
			if (!soundEnabledRef.current || !source) return;
			const isMessage = source === MESSAGE_SOUND;
			let audio = sounds.current.get(source);
			if (!audio) {
				audio = new Audio(source);
				if (isMessage && typeof AudioContext !== "undefined") {
					// The media element's volume tops out at 1.0.
					const context = new AudioContext();
					const gain = context.createGain();
					gain.gain.value = MESSAGE_GAIN;
					context
						.createMediaElementSource(audio)
						.connect(gain)
						.connect(context.destination);
					messageAudioContext.current = context;
				}
				audio.volume = isMessage ? 1 : 0.4;
				sounds.current.set(source, audio);
			}
			const context = messageAudioContext.current;
			if (isMessage && context && context.state !== "running") {
				void context.resume().catch(() => {});
			}
			audio.currentTime = 0;
			void audio.play().catch(() => {});
		};
		socket.on(ChatEvents.ENTRY, receive);
		socket.on("connect", load);
		socket.on("disconnect", disconnect);
		if (socket.connected) load();
		return () => {
			generation++;
			socket.off(ChatEvents.ENTRY, receive);
			socket.off("connect", load);
			socket.off("disconnect", disconnect);
		};
	}, [roomId, userId, historyAttempt, socket, setRetryAfter]);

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

	const toggleSound = () => {
		const enabled = !soundEnabledRef.current;
		soundEnabledRef.current = enabled;
		setSoundEnabled(enabled);
		localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
		if (!enabled) sounds.current.forEach((audio) => audio.pause());
	};

	const canSend =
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
			crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0"),
		).join(""));
		try {
			const result: ChatSendResult = await socket
				.timeout(5000)
				.emitWithAck(ChatEvents.SEND, { roomId, text: draft, requestId });
			if (result.ok || result.code === "RATE_LIMITED") {
				setRetryAfter(result.retryAfterMs);
			} else {
				setSendFailed(true);
			}
			if (result.ok) {
				pendingRequestId.current = null;
				setDraft("");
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
				label={t("roomChat")}
				accessibleLabel={
					unread ? `${t("roomChat")} · ${t("chatUnread")}` : t("roomChat")
				}
				icon={MessageSquare}
				iconOnly
				open={open}
				controls="room-chat"
				onClick={() => {
					if (!open) setUnread(false);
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
					id="room-chat"
					aria-label={t("roomChat")}
					className="absolute bottom-full right-0 mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-line bg-canvas/95 shadow-2xl"
				>
					<div className="flex items-center justify-between border-b border-line px-3 py-1">
						<h2 className="text-sm font-semibold">{t("roomChat")}</h2>
						<button
							type="button"
							aria-pressed={soundEnabled}
							aria-label={t("chatSound")}
							title={t("chatSound")}
							className="flex size-9 cursor-pointer items-center justify-center rounded-lg hover:bg-surface"
							onClick={toggleSound}
						>
							{soundEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
						</button>
					</div>
					<div
						ref={viewport}
						role="log"
						aria-label={t("roomChat")}
						tabIndex={0}
						className="h-[min(18rem,35dvh)] overflow-y-auto overscroll-contain px-3 py-2 text-sm"
						onScroll={(event) => {
							const el = event.currentTarget;
							following.current =
								el.scrollHeight - el.scrollTop - el.clientHeight < 32;
							if (following.current) setUnread(false);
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
									authorId === userId ? "text-warning" : "text-info";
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
											{authorId && (profileMemberIds.has(authorId) ? (
												<button
													type="button"
													aria-haspopup="dialog"
													className={`cursor-pointer rounded-sm font-bold hover:underline ${nameColor}`}
													onClick={() => onOpenProfile(authorId)}
												>{entry.username}</button>
											) : (
												<strong className={nameColor}>{entry.username}</strong>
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
						{secondsLeft > 0 && (
							<p className="mb-1 px-1 text-xs text-warning">
								{t("chatCooldown", { seconds: secondsLeft })}
							</p>
						)}
						{sendFailed && (
							<p role="status" className="mb-1 px-1 text-xs text-warning">
								{t("chatSendFailed")}
							</p>
						)}
						<div className="flex gap-2">
							<input
								type="text"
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
								className="min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2 py-2 text-sm text-ink placeholder-muted"
							/>
							<button
								type="submit"
								disabled={!canSend}
								className="cursor-pointer rounded-lg bg-action-gold px-3 text-sm font-semibold text-white enabled:hover:bg-action-gold-hover disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted"
							>
								{t("chatSend")}
							</button>
						</div>
					</form>
				</section>
			)}
		</aside>
	);
}
