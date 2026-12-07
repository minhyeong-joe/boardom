import { Check, X } from "lucide-react";

export function RoomReadyButton({ ready, readyLabel, cancelLabel, disabled, onToggle }: {
  ready?: boolean;
  readyLabel: string;
  cancelLabel: string;
  disabled?: boolean;
  onToggle?: () => void;
}) {
  const Icon = ready ? X : Check;
  return (
    <button type="button" aria-pressed={!!ready} disabled={disabled} onClick={onToggle}
      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-5 py-1.5 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        ready
          ? "border-rose-600/70 bg-rose-700/80 hover:bg-rose-700"
          : "border-emerald-500/70 bg-action-green hover:bg-action-green-hover"
      }`}>
      <Icon size={12} aria-hidden="true" />
      {ready ? cancelLabel : readyLabel}
    </button>
  );
}
