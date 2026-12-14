import { Ellipsis, Flag, LogOut, Settings2, Shuffle, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export type RoomActions = {
  t: (key: "more" | "settings" | "shuffleSeats" | "leave" | "endEarly") => string;
  disabled?: boolean;
  onSettings?: () => void;
  onShuffleSeats?: () => void;
  shuffleSeatsDisabled?: boolean;
  onEndEarly?: () => void;
  endEarlyDisabled?: boolean;
  onLeave: () => void;
};

export const desktopRoomActionClass = "hidden min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 text-sm text-muted hover:enabled:bg-raised hover:enabled:text-ink disabled:opacity-50 sm:inline-flex";

type ResourceAction = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
};

export function RoomActionsMenu({ t, disabled, onSettings, onShuffleSeats, shuffleSeatsDisabled, onEndEarly, endEarlyDisabled, onLeave, resource }: RoomActions & {
  resource: ResourceAction;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function runAction(action: () => void) {
    close();
    action();
  }

  const actionClass = "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:enabled:bg-raised disabled:opacity-50";
  const ResourceIcon = resource.icon;

  return (
    <div
      ref={menu}
      className="relative sm:hidden"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        close();
      }}
    >
      <button ref={trigger} type="button"
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-2.5 text-sm font-medium text-ink hover:bg-raised"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen((wasOpen) => !wasOpen)}>
        <Ellipsis size={16} aria-hidden="true" />{t("more")}
      </button>
      <div id={id} hidden={!open}
        className="absolute right-0 top-full z-10 mt-2 w-52 max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-paper p-1.5 shadow-xl">
        <button type="button" className={actionClass} aria-haspopup="dialog" onClick={() => runAction(resource.onSelect)}>
          <ResourceIcon size={16} aria-hidden="true" />{resource.label}
        </button>
        {onSettings && (
          <button type="button" className={actionClass} aria-haspopup="dialog" disabled={disabled} onClick={() => runAction(onSettings)}>
            <Settings2 size={16} aria-hidden="true" />{t("settings")}
          </button>
        )}
        {onShuffleSeats && (
          <button type="button" className={actionClass} disabled={disabled || shuffleSeatsDisabled} onClick={() => runAction(onShuffleSeats)}>
            <Shuffle size={16} aria-hidden="true" />{t("shuffleSeats")}
          </button>
        )}
        {onEndEarly && (
          <button type="button" className={actionClass} aria-haspopup="dialog" disabled={disabled || endEarlyDisabled}
            onClick={() => runAction(onEndEarly)}>
            <Flag size={16} aria-hidden="true" />{t("endEarly")}
          </button>
        )}
        <button type="button" className={actionClass} aria-haspopup="dialog" disabled={disabled} onClick={() => runAction(onLeave)}>
          <LogOut size={16} aria-hidden="true" />{t("leave")}
        </button>
      </div>
    </div>
  );
}
