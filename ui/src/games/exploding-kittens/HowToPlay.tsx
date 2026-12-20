import { ArrowUpRight, BookOpen, GalleryVerticalEnd, Info } from 'lucide-react'
import { lazy, Suspense, useId, useState, type KeyboardEvent } from 'react'
import { EXPLODING_KITTENS_CARDS } from '../../../../shared/exploding-kittens-game.mjs'
import cardBack from '../../assets/exploding-kittens/cards/card-back.png'
import { translations, type Language } from '../../i18n/translations'
import { cardArtwork, cardKinds, type CardKind } from './cards'
import { cardText, guideText } from './i18n'

const CardLibrary = lazy(() => import('./CardLibrary'))
const tabs = ['rules', 'cards'] as const
type GuideTab = typeof tabs[number]
type Illustration = { kind: CardKind | 'back'; variant?: number; yup?: boolean }

const turnExample: readonly Illustration[][] = [
  [{ kind: 'see', variant: 3 }, { kind: 'kitten' }],
  [{ kind: 'attack', variant: 1 }],
  [{ kind: 'nope' }],
  [{ kind: 'shuffle' }, { kind: 'back' }],
]
const topicArt: Record<string, readonly Illustration[]> = {
  defuse: [{ kind: 'kitten' }, { kind: 'defuse' }, { kind: 'back' }],
  attack: [{ kind: 'attack', variant: 1 }, { kind: 'targeted' }],
  nope: [{ kind: 'nope' }, { kind: 'nope', variant: 1, yup: true }],
  cats: [{ kind: 'taco' }, { kind: 'taco' }, { kind: 'feral' }],
}

