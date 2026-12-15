import { Armchair, DoorOpen, Eye, EyeOff, Info, Languages, Link2, ListOrdered, Lock, LockOpen, Trophy, UserRound } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { RoomSeatOrder } from "../../../shared/room-seats.mjs";
import { roomToast } from "../realtime/roomToast";
import { roomLobbyText, roomSeatText } from "../i18n/roomLobbyText";
import type { RoomPace } from "../i18n/roomPaceText";
import { translations, type Language } from "../i18n/translations";
import { roomInviteUrl } from "../realtime/roomInvite";
import { RoomPaceLabel } from "./RoomPaceLabel";

export type RoomInfoPreview = { kind: "hover"; x: number; y: number } | { kind: "focus" | "touch" };

export type RoomInfoProps = {
  name: string;
  host?: string;
  isPrivate?: boolean;
  language: Language;
  status: "waiting" | "in-progress" | "finished";
  currentPlayers: number;
  maxPlayers?: number;
  rowPreview?: { preview?: RoomInfoPreview; dismiss: () => void };
  invite?: { lobbyPath: string; roomId: string; token?: string };
  settings?: {
    allowSpectators: boolean;
    firstPlayerLabel?: string;
    seatOrder?: RoomSeatOrder;
    language?: { label: string; name: string; code: string };
    maxScore?: { label: string; value: number };
    pace?: RoomPace;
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
          {settings.pace && (
            <div className="flex text-xs text-muted">
              <RoomPaceLabel pace={settings.pace} language={language} showLabel />
            </div>
          )}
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
  const trigger = useRef<HTMLButtonElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [visibility, setVisibility] = useState<"preview" | "pinned" | null>(null);
  const { invite, language, status, currentPlayers, maxPlayers, rowPreview } = props;
  const preview = rowPreview?.preview;
  const inLobby = rowPreview !== undefined;
  const touchPinned = preview?.kind === "touch";
  const open = visibility !== null || preview !== undefined;
  const { roomInvite: inviteLabels, currentRoom: roomLabels } = translations[language];
  const playerCount = maxPlayers === undefined ? undefined
    : roomLabels.players.replace("{current}", String(currentPlayers)).replace("{max}", String(maxPlayers));

  useLayoutEffect(() => {
    const triggerElement = trigger.current;
    const panel = overlay.current;
    if (!triggerElement || !panel) return;
    const anchor = inLobby ? triggerElement.closest("tr") ?? triggerElement : triggerElement;
    const margin = 8;

    const placeAt = (left: number, below: number, above: number, width: number, height: number) => {
      const top = below + height <= window.innerHeight - margin ? below : above - height;
      panel.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`;
      panel.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`;
    };

    if (preview?.kind === "hover") {
      const { offsetWidth: width, offsetHeight: height } = panel;
      function followPointer(x: number, y: number) {
        const gap = 14;
        const right = x + gap;
        const left = right + width <= window.innerWidth - margin ? right : x - gap - width;
        placeAt(left, y + gap, y - gap, width, height);
      }
      function move(event: PointerEvent) {
        if (event.pointerType !== "touch") followPointer(event.clientX, event.clientY);
      }
      followPointer(preview.x, preview.y);
      window.addEventListener("pointermove", move);
      return () => window.removeEventListener("pointermove", move);
    }

    const placeAtRow = () => {
      const bounds = anchor.getBoundingClientRect();
      placeAt(bounds.left, bounds.bottom + 6, bounds.top - 6, panel.offsetWidth, panel.offsetHeight);
    };
    placeAtRow();
    if (!touchPinned) return;
    window.addEventListener("scroll", placeAtRow, true);
    window.addEventListener("resize", placeAtRow);
    return () => {
      window.removeEventListener("scroll", placeAtRow, true);
      window.removeEventListener("resize", placeAtRow);
    };
  }, [inLobby, open, preview, touchPinned]);

  useEffect(() => {
    if (!open) return;
    const closeInfo = () => {
      setVisibility(null);
      rowPreview?.dismiss();
    };
    function dismissOutside(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const anchor = touchPinned ? trigger.current?.closest("tr") : trigger.current;
      if (!anchor?.contains(target) && !overlay.current?.contains(target)) closeInfo();
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeInfo();
    }
    if (!rowPreview || touchPinned) document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    if (!touchPinned) {
      window.addEventListener("scroll", closeInfo, true);
      window.addEventListener("resize", closeInfo);
    }
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
      window.removeEventListener("scroll", closeInfo, true);
      window.removeEventListener("resize", closeInfo);
    };
  }, [open, rowPreview, touchPinned]);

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
        <button
          type="button"
          ref={trigger}
          className={`grid min-w-0 gap-0.5 rounded border-0 bg-transparent p-0 text-left ${rowPreview ? "min-h-8 cursor-help" : "cursor-pointer"}`}
          aria-describedby={open ? id : undefined}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onPointerEnter={(event) => {
            if (!rowPreview && event.pointerType === "mouse") setVisibility((current) => current ?? "preview");
          }}
          onPointerLeave={(event) => {
            if (!rowPreview && event.pointerType === "mouse" && !event.currentTarget.matches(":focus-visible")) {
              setVisibility((current) => current === "preview" ? null : current);
            }
          }}
          onFocus={(event) => {
            if (!rowPreview && event.currentTarget.matches(":focus-visible")) setVisibility((current) => current ?? "preview");
          }}
          onBlur={rowPreview ? undefined : () => setVisibility(null)}
          onClick={rowPreview ? undefined : () => setVisibility((current) => current === "pinned" ? null : "pinned")}
        >
          <span className={`flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink ${rowPreview ? "" : "sm:text-base"}`}>
            <span className={rowPreview ? "min-w-0 wrap-anywhere" : "truncate"}>{props.name}</span>
            <Info size={14} className="shrink-0 text-muted" aria-hidden="true" />
            <span className="sr-only"> · {roomLobbyText[language].roomInfo}</span>
          </span>
          {!rowPreview && <span className="text-xs text-muted">
            {roomLabels.status[status]}{playerCount && <> <span aria-hidden="true">·</span> {playerCount}</>}
          </span>}
        </button>
      </div>
      {open && createPortal(
        <div
          ref={overlay}
          id={id}
          role="tooltip"
          className={`fixed z-[9999] w-52 max-w-[calc(100vw-1rem)] space-y-2 rounded-lg border border-line/70 bg-paper p-3 shadow-xl ${touchPinned ? "pointer-events-auto" : "pointer-events-none"}`}
          onPointerUp={touchPinned ? (event) => event.stopPropagation() : undefined}
          onClick={touchPinned ? (event) => {
            event.stopPropagation();
            rowPreview?.dismiss();
          } : undefined}
        >
          <RoomInfoDetails {...props} />
        </div>,
        document.body,
      )}
    </>
  );
}
