import { toast } from 'sonner'

export function roomToast(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
  // Use a deadline so hovering over the toast stack doesn't pause room notifications.
  const id = toast[type](message, {
    position: 'top-right',
    duration: Infinity,
    onDismiss: () => clearTimeout(timeout),
  })
  const timeout = setTimeout(() => toast.dismiss(id), 2_000)
}
