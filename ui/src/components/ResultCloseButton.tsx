import { X } from 'lucide-react'

export function ResultCloseButton({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-10 shrink-0 place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-raised hover:text-ink"
      onClick={onClose}
    >
      <X size={18} aria-hidden="true" />
    </button>
  )
}
