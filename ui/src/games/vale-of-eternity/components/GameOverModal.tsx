import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { ValeStanding } from '../../../../../shared/match-history'
import { useI18n } from '../i18n'
import { ValeStandings } from './ValeStandings'

export function GameOverModal({ players, onClose }: { players: ValeStanding[]; onClose: () => void }) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={title}
      className="vale-game-surface m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-line/80 bg-paper p-0 shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <div className="flex items-center justify-between border-b border-line/60 px-6 py-4">
        <h2 id={title} className="text-lg font-bold text-ink">{t('gameOver')}</h2>
        <button type="button" aria-label={t('close')} onClick={onClose} className="cursor-pointer text-muted hover:text-ink">
          <X size={14} aria-hidden="true" className="inline-block" />
        </button>
      </div>
      <div className="px-6 py-4"><ValeStandings players={players} /></div>
      <div className="flex justify-end border-t border-line/60 px-6 py-4">
        <button type="button" autoFocus onClick={onClose} className="cursor-pointer rounded-lg border border-line/70 bg-raised px-5 py-2 text-sm font-medium text-ink hover:bg-interactive">
          {t('close')}
        </button>
      </div>
    </dialog>,
    document.body,
  )
}
