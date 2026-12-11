import { DoorOpen, Eye, EyeOff, Info, Languages, ListOrdered, Lock, LockOpen, Trophy, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { createPortal } from "react-dom";

export type RoomInfoProps = {
  name: string;
  host?: string;
  isPrivate?: boolean;
  settings?: {
    allowSpectators: boolean;
    firstPlayerLabel: string;
    language?: { label: string; name: string; code: string };
    maxScore?: { label: string; value: number };
  };
  t: (key: "host" | "private" | "public" | "firstPlayerMode" | "spectatorsAllowed" | "spectatorsNotAllowed") => string;
};

export function RoomInfoDetails({ name, host, isPrivate, settings, t }: RoomInfoProps) {
  const AccessIcon = isPrivate ? Lock : LockOpen;
  const SpectatorIcon = settings?.allowSpectators ? Eye : EyeOff;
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
          <div className="flex items-center gap-2 text-xs text-muted">
            <ListOrdered size={14} className="shrink-0" aria-hidden="true" />
            <span>{t("firstPlayerMode")} · {settings.firstPlayerLabel}</span>
          </div>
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
  return (
    <>
      <div
        className="flex min-w-0 cursor-default select-none items-center gap-1.5 text-sm text-muted"
        tabIndex={0}
        aria-describedby={position ? id : undefined}
        onMouseEnter={(event) => show(event.currentTarget)}
        onMouseLeave={(event) => { if (document.activeElement !== event.currentTarget) setPosition(null); }}
        onFocus={(event) => show(event.currentTarget)}
        onBlur={() => setPosition(null)}
        onKeyDown={(event) => { if (event.key === "Escape") setPosition(null); }}
      >
        <DoorOpen size={14} className="shrink-0" aria-hidden="true" />
        <span className="max-w-32 truncate font-medium text-ink/90">{props.name}</span>
        <Info size={14} className="shrink-0" aria-hidden="true" />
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
