import { useEffect, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { GameRoomDockButton, GameRoomDockPinButton } from "../../../components/GameRoomDock";
import type { GameRoomDockPin } from "../../../components/useGameRoomDock";
import { useValePlay } from "../playContext";
import { GameEvents, type GameActionPayload, type ServerGameState } from "../sockets/contract";
import { CardRepo } from "../data/CardRepo";
import { CardImage } from "./CardStack";
import { StoneRow } from "./StoneRow";
import { useI18n } from "../i18n";
import type { Phase } from "../types/game";

type Entry = Omit<GameActionPayload, "action"> & {
	action: GameActionPayload["action"] | "phase-transition";
	receivedAt: number;
	id: number;
	round?: number | null;
	phase?: Phase;
};

function normalizePhase(value: string | undefined): Phase | undefined {
	const phase = value?.trim().toLowerCase();
	return phase === "hunting" || phase === "action" || phase === "resolution" || phase === "finished"
		? phase : undefined;
}

function transitionTrigger(previous: Entry, next: Entry): GameActionPayload["action"] | undefined {
	if (previous.round === next.round) {
		if (previous.phase === "hunting" && next.phase === "action") return "hunt-pick";
		if (previous.phase === "action" && next.phase === "resolution") return "end-turn";
		if (previous.phase === "resolution" && next.phase === "finished") return "end-turn";
	}
	if (previous.phase === "resolution" && next.phase === "hunting" &&
		previous.round != null && next.round === previous.round + 1) return "end-turn";
}

export function GameEventHistory({ roomId, open, pin, onToggle }: {
	roomId: string;
	open: boolean;
	pin: GameRoomDockPin;
	onToggle: () => void;
}) {
	const { socket } = useValePlay();
	const { t, lang, cardName, phaseName } = useI18n();
	const [entries, setEntries] = useState<Entry[]>([]);
	const [flash, setFlash] = useState(false);
	const viewport = useRef<HTMLDivElement>(null);
	const following = useRef(true);
	const isOpen = useRef(false);
	const sequence = useRef(0);
	const latestPhase = useRef<Entry | null>(null);

	useEffect(() => {
		let transition: { id: number; action: GameActionPayload["action"] } | undefined;
		let awaitingSnapshot = true;
		const resetOrdering = () => {
			transition = undefined;
			awaitingSnapshot = true;
		};
		const receive = (payload: GameActionPayload) => {
			const entry = {
				...payload,
				receivedAt: Date.now(),
				id: ++sequence.current,
			};
			const actionEntries: Entry[] = [entry];
			if (payload.action === "end-turn") {
				for (const player of payload.skippedPlayers ?? []) {
					actionEntries.push({
						...player,
						action: "end-turn",
						automatic: true,
						receivedAt: entry.receivedAt,
						id: ++sequence.current,
					});
				}
			}
			const initialPhase = latestPhase.current;
			const triggeredPhaseId = transition?.action === payload.action ? transition.id : undefined;
			transition = undefined;
			setEntries((previous) => {
				const last = previous.at(-1);
				if (payload.action === "start") {
					return initialPhase ? [entry, { ...initialPhase, receivedAt: entry.receivedAt }] : [entry];
				}
				if (last && last.id === triggeredPhaseId) {
					return [...previous.slice(0, -1), ...actionEntries, { ...last, receivedAt: entry.receivedAt }];
				}
				return [...previous, ...actionEntries];
			});
			if (payload.action === "start") following.current = true;
			if (!isOpen.current || !following.current) {
				setFlash(true);
				window.setTimeout(() => setFlash(false), 1500);
			}
		};
		socket.on(GameEvents.ACTION, receive);
		const receivePhase = (state: Partial<ServerGameState>) => {
			if (state.roomId !== roomId) return;
			const round = state.round;
			const phase = normalizePhase(state.phase);
			if (!phase || round == null) return;
			const previousPhase = latestPhase.current;
			// A join or reconnect snapshot can reflect actions this client never received.
			const liveUpdate = !awaitingSnapshot;
			awaitingSnapshot = false;
			if (previousPhase?.round === round && previousPhase.phase === phase) return;
			const entry: Entry = { action: "phase-transition", userId: "", username: "", receivedAt: Date.now(), id: ++sequence.current, round, phase };
			// The snapshot arrives first. Match the next action only for known live transitions.
			const action = liveUpdate && previousPhase ? transitionTrigger(previousPhase, entry) : undefined;
			transition = action ? { id: entry.id, action } : undefined;
			latestPhase.current = entry;
			setEntries(previous => [...previous, entry]);
			if (!isOpen.current || !following.current) {
				setFlash(true);
				window.setTimeout(() => setFlash(false), 1500);
			}
		};
		socket.on(GameEvents.STATE, receivePhase);
		socket.on(GameEvents.STATE_DELTA, receivePhase);
		socket.on("disconnect", resetOrdering);
		return () => {
			socket.off(GameEvents.ACTION, receive);
			socket.off(GameEvents.STATE, receivePhase);
			socket.off(GameEvents.STATE_DELTA, receivePhase);
			socket.off("disconnect", resetOrdering);
		};
	}, [roomId, socket]);

	useEffect(() => {
		isOpen.current = open;
		following.current = true;
	}, [open]);

	useEffect(() => {
		if (open && following.current && viewport.current) {
			viewport.current.scrollTop = viewport.current.scrollHeight;
		}
	}, [entries, open]);

	const verbs = {
		start: t("gameStarted"),
		"hunt-pick": t("hunted"),
		sell: t("sold"),
		tame: t("tamed"),
		summon: t("summonedLog"),
		remove: t("removed"),
		activate: t("activated"),
		"end-turn": t("endedTurn"),
		respond: lang === "ko" ? "선택을 완료했습니다" : "resolved a choice",
		interaction: t("isResponding"),
		"phase-transition": "",
	};
	const title = lang === "ko" ? "게임 기록" : "Game history";
	return (
		<aside className="text-ink">
			<GameRoomDockButton
				label={title}
				icon={Clock3}
				open={open}
				controls="game-event-history"
				onClick={onToggle}
			>
				{flash && !open && (
					<span className="highlight-flash inline-flex size-5 items-center justify-center rounded-full text-xs">
						!
					</span>
				)}
			</GameRoomDockButton>
			{open && (
				<div id="game-event-history" className="game-room-dock-panel absolute bottom-full right-0 mb-2 flex flex-col w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-canvas/95 shadow-2xl">
					<header className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1">
						<h2 className="text-sm font-semibold">{title}</h2>
						<GameRoomDockPinButton language={lang} pin={pin} compact />
					</header>
					<div
						ref={viewport}
						role="region"
						aria-label={title}
						tabIndex={0}
						className="min-h-0 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-xl px-3"
						onScroll={() => {
							const el = viewport.current!;
							following.current =
								el.scrollHeight - el.scrollTop - el.clientHeight < 32;
						}}
					>
						{entries.length === 0 && (
							<p className="py-4 text-sm text-muted">
								{lang === "ko"
									? "아직 기록된 행동이 없습니다."
									: "No actions recorded yet."}
							</p>
						)}
						<ol>
							{entries.map((entry) => {
								const phase = normalizePhase(entry.phase);
								const card =
									entry.cardId != null ? CardRepo[entry.cardId] : undefined;
								return (
									<li
										key={entry.id}
										className={`flex items-center gap-3 border-b border-line py-2 text-sm ${entry.action === "phase-transition" ? "justify-center text-warning" : ""}`}
									>
										{card && <CardImage card={card} width={45} height={68} />}
										<div className="min-w-0 flex-1">
											<time
												className="text-xs text-muted"
												dateTime={new Date(entry.receivedAt).toISOString()}
											>
												{new Date(entry.receivedAt).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit",
													second: "2-digit",
												})}
											</time>
											<p>
												{entry.action === "phase-transition" ? (
													<>{t("round")} {entry.round} &middot; {phase ? phaseName(phase) : entry.phase}</>
												) : <>
												<strong>{entry.username}</strong> {entry.automatic ? t("automaticallyEndedTurn") : verbs[entry.action]}{" "}
												{card ? (
													<span className="text-warning">
														{cardName(card)}
													</span>
												) : entry.cardId != null && entry.cardId > 0 ? (
													`#${entry.cardId}`
												) : (
													""
												)}
												</>}
											</p>
											{entry.stonesGained && (
												<StoneRow
													stones={{
														red: entry.stonesGained.red ?? 0,
														blue: entry.stonesGained.blue ?? 0,
														purple: entry.stonesGained.purple ?? 0,
													}}
													size="sm"
												/>
											)}
										</div>
									</li>
								);
							})}
						</ol>
					</div>
				</div>
			)}
		</aside>
	);
}
