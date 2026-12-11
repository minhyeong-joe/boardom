import { useCallback, useState } from 'react'

type DockPanel = 'chat' | 'history' | 'spymaster-chat'

export type GameRoomDockPin = {
  pinned: boolean
  togglePin: () => void
}

export function useGameRoomDock() {
  const [active, setActive] = useState<{ panel: DockPanel; pinned: boolean } | null>(null)
  const closePanel = useCallback(() => setActive(null), [])
  const togglePanel = (panel: DockPanel) => {
    setActive((current) => current?.panel === panel ? null : { panel, pinned: false })
  }
  const togglePin = () => {
    setActive((current) => current && { ...current, pinned: !current.pinned })
  }

  return { panel: active?.panel ?? null, closePanel, togglePanel, pin: { pinned: active?.pinned ?? false, togglePin } }
}
