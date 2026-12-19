import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent, type RefObject } from 'react'
import type { getAvatar } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { translateRoom } from '../i18n/roomText'
import { translations, type Language } from '../i18n/translations'
import { GamePieceDetailsDialog } from './GamePieceDetailsDialog'

function positionPreview(panel: HTMLElement, x: number, y: number) {
  const margin = 8
  const gap = 14
  const { offsetWidth: width, offsetHeight: height } = panel
  const right = x + gap
  const below = y + gap
  const left = right + width <= window.innerWidth - margin ? right : x - gap - width
  const top = below + height <= window.innerHeight - margin ? below : y - gap - height
  panel.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`
  panel.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`
}

export function useAvatarPreview({ avatar, language, container, decorative = false }: {
  avatar: ReturnType<typeof getAvatar>
  language: Language
  container?: RefObject<HTMLElement | null>
  decorative?: boolean
}) {
  const previewId = useId()
  const hoverPreview = useRef<HTMLSpanElement>(null)
  const hoverEvents = useRef<AbortController>(undefined)
  const [fullViewOpen, setFullViewOpen] = useState(false)
  const achievement = avatar.achievement && avatarText[language][avatar.achievement]

  useEffect(() => () => hoverEvents.current?.abort(), [])

  function dismiss() {
    hoverEvents.current?.abort()
    const panel = hoverPreview.current
    if (panel?.matches(':popover-open')) panel.hidePopover()
  }

  function showPreview(x: number, y: number) {
    const panel = hoverPreview.current
    if (!panel || fullViewOpen) return
    if (!panel.matches(':popover-open')) {
      panel.showPopover()
      hoverEvents.current?.abort()
      const events = new AbortController()
      hoverEvents.current = events
      window.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        dismiss()
      }, { capture: true, signal: events.signal })
    }
    positionPreview(panel, x, y)
  }

  const hover = {
    onPointerEnter(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== 'touch') showPreview(event.clientX, event.clientY)
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const panel = hoverPreview.current
      if (event.pointerType !== 'touch' && panel?.matches(':popover-open')) {
        positionPreview(panel, event.clientX, event.clientY)
      }
    },
    onPointerLeave: dismiss,
  }
  const focus = {
    onFocus(event: FocusEvent<HTMLElement>) {
      if (!(event.target instanceof HTMLElement) || !event.target.matches(':focus-visible')) return
      const { right, top } = event.currentTarget.getBoundingClientRect()
      showPreview(right, top)
    },
    onBlur: dismiss,
  }
  const artwork = (
    <>
      <img src={avatar.image} alt="" width={320} height={320} loading="lazy" className="block aspect-square w-full rounded-lg object-contain" />
      {achievement && <span className="text-center text-sm leading-snug wrap-anywhere text-ink">{achievement.requirement}</span>}
    </>
  )

  const content = (
    <>
      <span ref={hoverPreview} id={previewId} role={achievement && !decorative ? 'tooltip' : undefined}
        aria-hidden={decorative || undefined} popover="manual"
        className="pointer-events-none fixed inset-auto m-0 w-[min(16rem,calc(100vw-1rem),60dvh)] rounded-xl border border-line bg-paper px-2.5 py-1 text-ink shadow-lg open:grid open:gap-1 [&>img]:h-auto">
        {artwork}
      </span>
      {fullViewOpen && (
        <GamePieceDetailsDialog title={translations[language].avatar} hideTitle closeLabel={translateRoom(language, 'close')} container={container}
          onClose={() => setFullViewOpen(false)}>
          <div className="mx-auto mt-2 grid w-full max-w-[min(20rem,55dvh)] gap-3">{artwork}</div>
        </GamePieceDetailsDialog>
      )}
    </>
  )
  return { hover, focus, descriptionId: achievement ? previewId : undefined, dismiss, content, open: () => {
    dismiss()
    setFullViewOpen(true)
  } }
}

