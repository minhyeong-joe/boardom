import { ArrowLeft, X, type LucideIcon } from 'lucide-react'
import { Suspense, useId, useState, type MouseEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ModalDialog } from './ModalDialog'

type Resource = {
  id: string
  label: string
  icon: LucideIcon
  content: ReactNode
}

export type GameLobbyHeader = {
  backTo: string
  backLabel: string
  gameTitle: string
  lobbyTitle: string
  banner?: string
  imagePosition?: string
}

function followDialogAnchor(event: MouseEvent<HTMLDivElement>) {
  if (!(event.target instanceof Element)) return
  const anchor = event.target.closest('a[href^="#"]')
  const id = anchor?.getAttribute('href')?.slice(1)
  if (!id) return

  event.preventDefault()
  const target = event.currentTarget.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
  if (!target) return
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', inline: 'nearest' })
}

export function GameResourceBar({ resources, closeLabel, loadingLabel, lobby, dialogClassName = '' }: {
  resources: Resource[]
  closeLabel: string
  loadingLabel: string
  lobby?: GameLobbyHeader
  dialogClassName?: string
}) {
  const titleId = useId()
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = resources.find((resource) => resource.id === activeId)
  const close = () => setActiveId(null)

  return (
    <>
      <nav className={lobby
        ? 'mb-4 flex flex-wrap items-center justify-between gap-3'
        : 'flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-b border-line/50 bg-paper/90 px-4 py-2 text-xs text-muted'}>
        {lobby && (
          <Link className="game-back-link" to={lobby.backTo}>
            <ArrowLeft size={18} aria-hidden="true" />{lobby.backLabel}
          </Link>
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-x-3 gap-y-2">
          {resources.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={lobby
                ? 'game-back-link cursor-pointer'
                : 'inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-inherit hover:text-ink'}
              aria-haspopup="dialog"
              onClick={() => setActiveId(id)}
            >
              <Icon size={lobby ? 18 : 14} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </nav>
      {lobby && (
        <header className="relative isolate overflow-hidden rounded-2xl bg-[#101f31] px-5 py-7 text-white sm:px-9 sm:py-10">
          {lobby.banner && <img src={lobby.banner} alt="" className={`absolute inset-0 -z-20 size-full object-cover ${lobby.imagePosition ?? 'object-bottom'}`} />}
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#101b2a] via-[#101b2a]/85 to-[#101b2a]/25" />
          <h1 className="m-0! text-left!">
            <span className="block text-sm font-semibold text-[#f5d793]">{lobby.gameTitle}</span>
            <span className="mt-1 block text-3xl sm:text-4xl">{lobby.lobbyTitle}</span>
          </h1>
        </header>
      )}
      {active && (
        <ModalDialog
          titleId={titleId}
          onClose={close}
          className={`m-auto h-[90dvh] max-h-[90dvh] w-[min(1100px,96vw)] max-w-none overflow-hidden rounded-xl border border-line bg-paper p-0 text-ink backdrop:bg-black/70 ${dialogClassName}`}
        >
          <div className="flex h-full min-h-0 flex-col">
            <header className="flex items-center justify-between gap-3 border-b border-line p-4">
              <h2 id={titleId} className="m-0 text-lg font-bold">{active.label}</h2>
              <button type="button" autoFocus onClick={close} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-raised px-3 py-2 text-sm text-ink hover:bg-interactive">
                <X size={14} aria-hidden="true" />{closeLabel}
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4" onClick={followDialogAnchor}>
              <Suspense fallback={<p role="status">{loadingLabel}</p>}>{active.content}</Suspense>
            </div>
          </div>
        </ModalDialog>
      )}
    </>
  )
}
