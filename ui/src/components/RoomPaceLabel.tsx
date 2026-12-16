import { AlarmClock, Coffee, Rabbit, Turtle } from 'lucide-react'
import { roomPaceText, type RoomPace } from '../i18n/roomPaceText'
import type { Language } from '../i18n/translations'

const paceIcons = { chill: Coffee, slow: Turtle, fast: Rabbit, timed: AlarmClock }

export function RoomPaceLabel({ pace, language }: {
  pace: RoomPace
  language: Language
}) {
  const Icon = paceIcons[pace]
  const text = roomPaceText[language]

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon size={20} className="shrink-0" aria-hidden="true" />
      <span>{text[pace]}</span>
    </span>
  )
}
