import { ArrowUpRight, BookOpen, Info, Table2 } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { games } from '../../data/games'
import { translations, type Language } from '../../i18n/translations'
import { CoupReferenceCard } from './CoupReferenceCard'
import { CoupResponseExample } from './CoupResponseExample'
import { CoupInfluenceCard } from './GamePieces'
import { coupRulesText } from './i18n'
import type { CoupRole } from './pieces'

const game = games.find(({ id }) => id === 'coup')
const tabs = ['rules', 'reference'] as const
const topics = ['setup', 'turn', 'challenge', 'block', 'winning'] as const
const roles: readonly CoupRole[] = ['duke', 'assassin', 'ambassador', 'captain', 'contessa']

type GuideTab = typeof tabs[number]

function CoupRules({ language }: { language: Language }) {
  const prefix = useId()
  const rules = coupRulesText[language]
  const messages = translations[language]
  const sectionId = (topic: typeof topics[number]) => `${prefix}-${topic}`

  return (
    <div className="grid gap-4 leading-relaxed text-ink">
      <p className="m-0">{rules.intro}</p>
      <nav aria-label={messages.rulebook} className="flex flex-wrap gap-2">
        {topics.map(topic => (
          <a key={topic} href={`#${sectionId(topic)}`}
            className="inline-flex min-h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink no-underline hover:underline">
            {rules.topics[topic]}
          </a>
        ))}
      </nav>
      {topics.map(topic => (
        <section key={topic} id={sectionId(topic)} aria-labelledby={`${sectionId(topic)}-heading`}
          className="grid scroll-mt-4 gap-3 border-t border-line pt-4">
          <h2 id={`${sectionId(topic)}-heading`} className="m-0 text-xl font-bold">{rules.topics[topic]}</h2>
          {rules[topic].map(paragraph => <p key={paragraph} className="m-0">{paragraph}</p>)}
          {topic === 'setup' && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.25rem),1fr))] justify-items-center gap-2 sm:gap-3">
              {roles.map(role => <CoupInfluenceCard key={role} influence={{ kind: 'active', role }} language={language} />)}
              <CoupInfluenceCard influence={{ kind: 'face-down' }} language={language} />
            </div>
          )}
          {topic === 'block' && <>
            <aside role="note" aria-labelledby={`${prefix}-double-loss-title`}
              className="flex items-start gap-2 rounded-lg border border-info-line bg-info-surface px-3 py-2 text-info">
              <Info size={18} className="mt-1 shrink-0" aria-hidden="true" />
              <div>
                <h3 id={`${prefix}-double-loss-title`} className="m-0 font-semibold">{rules.doubleLoss.title}</h3>
                <p className="m-0 text-sm">{rules.doubleLoss.detail}</p>
              </div>
            </aside>
            <CoupResponseExample language={language} />
          </>}
        </section>
      ))}
      {game?.rulebook && (
        <a href={game.rulebook.url} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1.5 font-semibold">
          {messages.officialRulebook}<ArrowUpRight size={16} aria-hidden="true" />
        </a>
      )}
    </div>
  )
}

export default function CoupHowToPlay({ language }: { language: Language }) {
  const prefix = useId()
  const [selected, setSelected] = useState<GuideTab>('rules')
  const messages = translations[language]
  const labels = { rules: messages.rulebook, reference: coupRulesText[language].reference }
  const icons = { rules: BookOpen, reference: Table2 }
  const tabId = (tab: GuideTab) => `${prefix}-${tab}-tab`

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, tab: GuideTab) {
    const next = event.key === 'Home' ? 'rules' : event.key === 'End' ? 'reference'
      : event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (tab === 'rules' ? 'reference' : 'rules') : undefined
    if (!next) return
    event.preventDefault()
    setSelected(next)
    const group = event.currentTarget.parentElement
    group?.querySelector<HTMLButtonElement>(`#${CSS.escape(tabId(next))}`)?.focus()
  }

  return (
    <div className="grid gap-4">
      <div role="tablist" aria-label={messages.howToPlay} className="flex flex-wrap gap-2 border-b border-line pb-3">
        {tabs.map(tab => {
          const Icon = icons[tab]
          return (
            <button key={tab} id={tabId(tab)} type="button" role="tab" aria-selected={selected === tab}
              aria-controls={`${prefix}-${tab}`} tabIndex={selected === tab ? 0 : -1}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-muted hover:bg-raised aria-selected:border-positive-line aria-selected:bg-positive-surface aria-selected:text-positive"
              onClick={() => setSelected(tab)} onKeyDown={event => moveTab(event, tab)}>
              <Icon size={16} aria-hidden="true" />{labels[tab]}
            </button>
          )
        })}
      </div>
      {tabs.map(tab => (
        <div key={tab} id={`${prefix}-${tab}`} role="tabpanel" aria-labelledby={tabId(tab)} hidden={selected !== tab}
          tabIndex={selected === tab ? 0 : -1} className="min-w-0">
          {selected === tab && (tab === 'rules' ? <CoupRules language={language} /> : <CoupReferenceCard language={language} />)}
        </div>
      ))}
    </div>
  )
}
