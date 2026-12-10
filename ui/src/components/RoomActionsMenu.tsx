import { LogOut, Menu, Settings2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RoomInfoDetails, type RoomInfoProps } from "./RoomInfo";

export function RoomActionsMenu({ info, t, disabled, onSettings, onEndEarly, onLeave }: {
  info?: RoomInfoProps;
  t: (key: "openMenu" | "closeMenu" | "settings" | "leave" | "endEarly") => string;
  disabled?: boolean;
  onSettings?: () => void;
  onEndEarly?: () => void;
  onLeave: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);
  const open = top !== null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setTop(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTop(null);
        trigger.current?.focus();
      }
    };
    function reposition() {
      const bottom = trigger.current?.closest("header")?.getBoundingClientRect().bottom;
      setTop(bottom !== undefined && bottom > 0 ? bottom : null);
    }
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const runAction = (action: () => void) => {
    setTop(null);
    action();
  };
  const actionClass = "flex cursor-pointer items-center gap-3 rounded-lg min-h-11 px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-raised/30 hover:text-ink disabled:opacity-50";
  return (
    <>
      <button ref={trigger} type="button" className="flex size-11 cursor-pointer items-center justify-center text-muted hover:text-ink"
        aria-label={t(open ? "closeMenu" : "openMenu")} aria-expanded={open}
        onClick={() => setTop(open ? null : trigger.current?.closest("header")?.getBoundingClientRect().bottom ?? null)}>
        {open ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
      </button>
      {open && createPortal(
        <div ref={panel} className="fixed inset-x-0 z-[9998] flex flex-col gap-1 overflow-y-auto overscroll-contain border-b border-line/50 bg-paper/95 px-4 py-3 backdrop-blur-sm sm:hidden" style={{ top, maxHeight: `calc(100dvh - ${top}px)` }}>
          {info && (
            <div className="mb-1 space-y-1.5 border-b border-line/50 px-3 py-2">
              <RoomInfoDetails {...info} />
            </div>
          )}
          {onSettings && (
            <button type="button" className={actionClass} disabled={disabled} onClick={() => runAction(onSettings)}>
              <Settings2 size={14} aria-hidden="true" />{t("settings")}
            </button>
          )}
          {onEndEarly && (
            <button type="button" className={actionClass} aria-haspopup="dialog" disabled={disabled} onClick={() => runAction(onEndEarly)}>
              {t("endEarly")}
            </button>
          )}
          <button type="button" className={actionClass} disabled={disabled} onClick={() => runAction(onLeave)}>
            <LogOut size={14} aria-hidden="true" />{t("leave")}
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
