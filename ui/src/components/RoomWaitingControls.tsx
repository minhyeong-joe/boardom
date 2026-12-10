import { Play } from "lucide-react";
import { RoomReadyButton } from "./RoomReadyButton";
import type { RoomTextKey } from "../i18n/roomText";

export function RoomWaitingControls({
  status, isHost, isSpectator, canPlay, canStartGame, startDisabledHint,
  ready, disabled, onSwitchRole, onStartGame, onReady, t,
}: {
  status: "waiting" | "finished" | "in-progress";
  isHost?: boolean;
  isSpectator?: boolean;
  canPlay?: boolean;
  canStartGame?: boolean;
  startDisabledHint?: string;
  ready?: boolean;
  disabled?: boolean;
  onSwitchRole?: () => void;
  onStartGame?: () => void;
  onReady?: () => void;
  t: (key: Extract<RoomTextKey, "spectating" | "takeSeat" | "spectate" | "newGame" | "startGame" | "ready" | "cancelReady">) => string;
}) {
  return (
    <>
      {isSpectator && <span className="text-xs font-semibold text-warning">{t("spectating")}</span>}
      {status === "waiting" && onSwitchRole && (
        <button
          type="button"
          onClick={onSwitchRole}
          disabled={disabled || (isSpectator && !canPlay)}
          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t(isSpectator ? "takeSeat" : "spectate")}
        </button>
      )}
      {status !== "in-progress" && !isHost && !isSpectator && onReady && (
        <RoomReadyButton ready={ready} readyLabel={t("ready")} cancelLabel={t("cancelReady")} disabled={disabled} onToggle={onReady} />
      )}
      {status !== "in-progress" && isHost && onStartGame && (
        <button
          type="button"
          onClick={onStartGame}
          className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-500/70 bg-action-green px-5 py-1.5 text-sm font-bold text-white transition-colors enabled:hover:bg-action-green-hover disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled || !canStartGame}
          title={startDisabledHint}
        >
          <Play size={14} aria-hidden="true" />
          {t(status === "finished" ? "newGame" : "startGame")}
        </button>
      )}
    </>
  );
}
