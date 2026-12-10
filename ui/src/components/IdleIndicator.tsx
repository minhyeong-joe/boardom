export function IdleIndicator({ label }: { label: string }) {
  return (
    <span className="idle-indicator" title={label}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="idle-indicator-dots">
        <span>.</span><span>.</span><span>.</span>
      </span>
    </span>
  )
}
