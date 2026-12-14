import { Armchair, DoorOpen, Eye, EyeOff, Info, Languages, Link2, ListOrdered, Lock, LockOpen, Trophy, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import type { RoomSeatOrder } from "../../../shared/room-seats.mjs";
import { roomToast } from "../realtime/roomToast";
import { roomSeatText } from "../i18n/roomLobbyText";
import { translations, type Language } from "../i18n/translations";
import { roomInviteUrl } from "../realtime/roomInvite";

export type RoomInfoProps = {
  name: string;
  host?: string;
  isPrivate?: boolean;
  language: Language;
  status: "waiting" | "in-progress" | "finished";
  currentPlayers: number;
  maxPlayers?: number;
  invite?: { lobbyPath: string; roomId: string; token?: string };
  settings?: {
    allowSpectators: boolean;
    firstPlayerLabel?: string;
    seatOrder?: RoomSeatOrder;
    language?: { label: string; name: string; code: string };
    maxScore?: { label: string; value: number };
  };
  t: (key: "host" | "private" | "public" | "firstPlayerMode" | "spectatorsAllowed" | "spectatorsNotAllowed") => string;
};

function RoomInfoDetails({ name, host, isPrivate, language, settings, t }: RoomInfoProps) {
  const AccessIcon = isPrivate ? Lock : LockOpen;
  const SpectatorIcon = settings?.allowSpectators ? Eye : EyeOff;
  const seatText = roomSeatText[language];
  return (
    <>
      <div className="flex items-center gap-2 text-sm text-ink/90">
        <DoorOpen size={14} className="shrink-0 text-muted" aria-hidden="true" />
        <span className="truncate font-medium">{name}</span>
      </div>
      {host && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <UserRound size={14} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 wrap-anywhere">{t("host")}: <span className="font-medium text-ink">{host}</span></span>
        </div>
      )}
      <div className={`flex items-center gap-2 text-xs ${isPrivate ? "text-warning" : "text-muted"}`}>
        <AccessIcon size={14} className="shrink-0" aria-hidden="true" />
        <span>{t(isPrivate ? "private" : "public")}</span>
      </div>
      {settings && (
        <>
          {settings.firstPlayerLabel && <div className="flex items-center gap-2 text-xs text-muted">
            <ListOrdered size={14} className="shrink-0" aria-hidden="true" />
            <span>{t("firstPlayerMode")} · {settings.firstPlayerLabel}</span>
          </div>}
          {settings.seatOrder && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Armchair size={14} className="shrink-0" aria-hidden="true" />
              <span>{seatText.label} · {seatText[settings.seatOrder].label}</span>
            </div>
          )}
          {settings.maxScore && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Trophy size={14} className="shrink-0" aria-hidden="true" />
              <span>{settings.maxScore.label} · {settings.maxScore.value}</span>
            </div>
          )}
          {settings.language && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Languages size={14} className="shrink-0" aria-hidden="true" />
              <span>{settings.language.label} · <span lang={settings.language.code}>{settings.language.name}</span></span>
            </div>
          )}
          <div className="flex items-center gap-2 text-xs text-muted">
            <SpectatorIcon size={14} className="shrink-0" aria-hidden="true" />
            <span>{t(settings.allowSpectators ? "spectatorsAllowed" : "spectatorsNotAllowed")}</span>
          </div>
        </>
      )}
    </>
  );
}

export function RoomInfo(props: RoomInfoProps) {
  const id = useId();
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const show = (element: HTMLElement) => {
    const bounds = element.getBoundingClientRect();
    setPosition({ left: Math.max(8, Math.min(bounds.left, window.innerWidth - 216)), top: bounds.bottom + 6 });
  };
  const { invite, language, status, currentPlayers, maxPlayers } = props;
  const { roomInvite: inviteLabels, currentRoom: roomLabels } = translations[language];
  const playerCount = maxPlayers === undefined ? undefined
    : roomLabels.players.replace("{current}", String(currentPlayers)).replace("{max}", String(maxPlayers));

  async function copyInvite() {
    if (!invite?.token) return;
    try {
      await navigator.clipboard.writeText(roomInviteUrl(invite.lobbyPath, invite.roomId, invite.token));
      roomToast(inviteLabels.copied, "success");
    } catch {
      roomToast(inviteLabels.copyFailed, "error");
    }
  }

  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {invite?.token && (
          <button type="button" onClick={() => void copyInvite()}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-positive-line bg-positive-surface px-2 text-xs font-semibold text-positive hover:bg-raised">
            <Link2 size={15} aria-hidden="true" />
            {inviteLabels.label}
          </button>
        )}
        <div
          className="grid min-w-0 cursor-default gap-0.5"
          tabIndex={0}
          aria-describedby={position ? id : undefined}
          onMouseEnter={(event) => show(event.currentTarget)}
          onMouseLeave={(event) => { if (document.activeElement !== event.currentTarget) setPosition(null); }}
          onFocus={(event) => show(event.currentTarget)}
          onBlur={() => setPosition(null)}
          onKeyDown={(event) => { if (event.key === "Escape") setPosition(null); }}
        >
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink sm:text-base">
            <span className="truncate">{props.name}</span>
            <Info size={14} className="shrink-0 text-muted" aria-hidden="true" />
          </span>
          <span className="text-xs text-muted">
            {roomLabels.status[status]}{playerCount && <> <span aria-hidden="true">·</span> {playerCount}</>}
          </span>
        </div>
      </div>
      {position && createPortal(
        <div id={id} role="tooltip" className="pointer-events-none fixed z-[9999] w-52 space-y-2 rounded-lg border border-line/70 bg-paper p-3 shadow-xl" style={position}>
          <RoomInfoDetails {...props} />
        </div>,
        document.body,
      )}
    </>
  );
}
