import { useRef, useState } from 'react'
import type { Language } from '../../i18n/translations'
import { CoupActionPanel, type CoupActionPanelState } from './ActionPanel'
import { coupRulesText } from './i18n'
import { CoupPlayerArea } from './PlayerArea'
import type { CoupInfluence, CoupPanelChoice } from './pieces'

const faceDown = { kind: 'face-down' } satisfies CoupInfluence

export function CoupResponseExample({ language }: { language: Language }) {
  const text = coupRulesText[language].example
  const explanation = useRef<HTMLDivElement>(null)
  const [challenge, setChallenge] = useState<'challenge' | 'pass' | null>(null)
  const [block, setBlock] = useState<'captain' | 'ambassador' | 'pass' | null>(null)
  const actionPanel: CoupActionPanelState = challenge ? { kind: 'block', roles: ['ambassador', 'captain'] } : { kind: 'challenge' }
  const stole = block === 'pass' || block === 'captain'
  const eliminated = challenge === 'challenge' && block === 'captain'
  const detail = block === 'pass' ? text.passed : block ? text[block] : challenge === 'challenge' ? text.proved : challenge ? text.block : text.claim

  function choose(choice: CoupPanelChoice) {
    if (choice.type === 'challenge' || (choice.type === 'pass' && !challenge)) setChallenge(choice.type)
    else if (choice.type === 'pass') setBlock('pass')
    else if (choice.type === 'block' && (choice.role === 'captain' || choice.role === 'ambassador')) setBlock(choice.role)
    explanation.current?.focus({ preventScroll: true })
  }

  return (
    <section aria-label={text.title} className="grid gap-3 rounded-xl border border-line bg-surface p-3 sm:p-4">
      <h3 className="m-0 text-lg font-semibold">{text.title}</h3>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <CoupPlayerArea language={language} player={{
          id: 'example-opponent', name: text.opponent, avatarId: 'avatar_3', coins: stole ? 5 : 3, isTurn: block === null,
          influence: [faceDown, block === 'ambassador' ? { kind: 'revealed', role: 'duke' } : faceDown],
        }} />
        <CoupPlayerArea language={language} player={{
          id: 'example-player', name: text.yourself, avatarId: 'avatar_1', coins: eliminated ? 0 : stole ? 1 : 3,
          isTarget: block === null, isEliminated: eliminated,
          influence: [
            { kind: block === 'captain' ? 'revealed' : 'active', role: block === 'ambassador' ? 'duke' : 'ambassador' },
            { kind: challenge === 'challenge' ? 'revealed' : 'active', role: 'contessa' },
          ],
        }} />
      </div>
      <div ref={explanation} role="status" tabIndex={-1} className="grid gap-1 text-sm text-ink">
        <p className="m-0">{detail}</p>
        {challenge === 'challenge' && !block && <p className="m-0">{text.block}</p>}
      </div>
      {block ? <button type="button" className="secondary-button w-fit" onClick={() => {
        setChallenge(null)
        setBlock(null)
        explanation.current?.focus({ preventScroll: true })
      }}>{text.reset}</button> : <CoupActionPanel language={language} state={actionPanel} onChoose={choose} />}
    </section>
  )
}
