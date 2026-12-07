import { RotateCcw } from 'lucide-react'

export function ReturnToRoomButton({ label, onClick, className, iconSize = 16, iconClassName, disabled, autoFocus }: {
  label: string
  onClick: () => void
  className: string
  iconSize?: number
  iconClassName?: string
  disabled?: boolean
  autoFocus?: boolean
}) {
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled} autoFocus={autoFocus}>
      <RotateCcw size={iconSize} aria-hidden="true" className={iconClassName} /> {label}
    </button>
  )
}
