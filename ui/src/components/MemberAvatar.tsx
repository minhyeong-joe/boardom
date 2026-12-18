import { useContext, useEffect, useId, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { getAvatar } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { LanguageContext } from '../i18n/languageContext'
import { translateRoom } from '../i18n/roomText'
import { translations } from '../i18n/translations'
import { GameAssetDetails } from './GameAssetDetails'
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

export function MemberAvatar({ avatarId, size = 32, previewName, previewContainer, hoverOnly = false }: {
  avatarId?: string
  size?: number
  previewName?: string
  previewContainer?: RefObject<HTMLElement | null>
  hoverOnly?: boolean
}) {
  const avatar = getAvatar(avatarId)
  const language = useContext(LanguageContext)
  const previewId = useId()
  const hoverPreview = useRef<HTMLSpanElement>(null)
  const hoverEvents = useRef<AbortController>(undefined)
  const touchPress = useRef(false)
  const [fullViewOpen, setFullViewOpen] = useState(false)
  const achievement = avatar.achievement && avatarText[language][avatar.achievement]

  useEffect(() => () => hoverEvents.current?.abort(), [])

  function hidePreview() {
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
        hidePreview()
      }, { capture: true, signal: events.signal })
    }
    positionPreview(panel, x, y)
  }

  function beginHover(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch') showPreview(event.clientX, event.clientY)
  }

  function followPointer(event: PointerEvent<HTMLElement>) {
    const panel = hoverPreview.current
    if (event.pointerType !== 'touch' && panel?.matches(':popover-open')) {
      positionPreview(panel, event.clientX, event.clientY)
    }
  }

  const image = (
    <img
      src={avatar.image}
      alt=""
      width={size}
      height={size}
      data-avatar-id={avatar.id}
      className="block shrink-0 rounded-full object-cover"
    />
  )
  if (previewName !== undefined) {
    const messages = translations[language]
    const artwork = (
      <>
        <img src={avatar.image} alt="" width={320} height={320} className="block aspect-square w-full rounded-lg object-contain" />
        {achievement && <span className="text-center text-sm leading-snug wrap-anywhere text-ink">{achievement.requirement}</span>}
      </>
    )
    const hoverHandlers = { onPointerEnter: beginHover, onPointerMove: followPointer, onPointerLeave: hidePreview }
    return (
      <>
        {hoverOnly ? <span className="inline-flex shrink-0" {...hoverHandlers}>{image}</span> : (
          <button type="button" aria-label={messages.avatarPreview(previewName)} aria-haspopup="dialog"
            aria-describedby={achievement ? previewId : undefined} {...hoverHandlers}
            onFocus={(event) => {
              if (!event.currentTarget.matches(':focus-visible')) return
              const { right, top } = event.currentTarget.getBoundingClientRect()
              showPreview(right, top)
            }}
            onBlur={hidePreview}
            onPointerDown={(event) => {
              touchPress.current = event.pointerType === 'touch'
              if (touchPress.current) hidePreview()
            }}
            onClick={(event) => {
              if (event.detail === 0 || touchPress.current) {
                hidePreview()
                setFullViewOpen(true)
              }
              touchPress.current = false
            }}
            className="inline-flex shrink-0 cursor-zoom-in rounded-full border-0 bg-transparent p-0 hover:ring-2 hover:ring-focus-blue/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue">
            {image}
          </button>
        )}
        <span ref={hoverPreview} id={previewId} role={achievement && !hoverOnly ? 'tooltip' : undefined} aria-hidden={hoverOnly || undefined} popover="manual"
          className="pointer-events-none fixed inset-auto m-0 w-[min(16rem,calc(100vw-1rem),60dvh)] rounded-xl border border-line bg-paper px-2.5 py-1 text-ink shadow-lg open:grid open:gap-1 [&>img]:h-auto">
          {artwork}
        </span>
        {fullViewOpen && (
          <GamePieceDetailsDialog title={messages.avatar} hideTitle closeLabel={translateRoom(language, 'close')} container={previewContainer}
            onClose={() => setFullViewOpen(false)}>
            <div className="mx-auto mt-2 grid w-full max-w-[min(20rem,55dvh)] gap-3">{artwork}</div>
          </GamePieceDetailsDialog>
        )}
      </>
    )
  }
  if (!achievement) return image
  return (
    <GameAssetDetails passive language={language} label={achievement.earned}>
      {image}
    </GameAssetDetails>
  )
}
