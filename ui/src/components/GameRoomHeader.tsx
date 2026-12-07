import type { ReactNode, Ref } from 'react'

export function GameRoomHeader({ headerRef, identity, resources, progress, actions, mobileActions }: {
  headerRef?: Ref<HTMLElement>
  identity: ReactNode
  resources: ReactNode
  progress: ReactNode
  actions: ReactNode
  mobileActions?: ReactNode
}) {
  return (
    <>
      <header
        ref={headerRef}
        className="room-ui relative z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-line/50 bg-paper/80 px-4 py-2.5 text-ink backdrop-blur-sm lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
      >
        <div className="col-start-1 row-start-2 min-w-0 lg:row-start-1">
          {resources}
        </div>
        <div className="col-span-2 col-start-1 row-start-1 flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 lg:col-span-1 lg:col-start-2">
          {identity}
        </div>
        <div className={`col-start-2 row-start-2 min-w-0 items-center justify-end gap-3 lg:col-start-3 lg:row-start-1 ${mobileActions ? 'hidden sm:flex' : 'flex'}`}>
          {actions}
        </div>
        {mobileActions && <div className="col-start-2 row-start-2 justify-self-end sm:hidden">{mobileActions}</div>}
      </header>
      <div className="room-ui relative z-20 flex min-h-12 flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-line/50 bg-paper/90 px-4 py-2 text-ink">
        {progress}
      </div>
    </>
  )
}
