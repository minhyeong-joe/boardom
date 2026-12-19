import { ArrowLeft, BookOpen } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import coupBanner from '../../assets/coup/banner.png'
import { GameBanner } from '../../components/GameBanner'
import { translations, type Language } from '../../i18n/translations'
import { coupBannerLayout } from './assets'
import { CoupActionPanel, type CoupActionPanelState } from './ActionPanel'
import { CoupHowToPlayDialog } from './CoupHowToPlayDialog'
import { CoupInfluenceCard } from './GamePieces'
import { CoupPhasePanel, CoupTable } from './GameTable'
import { coupPreviewText, coupText } from './i18n'
import type { CoupInfluence, CoupPanelChoice, CoupRole } from './pieces'
import type { CoupPlayerView } from './PlayerArea'

const scenarios = ['turn', 'challenge', 'block', 'waiting'] as const
const roleCards: readonly CoupRole[] = ['duke', 'assassin', 'captain', 'ambassador', 'contessa']
const faceDown = { kind: 'face-down' } satisfies CoupInfluence
const seats: readonly Omit<CoupPlayerView, 'name'>[] = [
  { id: 'mint', avatarId: 'avatar_3', coins: 3, influence: [faceDown, faceDown] },
  { id: 'sky', avatarId: 'avatar_2', coins: 5, influence: [faceDown, faceDown] },
  { id: 'luna', avatarId: 'avatar_4', coins: 7, influence: [faceDown, { kind: 'revealed', role: 'contessa' }] },
  { id: 'robin', avatarId: 'avatar_5', coins: 1, influence: [faceDown, faceDown] },
  { id: 'jay', avatarId: 'avatar_6', coins: 0, isEliminated: true,
    influence: [{ kind: 'revealed', role: 'duke' }, { kind: 'revealed', role: 'assassin' }] },
]

function choiceLabel(choice: CoupPanelChoice, language: Language) {
  const text = coupText[language]
  switch (choice.type) {
    case 'declare': return text.actions[choice.action]
    case 'challenge': return text.challenge
    case 'block': return text.blockAs(text.roles[choice.role])
    case 'pass': return text.pass
  }
}

export default function CoupPreview({ language, showCatalogLink }: { language: Language; showCatalogLink: boolean }) {
  const scenarioId = useId()
  const [scenario, setScenario] = useState<typeof scenarios[number]>('turn')
  const [playerCount, setPlayerCount] = useState(4)
  const [choice, setChoice] = useState<CoupPanelChoice | null>(null)
  const [clockStartedAt, setClockStartedAt] = useState(() => Date.now())
  const [showGuide, setShowGuide] = useState(false)
  const text = coupPreviewText[language]
  const messages = translations[language]
  const responding = scenario === 'challenge' || scenario === 'block'
  const durationMs = responding ? 12_000 : 45_000
  const states = {
    turn: { kind: 'turn', disabledReasons: { coup: text.coupCost } },
    challenge: { kind: 'challenge' },
    block: { kind: 'block', roles: ['captain', 'ambassador'] },
    waiting: { kind: 'waiting' },
  } satisfies Record<typeof scenarios[number], CoupActionPanelState>
  const panel = responding && choice ? states.waiting : states[scenario]
  const opponents = seats.slice(0, playerCount - 1).map((seat, index) => ({
    ...seat, name: text.names[index], isTurn: index === 0 && scenario !== 'turn',
  }))
  const localPlayer: CoupPlayerView = {
    id: 'local', name: 'Jason', avatarId: 'avatar_1', coins: 4,
    influence: [{ kind: 'active', role: 'ambassador' }, { kind: 'active', role: 'contessa' }],
    isTurn: scenario === 'turn', isTarget: responding, isResponding: responding && !choice,
  }

  return (
    <div className="grid w-full max-w-6xl min-w-0 gap-4">
      <nav className="flex flex-wrap items-center justify-between gap-2">
        {showCatalogLink && <Link className="game-back-link" to="/catalog">
          <ArrowLeft size={18} aria-hidden="true" />{messages.backToCatalog}
        </Link>}
        <button type="button" aria-haspopup="dialog" className="game-back-link ms-auto" onClick={() => setShowGuide(true)}>
          <BookOpen size={18} aria-hidden="true" />{messages.howToPlay}
        </button>
      </nav>
      {showGuide && <CoupHowToPlayDialog language={language} onClose={() => setShowGuide(false)} />}
      <GameBanner title={language === 'ko' ? '쿠' : 'Coup'} heading={text.title} banner={coupBanner} {...coupBannerLayout} />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-paper p-3">
        <fieldset className="m-0 min-w-0 flex-1 border-0 p-0">
          <legend className="mb-2 text-sm font-semibold text-ink">{text.scenario}</legend>
          <div className="flex flex-wrap gap-1.5">
            {scenarios.map(mode => (
              <label key={mode} className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-muted has-checked:border-info-line has-checked:bg-info-surface has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus-blue">
                <input type="radio" name={scenarioId} className="sr-only" checked={scenario === mode} onChange={() => {
                  setScenario(mode)
                  setChoice(null)
                  setClockStartedAt(Date.now())
                }} />
                {text.scenarios[mode]}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" className="secondary-button" onClick={() => setClockStartedAt(Date.now())}>{text.restartTimer}</button>
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          {messages.players}
          <select className="min-h-10 rounded-lg border border-line bg-surface px-2.5 text-ink"
            value={playerCount} onChange={event => setPlayerCount(Number(event.target.value))}>
            {[2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
      </div>

      <CoupTable language={language} courtCount={15 - 2 * playerCount} seats={[...opponents, localPlayer]} localPlayerId={localPlayer.id} showLocalArea
        timer={{ timing: { durationMs, endsAt: clockStartedAt + durationMs } }}
        status={
          <CoupPhasePanel title={text.scenarios[scenario]} description={text.claims[scenario]}>
            <div role="status" className="flex flex-wrap items-center gap-2 empty:hidden">
              {choice && <>
                <span className="text-sm font-semibold">{text.choice(choiceLabel(choice, language))}</span>
                <button type="button" onClick={() => setChoice(null)}
                  className="min-h-8 cursor-pointer rounded-md border border-line bg-paper px-2 text-sm hover:bg-raised">{text.reset}</button>
              </>}
            </div>
          </CoupPhasePanel>
        }
        actions={<CoupActionPanel language={language} state={panel} onChoose={setChoice} />}
      />

      <section aria-labelledby="coup-preview-cards" className="grid gap-3 rounded-xl border border-line bg-paper p-3 sm:p-4">
        <h2 id="coup-preview-cards" className="m-0 text-lg font-semibold text-ink">{text.influence}</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] justify-items-center gap-2 sm:gap-3">
          {roleCards.map(role => <CoupInfluenceCard key={role} language={language} influence={{ kind: 'active', role }} />)}
          <CoupInfluenceCard language={language} influence={faceDown} />
        </div>
      </section>
    </div>
  )
}
