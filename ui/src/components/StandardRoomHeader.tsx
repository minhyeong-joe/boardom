import { LogOut, Settings2 } from "lucide-react";
import type { ReactNode } from "react";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import { GameRoomHeader } from "./GameRoomHeader";
import { RoomSpectators } from "./RoomSpectators";
import { RoomInfo, type RoomInfoProps } from "./RoomInfo";
import { RoomActionsMenu } from "./RoomActionsMenu";
import { RoomWaitingControls } from "./RoomWaitingControls";

export type RoomHeaderLabel = "cancelReady" | "close" | "closeMenu" | "endEarly" | "firstPlayerMode" | "host" | "leave" | "newGame" | "openMenu" | "private" | "public" | "ready" | "roomSettings" | "settings" | "spectate" | "spectating" | "spectators" | "spectatorsAllowed" | "spectatorsNotAllowed" | "startGame" | "takeSeat";

export function StandardRoomHeader({
  status, roomName, roomHost, isPrivate, isHost, isSpectator, spectators, myPlayerId,
  settings, canPlay, canStartGame, startDisabledHint, amIReady, disabled, resources, gameProgress,
  idleIndicator, onOpenProfile, onSwitchRole, onStartGame,
  onReady, onLeave, onEndEarly, onSettings, t,
}: {
  status: "waiting" | "finished" | "in-progress";
  roomName?: string;
  roomHost?: string;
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
  resources: ReactNode;
  gameProgress: ReactNode;
  idleIndicator?: ReactNode;
  onOpenProfile: (userId: string) => void;
  onSwitchRole?: () => void;
  onStartGame?: () => void;
  onReady?: () => void;
  onLeave: () => void;
  onEndEarly?: () => void;
  onSettings?: () => void;
  t: (key: RoomHeaderLabel) => string;
}) {
	const info = roomName ? { name: roomName, host: roomHost, isPrivate, settings, t } : undefined;

	return (
		<>
			<GameRoomHeader
				identity={
					<>
						{info && <RoomInfo {...info} />}
						<RoomSpectators
							spectators={spectators}
							label={t("spectators")}
							closeLabel={t("close")}
							myPlayerId={myPlayerId}
							onOpenProfile={onOpenProfile}
							idleIndicator={idleIndicator}
						/>
					</>
				}
				resources={resources}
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
					</>
				}
				actions={
					<>
						{isHost && status === "waiting" && onSettings && (
								<button
									type="button"
									disabled={disabled}
									onClick={onSettings}
									className="flex items-center gap-1.5 text-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
									title={t("roomSettings")}
								>
									<Settings2
										size={14}
										aria-hidden="true"
										className="inline-block"
									/>
									<span>{t("settings")}</span>
								</button>
							)}

						{onEndEarly && (
							<button
								type="button"
								onClick={onEndEarly}
								aria-haspopup="dialog"
								className="cursor-pointer whitespace-nowrap text-sm text-muted transition-colors hover:text-ink"
							>
								{t("endEarly")}
							</button>
						)}
						<button
							disabled={disabled}
							onClick={onLeave}
							className="flex items-center gap-1.5 text-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
						>
							<LogOut size={14} aria-hidden="true" className="inline-block" />
							<span>{t("leave")}</span>
						</button>
					</>
				}
				mobileActions={
					<RoomActionsMenu
						info={info}
						t={t}
						disabled={disabled}
						onSettings={isHost && status === "waiting" ? onSettings : undefined}
						onEndEarly={onEndEarly}
						onLeave={onLeave}
					/>
				}
			/>

		</>
	);
}
