import { roomLobbyText } from '../i18n/roomLobbyText'
import type { Language } from '../i18n/translations'

export function RoomSeatReadiness({ isReady, language }: { isReady: boolean; language: Language }) {
  const labels = roomLobbyText[language]
  const color = isReady ? 'border-positive-line bg-positive-surface text-positive'
    : 'border-danger-fill/35 bg-danger-fill/10 text-danger-red'

  return <span data-seat-ready={isReady} className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${color}`}>
    {isReady ? labels.ready : labels.notReady}
  </span>
}
