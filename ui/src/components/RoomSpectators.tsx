import { Eye, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import { ModalDialog } from "./ModalDialog";
import { MemberAvatar } from "./MemberAvatar";

export function RoomSpectators({ spectators, label, closeLabel, myPlayerId, onOpenProfile, idleIndicator }: {
  spectators?: (RoomMemberIdentity & { isIdle?: boolean })[];
  label: string;
  closeLabel: string;
  myPlayerId: string | null;
  onOpenProfile: (userId: string) => void;
  idleIndicator?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  if (!spectators) return null;

  const count = (
    <>
      <Eye size={16} aria-hidden="true" />
      <span aria-hidden="true">{spectators.length}</span>
    </>
  );
  const title = `${label}: ${spectators.length}`;

  return spectators.length ? (
    <>
      <button type="button" aria-label={title} aria-haspopup="dialog" onClick={() => setOpen(true)}
        className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm text-muted hover:bg-raised">
        {count}
      </button>
      {open && (
        <ModalDialog titleId={titleId} onClose={() => setOpen(false)}
          className="room-ui m-auto w-80 max-w-[calc(100%-2rem)] rounded-xl border border-line bg-paper p-4 text-ink shadow-xl backdrop:bg-black/65">
          <div className="flex items-center justify-between gap-2">
            <h2 id={titleId} className="font-semibold">{title}</h2>
            <button type="button" aria-label={closeLabel} autoFocus onClick={() => setOpen(false)}
              className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-raised">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-1">
            {spectators.map((viewer) => (
              <li
                key={viewer.userId}
                className="flex items-center gap-2 px-1 py-0.5 wrap-anywhere"
              >
                {viewer.userId === myPlayerId ? (
                  <>
                    <MemberAvatar
                      avatarId={viewer.avatarId}
                      size={20}
                    />
                    {viewer.displayName}
                  </>
                ) : (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setOpen(false);
                      onOpenProfile(viewer.userId);
                    }}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded text-left hover:underline"
                  >
                    <MemberAvatar
                      avatarId={viewer.avatarId}
                      size={20}
                    />
                    {viewer.displayName}
                  </button>
                )}
                {viewer.isIdle && idleIndicator}
              </li>
            ))}
          </ul>
        </ModalDialog>
      )}
    </>
  ) : (
    <div role="group" aria-label={title} className="flex items-center gap-1.5 px-2 text-sm text-muted">{count}</div>
  );
}
