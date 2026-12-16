import { CircleDot, Crosshair, Hourglass, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { DEFAULT_ROOM_SEAT_ORDER } from "../../../../../shared/room-seats.mjs";
import { IdleIndicator } from "../../../components/IdleIndicator";
import type { Phase, Player, GameStatus, ValeTimer } from "../types/game";
import { RoomSettingsModal } from "./RoomSettingsModal";
import type { RoomSettingsFormData } from "./RoomSettingsModal";
import { useI18n } from "../i18n";
import { GameReference } from "./GameReference";
import { StandardRoomHeader } from "../../../components/StandardRoomHeader";
import type { RoomInfoProps } from "../../../components/RoomInfo";
import type { RoomSeatShuffle } from "../../../components/GameRoomHeader";
import type { GameTimerSound } from "../../../components/GameTimer";
import { translateRoom } from "../../../i18n/roomText";
import type { RoomDetail } from "../sockets/contract";

// ─── Phase config ──────────────────────────────────────────────────────────

const PHASE_CFG: Partial<
	Record<Phase, { colorClass: string; icon: LucideIcon }>
> = {
	hunting: {
		colorClass: "text-positive bg-positive-surface border-positive-line",
		icon: Crosshair,
	},
	action: {
		colorClass: "text-warning   bg-warning-surface   border-warning-line",
		icon: Zap,
	},
	resolution: {
		colorClass: "text-info     bg-info-surface     border-info-line",
		icon: Hourglass,
	},
};

// ─── Props ─────────────────────────────────────────────────────────────────

interface GameHeaderProps {
	status: GameStatus;
	timer?: ValeTimer & { sound?: GameTimerSound };
	round: number | null;
	phase: Phase | "";
	players: Player[];
	activePlayerId: string | null;
	myPlayerId: string | null;
	onLeave: () => void;
	onEndEarly?: () => void;
	onStartGame?: () => void;
	/** Room metadata for the info chip + settings */
	roomName?: string;
	roomHost?: string;
	invite?: RoomInfoProps["invite"];
	isPrivate?: boolean;
	/** True when the current player is the host */
	isHost?: boolean;
	isSpectator?: boolean;
	spectators?: RoomDetail["spectators"];
	onOpenProfile: (userId: string) => void;
	canPlay?: boolean;
	onSwitchRole?: () => void;
	/** Current settings passed to the settings modal form */
	roomSettings?: RoomSettingsFormData;
	/** Number of players currently in the room (caps min maxPlayers in settings) */
	currentPlayerCount?: number;
	onSaveSettings?: (
		data: RoomSettingsFormData,
		confirmRemoveSpectators?: boolean,
	) => void;
	seatShuffle?: RoomSeatShuffle;
	onReady?: () => void;
	roomPlayers?: RoomDetail["players"];
}

// ─── Component ─────────────────────────────────────────────────────────────

export function GameHeader({
	status,
	timer,
	round,
	phase,
	players,
	activePlayerId,
	myPlayerId,
	onLeave,
	onEndEarly,
	onStartGame,
	roomName,
	roomHost,
	invite,
	isPrivate,
	isHost,
	isSpectator,
	spectators,
	onOpenProfile,
	canPlay,
	onSwitchRole,
	roomSettings,
	currentPlayerCount = 2,
	onSaveSettings,
	seatShuffle,
	onReady,
	roomPlayers,
}: GameHeaderProps) {
	const { t, phaseName, lang } = useI18n();
	const [showSettings, setShowSettings] = useState(false);
	const phaseConf = phase
		? PHASE_CFG[phase as import("../types/game").Phase]
		: null;
	const activePlayer = players.find((p) => p.id === activePlayerId);
	const respondingPlayer = timer?.opponent ? players.find((p) => p.id === timer.userId) : undefined;
	const isMyTurn = activePlayerId === myPlayerId;
	const isAllReady = roomPlayers
		? roomPlayers.every((p) => p.isConnected && (p.isReady || (isHost && p.userId === myPlayerId)))
		: false;
	const amIReady = roomPlayers
		? roomPlayers.find((p) => p.userId === myPlayerId)?.isReady
		: false;

	const canStartGame = isHost && isAllReady && players.length > 1;

  return (
    <>
      <StandardRoomHeader
        status={status}
        timer={timer}
        roomName={roomName}
        roomHost={roomHost}
        language={lang}
        currentPlayers={currentPlayerCount}
        maxPlayers={roomSettings?.maxPlayers}
        invite={invite}
        isPrivate={isPrivate}
        isHost={isHost}
        isSpectator={isSpectator}
        spectators={spectators}
        myPlayerId={myPlayerId}
        settings={roomSettings && {
          allowSpectators: roomSettings.allowSpectators,
          firstPlayerLabel: t(roomSettings.firstPlayerMode),
          seatOrder: roomSettings.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER,
          pace: roomSettings.pace,
        }}
        canPlay={canPlay}
        canStartGame={canStartGame}
        amIReady={amIReady}
        resources={(actions) => <GameReference roomActions={actions} />}
        idleIndicator={<IdleIndicator label={t("memberIdle")} />}
        onOpenProfile={onOpenProfile}
        onSwitchRole={onSwitchRole}
        onStartGame={onStartGame}
        onReady={onReady}
        onLeave={onLeave}
        onEndEarly={onEndEarly}
        onSettings={roomSettings && onSaveSettings ? () => setShowSettings(true) : undefined}
        seatShuffle={seatShuffle}
        t={(key) => translateRoom(lang, key)}
        additionalProgress={respondingPlayer && <span className="text-sm text-muted">{t("waitingForPlayerChoice", { name: respondingPlayer.username })}</span>}
        gameProgress={
							/* ── In-progress: round / phase / turn / dots ── */
							<>
								{/* Round */}
								<div className="flex items-center gap-1.5 text-sm text-muted">
									<CircleDot
										size={14}
										aria-hidden="true"
										className="inline-block text-muted text-xs"
									/>
									{t("round")} <strong className="text-ink">{round}</strong>/10
								</div>

								{/* Phase badge */}
								{phaseConf && (
									<span
										className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${phaseConf.colorClass}`}
									>
										<phaseConf.icon size={12} aria-hidden="true" />
										{t("phase", { phase: phaseName(phase as Phase) })}
									</span>
								)}

								{/* Turn indicator */}
								{activePlayer && (
									<div className="flex items-center gap-1.5">
										{isMyTurn ? (
											<span className="text-positive text-xs font-bold animate-pulse">
												<Zap
													size={14}
													aria-hidden="true"
													className="inline-block mr-1 text-[10px]"
												/>
												{t("yourTurnBang")}
											</span>
										) : (
											<span className="text-muted text-xs">
												{t("playerTurn", { name: activePlayer.username })}
											</span>
										)}
									</div>
								)}

								{/* Turn order dots */}
								<div className="hidden sm:flex items-center gap-1">
									{players.map((p) => (
										<div
											key={p.id}
											title={p.username}
											className={`w-2 h-2 rounded-full transition-all ${
												p.id === activePlayerId
													? "scale-125 ring-1 ring-white/40"
													: "opacity-40"
											} ${
												p.color === "purple"
													? "bg-purple-500"
													: p.color === "green"
														? "bg-teal-500"
														: p.color === "black"
															? "bg-slate-500"
															: "bg-gray-300"
											}`}
										/>
									))}
								</div>
							</>
        }
      />
			{/* Room settings modal */}
			{showSettings && roomSettings && onSaveSettings && (
				<RoomSettingsModal
					paceOptions={["chill", "slow", "fast"]}
					currentSettings={roomSettings}
					isPrivate={isPrivate}
					minPlayers={currentPlayerCount}
					spectators={spectators}
					isSpectator={isSpectator}
					onClose={() => setShowSettings(false)}
					onSave={(data, confirmRemoveSpectators) => {
						onSaveSettings(data, confirmRemoveSpectators);
						setShowSettings(false);
					}}
				/>
			)}

		</>
	);
}
