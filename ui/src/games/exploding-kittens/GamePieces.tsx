import { ArrowDown, ArrowUp, GripVertical, Hourglass, Search, Target } from 'lucide-react'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import back from '../../assets/exploding-kittens/cards/card-back.png'
import { GameAssetDetails } from '../../components/GameAssetDetails'
import { GamePieceDetailsDialog } from '../../components/GamePieceDetailsDialog'
import { MemberAvatar } from '../../components/MemberAvatar'
import { isRoomChatFocused } from '../../components/roomChatFocus'
import { useTouchInspection } from '../../components/useTouchInspection'
import { LanguageContext } from '../../i18n/languageContext'
import { translateRoom } from '../../i18n/roomText'
import { representativeCards, type Card, type CardKind } from './cards'
import type { CardText } from './i18n'

export function CardFace({ card, lazy = false }: { card?: Card; lazy?: boolean }) {
  return <img className="ek-face" src={card?.image ?? back} alt="" draggable={false} loading={lazy ? 'lazy' : undefined} />
}

export function InspectableCard({ card, text, selected, onSelect, lazy, count = 1, selectedCount = 0, reaction, drawn, faceOnly, inspectOnMouse = true }: {
  card: Card; text: CardText; selected?: boolean; onSelect?: () => void; lazy?: boolean
  count?: number; selectedCount?: number; reaction?: string; drawn?: boolean; faceOnly?: boolean; inspectOnMouse?: boolean
}) {
  const language = useContext(LanguageContext)
  const touchInspection = useTouchInspection()
  const pointer = useRef<string>(undefined)
  const face = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const name = text.cards[card.kind]
  const label = count > 1 ? `${name} · ${text.selected(selectedCount, count)}` : name
  const details = <span className="ek-card-details"><CardFace card={card} /><span>{text.effects[card.kind]}</span></span>

  useEffect(() => {
    if (drawn && !document.hidden) face.current?.closest('.ek-card')?.scrollIntoView({ block: 'nearest' })
  }, [drawn])

  function activate() {
    const usingTouch = pointer.current === undefined ? touchInspection : pointer.current === 'touch'
    pointer.current = undefined
    if (usingTouch || (!onSelect && inspectOnMouse)) setOpen(true)
    else onSelect?.()
  }

  return (
    <>
      <GameAssetDetails language={language} label={label} details={details} size="large"
        wrapperClassName={faceOnly ? 'ek-face-inspector' : 'ek-card'}
        wrapperAttributes={{
          'data-selected': selected ? 'true' : undefined, 'data-reacting': reaction ? 'true' : undefined,
          'data-newly-drawn': drawn ? 'true' : undefined,
          onPointerDown: event => { pointer.current = event.pointerType },
          onPointerCancel: () => { pointer.current = undefined },
        }}
        onActivate={activate} activationAttributes={{ 'aria-pressed': selected }}>
        <span className="ek-card-content" ref={face}>
          <CardFace card={card} lazy={lazy} />
          {count > 1 && <span className="ek-card-count" aria-hidden="true">×{count}</span>}
          {!faceOnly && <span>{name}</span>}
          {count > 1 && selectedCount > 0 && <small>{text.selected(selectedCount, count)}</small>}
          {reaction && <strong className="ek-react-label">{reaction}</strong>}
        </span>
      </GameAssetDetails>
      {open && <GamePieceDetailsDialog title={name} closeLabel={translateRoom(language, 'close')} onClose={() => setOpen(false)}>
        {details}
        {onSelect && <button className="primary-button mt-3" type="button" onClick={() => {
          setOpen(false)
          onSelect()
        }}>{reaction ?? text.select}</button>}
      </GamePieceDetailsDialog>}
    </>
  )
}

