export function NotificationBadge({ count, className = '' }: { count: number; className?: string }) {
  if (!count) return null
  return (
    <span aria-hidden="true" className={`inline-grid min-h-5 min-w-5 shrink-0 place-items-center rounded-full bg-danger-fill px-1 text-[0.68rem] leading-none font-bold whitespace-nowrap text-white ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}
