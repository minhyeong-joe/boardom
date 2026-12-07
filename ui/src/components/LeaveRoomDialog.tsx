import { useEffect, useId, useRef } from "react";

export function LeaveRoomDialog({ message, leaveLabel, cancelLabel, disabled, isPending, onClose, onConfirm }: {
  message: string;
  leaveLabel: string;
  cancelLabel: string;
  disabled?: boolean;
  isPending: () => boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const messageId = useId();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={messageId}
      className="m-auto w-72 max-w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      onCancel={(event) => {
        event.preventDefault();
        if (!isPending()) onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        <p id={messageId} className="m-0 text-center text-sm font-medium">{message}</p>
        <div className="flex gap-3">
          <button type="button" disabled={disabled} onClick={onConfirm}
            className="flex-1 cursor-pointer rounded-lg border-0 bg-danger-fill px-2 py-2 text-sm font-medium text-white transition-colors hover:bg-danger-fill-hover disabled:opacity-50">
            {leaveLabel}
          </button>
          <button type="button" autoFocus onClick={() => { if (!isPending()) onClose(); }}
            className="flex-1 cursor-pointer rounded-lg border-0 bg-raised px-2 py-2 text-sm font-medium text-ink transition-colors hover:bg-interactive">
            {cancelLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