export function NamedCardPicker({ text, selected, onSelect }: {
  text: CardText; selected?: CardKind; onSelect: (kind: CardKind) => void
}) {
  return <div className="ek-named-cards">
    <strong>{text.request}</strong>
    <p className="ek-picker-note">{text.requestNote}</p>
    <div className="ek-discards" aria-label={text.request}>
      {representativeCards.filter(card => card.kind !== 'kitten').map(card => (
        <InspectableCard key={card.kind} card={card} text={text} selected={selected === card.kind} onSelect={() => onSelect(card.kind)} lazy />
      ))}
    </div>
  </div>
}

export function PlayerSeat({ name, avatar, count, active, detail, pending, selected, targeted, onSelect, onOpenProfile, text, seat }: {
  name: string; avatar: string; count?: number; active?: boolean; detail?: ReactNode; seat: number
  pending?: string; selected?: boolean; targeted?: boolean; onSelect?: () => void; onOpenProfile?: () => void; text: CardText
}) {
  const status = detail ?? (count === undefined ? undefined : text.cardCount(count))
  const marker = pending && <span className="ek-seat-pending">
    <Hourglass size={12} aria-hidden="true" />{pending}
  </span>
  return (
    <div className="ek-seat" data-card-location={`seat-${seat}`} data-active={active} data-targeting={!!onSelect}
      data-selected={selected} data-targeted={targeted || undefined}>
      {onSelect ? (
        <button type="button" className="ek-target" aria-pressed={selected} onClick={onSelect}>
          <MemberAvatar avatarId={avatar} size={56} previewName={name} hoverOnly />
          <span className="ek-seat-name">{name}</span>
          {status && <span className="ek-seat-count">{status}</span>}
          {marker}
          <Target size={15} aria-hidden="true" />
        </button>
      ) : <>
        <MemberAvatar avatarId={avatar} size={56} previewName={name} />
        {onOpenProfile
          ? <button type="button" className="ek-seat-name cursor-pointer rounded-sm hover:underline" onClick={onOpenProfile}>{name}</button>
          : <span className="ek-seat-name">{name}</span>}
        {status && <span className="ek-seat-count">{status}</span>}
        {marker}
      </>}
    </div>
  )
}

export function ChoiceArea({ title, children, focus = true }: { title: string; children: ReactNode; focus?: boolean }) {
  const area = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!focus || isRoomChatFocused()) return
    heading.current?.focus()
    area.current?.scrollIntoView({ block: 'nearest' })
  }, [focus])
  return <section ref={area} className="ek-choice scroll-mb-20" aria-label={title}>
    <h2 ref={heading} tabIndex={-1}>{title}</h2>
    {children}
  </section>
}

