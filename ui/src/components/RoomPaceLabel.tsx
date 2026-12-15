import { Coffee, Rabbit, Turtle } from 'lucide-react'
import { roomPaceText, type RoomPace } from '../i18n/roomPaceText'
import type { Language } from '../i18n/translations'

const paceIcons = { chill: Coffee, slow: Turtle, fast: Rabbit }

export function RoomPaceLabel({ pace, language, showLabel = false }: {
  pace: RoomPace
  language: Language
  showLabel?: boolean
}) {
  const Icon = paceIcons[pace]
  const text = roomPaceText[language]

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon size={14} className="shrink-0" aria-hidden="true" />
      <span>{showLabel && `${text.label} · `}{text[pace]}</span>
    </span>
  )
}