export default function HowToPlay({ language, rulebookUrl, initialTab = 'rules' }: {
  language: Language; rulebookUrl?: string; initialTab?: GuideTab
}) {
  const prefix = useId()
  const [selected, setSelected] = useState(initialTab)
  const messages = translations[language]
  const labels = { rules: messages.rulebook, cards: guideText[language].cards }
  const icons = { rules: BookOpen, cards: GalleryVerticalEnd }

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, tab: GuideTab) {
    const next = event.key === 'Home' ? 'rules' : event.key === 'End' ? 'cards'
      : event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (tab === 'rules' ? 'cards' : 'rules') : undefined
    if (!next) return
    event.preventDefault()
    setSelected(next)
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[aria-controls="${prefix}-${next}"]`)?.focus()
  }

  return <div className="grid min-w-0 gap-5">
    <div role="tablist" aria-label={messages.howToPlay} className="flex flex-wrap gap-2 border-b border-line pb-3">
      {tabs.map(tab => {
        const Icon = icons[tab]
        return <button key={tab} id={`${prefix}-${tab}-tab`} type="button" role="tab"
          aria-selected={selected === tab} aria-controls={`${prefix}-${tab}`} tabIndex={selected === tab ? 0 : -1}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-muted hover:bg-raised aria-selected:border-positive-line aria-selected:bg-positive-surface aria-selected:text-positive"
          onClick={() => setSelected(tab)} onKeyDown={event => moveTab(event, tab)}>
          <Icon size={16} aria-hidden="true" />{labels[tab]}
        </button>
      })}
    </div>
    <div id={`${prefix}-rules`} role="tabpanel" aria-labelledby={`${prefix}-rules-tab`} hidden={selected !== 'rules'} tabIndex={selected === 'rules' ? 0 : -1}>
      {selected === 'rules' && <Rulebook language={language} rulebookUrl={rulebookUrl} />}
    </div>
    <div id={`${prefix}-cards`} role="tabpanel" aria-labelledby={`${prefix}-cards-tab`} hidden={selected !== 'cards'} tabIndex={selected === 'cards' ? 0 : -1}>
      {selected === 'cards' && <Suspense fallback={<p role="status">{messages.loading}</p>}>
        <CardLibrary language={language} />
      </Suspense>}
    </div>
  </div>
}

function RuleArt({ language, artwork }: { language: Language; artwork: readonly Illustration[] }) {
  const { cards, yup } = cardText[language]
  return <div className="flex flex-wrap items-start gap-3">
    {artwork.map(({ kind, variant = 0, yup: showYup }, index) => (
      <figure key={`${kind}-${index}`} className="m-0 grid w-[4.4rem] gap-1.5 text-center sm:w-20">
        <img src={kind === 'back' ? cardBack : cardArtwork[kind][variant]} alt=""
          className="aspect-[5/7] w-full rounded-md border border-line/60 bg-paper object-contain shadow-sm" />
        <figcaption className="text-xs font-semibold leading-tight">
          {kind === 'back' ? guideText[language].drawPile : showYup ? yup : cards[kind]}
        </figcaption>
      </figure>
    ))}
  </div>
}

function Reminder({ title, body }: { title: string; body: string }) {
  return <aside className="flex items-start gap-2 rounded-lg border border-warning-line bg-warning-surface p-3 text-ink">
    <Info size={17} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
    <div>
      <h3 className="m-0 text-sm font-bold">{title}</h3>
      <p className="m-0 mt-1 text-sm">{body}</p>
    </div>
  </aside>
}

function Rulebook({ language, rulebookUrl }: { language: Language; rulebookUrl?: string }) {
  const text = guideText[language]
  const { cards } = cardText[language]
  const prefix = useId()
  const reminders: Record<string, string> = { attack: text.attackReminder, nope: text.nopeReminder }

  return <div className="grid gap-5 leading-relaxed text-ink">
    <div className="grid gap-1 rounded-xl border border-line bg-surface px-4 py-3">
      <p className="m-0 text-lg font-semibold">{text.goal}</p>
      <p className="m-0 text-sm text-muted">{text.openingHand}</p>
    </div>
    <nav aria-label={translations[language].howToPlay} className="flex flex-wrap gap-2">
      {[{ id: 'turn', title: text.turn.title }, ...text.topics].map(topic => (
        <a key={topic.id} href={`#${prefix}-${topic.id}`}
          className="inline-flex min-h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink no-underline hover:bg-raised hover:underline">
          {topic.title}
        </a>
      ))}
    </nav>
    <section id={`${prefix}-turn`} aria-labelledby={`${prefix}-turn-title`} className="grid scroll-mt-3 gap-3 border-t border-line pt-4">
      <h2 id={`${prefix}-turn-title`} className="m-0 text-xl font-bold">{text.turn.title}</h2>
      <ol className="m-0 grid list-none gap-3 p-0">
        <li className="rounded-xl border border-line bg-paper p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ad342a] text-sm font-bold text-white">1</span>
            <h3 className="m-0 text-base font-bold">{text.turn.choose}</h3>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2 rounded-lg bg-surface p-3">
              <h4 className="m-0 text-sm font-bold">{text.turn.play}</h4>
              <p className="m-0 text-sm">{text.turn.playText}</p>
              <RuleArt language={language} artwork={[{ kind: 'see', variant: 3 }, { kind: 'skip' }]} />
            </div>
            <div className="rounded-lg border border-dashed border-line p-3">
              <h4 className="m-0 text-sm font-bold">{text.turn.pass}</h4>
              <p className="m-0 mt-2 text-sm">{text.turn.passText}</p>
            </div>
          </div>
        </li>
        <li className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-paper p-3 sm:gap-5 sm:p-4">
          <div className="min-w-0 flex-1 basis-48">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ad342a] text-sm font-bold text-white">2</span>
              <h3 className="m-0 text-base font-bold">{text.turn.draw}</h3>
            </div>
            <p className="m-0 mt-2 text-sm">{text.turn.drawText}</p>
          </div>
          <RuleArt language={language} artwork={[{ kind: 'back' }]} />
        </li>
      </ol>
      <Reminder title={text.reminder} body={text.drawReminder} />
      <aside aria-labelledby={`${prefix}-example-title`} className="rounded-xl border border-line bg-surface p-3 sm:p-4">
        <h3 id={`${prefix}-example-title`} className="m-0 text-base font-bold">{text.example.title}</h3>
        <p className="m-0 mt-1 text-sm text-muted">{text.example.intro}</p>
        <ol className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2">
          {text.example.steps.map((step, index) => (
            <li key={step.title} className="grid content-start gap-2 rounded-lg border border-line bg-paper p-3">
              <h4 className="m-0 text-sm font-bold">{index + 1}. {step.title}</h4>
              <RuleArt language={language} artwork={turnExample[index]} />
              <p className="m-0 text-sm">{step.body}</p>
            </li>
          ))}
        </ol>
      </aside>
    </section>
    {text.topics.map(topic => (
      <section key={topic.id} id={`${prefix}-${topic.id}`} className="grid scroll-mt-3 gap-2 border-t border-line pt-4">
        <h2 className="m-0 text-xl font-bold">{topic.title}</h2>
        <RuleArt language={language} artwork={topicArt[topic.id]} />
        {topic.paragraphs.map(paragraph => <p key={paragraph} className="m-0">{paragraph}</p>)}
        {reminders[topic.id] && <Reminder title={text.reminder} body={reminders[topic.id]} />}
      </section>
    ))}
    <details className="rounded-xl border border-line bg-surface p-4">
      <summary className="cursor-pointer font-semibold">{text.deckCounts}</summary>
      <p className="my-2 text-sm text-muted">{text.deckNote}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-72 border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th scope="col" className="px-2 py-2">{text.cardTitle}</th>
              {text.ranges.map(range => <th key={range} scope="col" className="px-2 py-2 text-center">{range}</th>)}
            </tr>
          </thead>
          <tbody>
            {cardKinds.map(kind => {
              const [small, medium] = EXPLODING_KITTENS_CARDS[kind]
              const counts = kind === 'kitten' ? ['1–2', '3–6', '7–9'] : [small, medium, small + medium]
              return <tr key={kind} className="border-b border-line last:border-0">
                <th scope="row" className="px-2 py-2 text-left font-medium">{cards[kind]}</th>
                {counts.map((count, index) => <td key={text.ranges[index]} className="px-2 py-2 text-center tabular-nums">{count}</td>)}
              </tr>
            })}
          </tbody>
        </table>
      </div>
    </details>
    {rulebookUrl && <a href={rulebookUrl} target="_blank" rel="noreferrer"
      className="inline-flex w-fit items-center gap-1.5 font-semibold">
      {translations[language].officialRulebook}<ArrowUpRight size={16} aria-hidden="true" />
    </a>}
  </div>
}