export function DiscardPicker({ cards, text, onChoose }: {
  cards: Card[]; text: CardText; onChoose: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const visible = cards.filter(card => text.cards[card.kind].toLowerCase().includes(query.trim().toLowerCase()))
  return <ChoiceArea title={text.discard}>
    <div className="ek-row ek-search">
      <label><Search size={17} aria-hidden="true" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={text.search} aria-label={text.search} />
      </label>
      <span>{text.recentFirst} · {text.cardCount(visible.length)}</span>
    </div>
    <div className="ek-discards" tabIndex={0} aria-label={text.discard}>
      {visible.length ? visible.map(card => (
        <InspectableCard key={card.id} card={card} text={text} selected={selected === card.id} onSelect={() => setSelected(card.id)} lazy />
      )) : <p>{text.noMatches}</p>}
    </div>
    <div className="ek-row ek-confirm-row">
      {cards.filter(card => card.id === selected).map(card => <span key={card.id}>{text.cards[card.kind]}</span>)}
      <button className="primary-button" type="button" disabled={!selected} onClick={() => onChoose(selected)}>{text.take}</button>
    </div>
  </ChoiceArea>
}

export function ReinsertKitten({ card, count, text, onChoose }: {
  card: Card; count: number; text: CardText; onChoose: (slot: number) => void
}) {
  const [depth, setDepth] = useState('1')
  const position = Number(depth)
  const bottom = count + 1
  const valid = depth.trim() !== '' && Number.isInteger(position) && position >= 1 && position <= bottom
  return <ChoiceArea title={text.insert}>
    <p>{text.insertHint}</p>
    <div className="ek-insert">
      <InspectableCard card={card} text={text} faceOnly />
      <div>
        <div className="ek-row">
          <button className="secondary-button" type="button" onClick={() => setDepth('1')}>{text.top}</button>
          <button className="secondary-button" type="button" onClick={() => setDepth(String(bottom))}>{text.bottom}</button>
        </div>
        <label className="ek-depth">
          {text.position}
          <input type="number" min="1" max={bottom} step="1" value={depth} onChange={event => setDepth(event.target.value)} />
        </label>
        <input className="ek-range" type="range" min="1" max={bottom} step="1" value={valid ? position : 1}
          aria-label={text.position} aria-valuetext={text.ordinal(valid ? position : 1)} onChange={event => setDepth(event.target.value)} />
        <div className="ek-depth-labels" aria-hidden="true">
          <span>{text.top} · {text.ordinal(1)}</span><span>{text.ordinal(bottom)} · {text.bottom}</span>
        </div>
      </div>
    </div>
    <button className="primary-button" type="button" disabled={!valid} onClick={() => onChoose(position)}>{text.insert}</button>
  </ChoiceArea>
}

export function FutureOrder({ cards, text, onConfirm }: {
  cards: Card[]; text: CardText; onConfirm: (cards: Card[]) => void
}) {
  const [order, setOrder] = useState(cards)
  const dragged = useRef<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  function move(index: number, destination: number) {
    setOrder(current => {
      if (!Number.isInteger(destination) || destination < 0 || destination >= current.length || index === destination) return current
      const next = [...current]
      const [card] = next.splice(index, 1)
      next.splice(destination, 0, card)
      return next
    })
  }
  function finish(destination: number | null) {
    if (dragged.current !== null && destination !== null) move(dragged.current, destination)
    dragged.current = null
    setDropTarget(null)
  }
  function hoveredIndex(x: number, y: number) {
    const tile = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-future-index]')
    return tile ? Number(tile.dataset.futureIndex) : null
  }
  return <ChoiceArea title={text.cards.alter}>
    <ol className="ek-future">
      {order.map((card, index) => (
        <li key={card.id} data-future-index={index} data-drop-target={dropTarget === index} draggable
          onDragStart={event => {
            dragged.current = index
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', card.id)
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          }}
          onDragOver={event => {
            if (dragged.current === null) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDropTarget(index)
          }}
          onDrop={event => { event.preventDefault(); finish(index) }}
          onDragEnd={() => finish(null)}>
          <strong>{index + 1}{index === 0 ? ` · ${text.top}` : ''}</strong>
          <InspectableCard card={card} text={text} faceOnly />
          <span>{text.cards[card.kind]}</span>
          <div className="ek-row ek-future-tools">
            <button type="button" className="ek-icon" aria-label={`${text.up}: ${text.cards[card.kind]}`} disabled={index === 0}
              onClick={() => move(index, index - 1)}><ArrowUp size={18} /></button>
            <button type="button" className="ek-icon" aria-label={`${text.down}: ${text.cards[card.kind]}`} disabled={index === order.length - 1}
              onClick={() => move(index, index + 1)}><ArrowDown size={18} /></button>
            <span className="ek-grip" aria-hidden="true" title={text.drag}
              onPointerDown={event => {
                if (event.pointerType === 'mouse') return
                dragged.current = index
                event.currentTarget.setPointerCapture(event.pointerId)
                setDropTarget(index)
              }}
              onPointerMove={event => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) setDropTarget(hoveredIndex(event.clientX, event.clientY))
              }}
              onPointerUp={event => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) finish(hoveredIndex(event.clientX, event.clientY))
              }}
              onPointerCancel={() => finish(null)}><GripVertical size={17} /></span>
          </div>
        </li>
      ))}
    </ol>
    <button className="primary-button" type="button" onClick={() => onConfirm(order)}>{text.resolve}</button>
  </ChoiceArea>
}
