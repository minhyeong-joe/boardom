import type { ComponentProps, ReactNode } from "react";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import type { Language } from "../i18n/translations";
import { GameRoomHeader, type RoomSeatShuffle } from "./GameRoomHeader";
import { RoomSpectators } from "./RoomSpectators";
import { RoomInfo, type RoomInfoProps } from "./RoomInfo";
import type { RoomActions } from "./RoomActionsMenu";
import { RoomWaitingControls } from "./RoomWaitingControls";

export type RoomHeaderLabel = "cancelReady" | "close" | "endEarly" | "firstPlayerMode" | "host" | "leave" | "more" | "newGame" | "private" | "public" | "ready" | "settings" | "shuffleSeats" | "spectate" | "spectating" | "spectators" | "spectatorsAllowed" | "spectatorsNotAllowed" | "startGame" | "takeSeat";

export function StandardRoomHeader({
  status, roomName, roomHost, invite, isPrivate, isHost, isSpectator, spectators, myPlayerId, language, currentPlayers, maxPlayers,
  settings, canPlay, canStartGame, startDisabledHint, amIReady, disabled, resources, gameProgress, timer,
  idleIndicator, additionalProgress, onOpenProfile, onSwitchRole, onStartGame,
  onReady, onLeave, onEndEarly, onSettings, seatShuffle, t,
}: {
  status: "waiting" | "finished" | "in-progress";
  roomName?: string;
  roomHost?: string;
  language: Language;
  currentPlayers: number;
  maxPlayers?: number;
  invite?: RoomInfoProps["invite"];
  isPrivate?: boolean;
  isHost?: boolean;
  isSpectator?: boolean;
  spectators?: (RoomMemberIdentity & { isIdle?: boolean })[];
  myPlayerId: string | null;
  settings?: RoomInfoProps["settings"];
  canPlay?: boolean;
  canStartGame?: boolean;
  startDisabledHint?: string;
  amIReady?: boolean;
  disabled?: boolean;
  resources: (actions: RoomActions) => ReactNode;
  gameProgress: ReactNode;
  timer?: Omit<NonNullable<ComponentProps<typeof GameRoomHeader>["timer"]>, "language">;
  additionalProgress?: ReactNode;
  idleIndicator?: ReactNode;
  onOpenProfile: (userId: string) => void;
  onSwitchRole?: () => void;
  onStartGame?: () => void;
  onReady?: () => void;
  onLeave: () => void;
  onEndEarly?: () => void;
  onSettings?: () => void;
  seatShuffle?: RoomSeatShuffle;
  t: (key: RoomHeaderLabel) => string;
}) {
	return (
		<GameRoomHeader
			timer={status === "in-progress" && timer ? { ...timer, language } : undefined}
			seatShuffle={isHost && status === "waiting" && seatShuffle ? { ...seatShuffle, language, playerCount: currentPlayers } : undefined}
			identity={
				roomName && <RoomInfo name={roomName} host={roomHost} isPrivate={isPrivate} invite={invite} settings={settings}
					language={language} status={status} currentPlayers={currentPlayers} maxPlayers={maxPlayers} t={t} />
			}
			spectators={
				<RoomSpectators
					spectators={spectators}
					label={t("spectators")}
					closeLabel={t("close")}
					myPlayerId={myPlayerId}
					onOpenProfile={onOpenProfile}
					idleIndicator={idleIndicator}
				/>
			}
			resources={resources}
			actions={{
				t, disabled, onEndEarly, onLeave,
				onSettings: isHost && status === "waiting" ? onSettings : undefined,
			}}
			progress={
				<>
					<RoomWaitingControls
						status={status}
						isHost={isHost}
						isSpectator={isSpectator}
						canPlay={canPlay}
						canStartGame={canStartGame}
						startDisabledHint={startDisabledHint}
						ready={amIReady}
						disabled={disabled}
						onSwitchRole={onSwitchRole}
						onStartGame={onStartGame}
						onReady={onReady}
						t={t}
					/>
					{status === "in-progress" && gameProgress}
					{additionalProgress}
				</>
			}
		/>
	);
}
