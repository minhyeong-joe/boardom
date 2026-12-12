import { ArrowUpRight, Info } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { secretHitlerRoleCounts } from '../../../../shared/secret-hitler-game.mjs'
import { SECRET_HITLER_PLAYER_COUNTS } from '../../../../shared/secret-hitler-room.mjs'
import { translations, type Language } from '../../i18n/translations'
import { Ballot, IdentityCard, OfficePlacard, PartyMembershipCard, PolicyTile, VictoryBanner, type Party } from './GamePieces'
import { ElectionTracker, PolicyBoard } from './GameTable'
import { secretHitlerRules, secretHitlerText } from './i18n'
import { fascistBoardSizes, fascistPolicyEffects, type FascistBoardSize } from './pieces'

const topics = ['winning', 'setup', 'election', 'legislation', 'powers', 'chaos', 'veto'] as const
const parties = ['liberal', 'fascist'] as const
const examplePolicies: readonly (readonly Party[])[] = [
  ['liberal', 'fascist', 'fascist'], ['liberal', 'fascist'], ['liberal'],
]
const officialRules = 'https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf'

function RuleSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-4 gap-3 border-t border-line py-5">
      <h3 id={`${id}-title`} className="m-0 text-xl font-bold">{title}</h3>
      {children}
    </section>
  )
}

function PowerGuide({ language }: { language: Language }) {
  const [size, setSize] = useState<FascistBoardSize>('5-6')
  const text = secretHitlerText[language]
  const rules = secretHitlerRules[language]
  return (
    <>
      <p>{rules.executive}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={rules.players}>
        {fascistBoardSizes.map((board) => (
          <button key={board} type="button" aria-pressed={size === board} onClick={() => setSize(board)}
            className="min-h-10 rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:bg-raised aria-pressed:border-info-line aria-pressed:bg-info-surface aria-pressed:text-info">
            {text.playerCount(board.replace('-', '–'))}
          </button>
        ))}
      </div>
      <div className="w-full max-w-3xl">
        <PolicyBoard party="fascist" enacted={0} size={size} language={language} />
      </div>
      <ol className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3">
        {fascistPolicyEffects[size].map((effect, index) => (
          <li key={index} className="flex items-start gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm">
            <span className="sr-only">{text.fascistSlot(index + 1)}</span>
            <span aria-hidden="true" className="shrink-0 rounded-full bg-raised px-1.5 text-xs leading-5 text-muted">{index + 1}</span>
            <span className="font-semibold">{text.fascistEffects[effect][0]}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

export function SecretHitlerRulebook({ language }: { language: Language }) {
  const prefix = useId()
  const rules = secretHitlerRules[language]
  const text = secretHitlerText[language]
  const sectionId = (topic: typeof topics[number]) => `${prefix}-${topic}`

  return (
    <div className="mx-auto max-w-4xl leading-relaxed [&_p]:mb-0">
      <p className="m-0">{rules.intro}</p>
      <nav aria-label={translations[language].rulebook} className="my-5 flex flex-wrap gap-2">
        {topics.map((topic) => (
          <a key={topic} href={`#${sectionId(topic)}`}
            className="inline-flex min-h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink no-underline hover:underline">
            {rules.topics[topic]}
          </a>
        ))}
      </nav>

      <RuleSection id={sectionId('winning')} title={rules.topics.winning}>
        <p>{rules.winEither}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {parties.map((party) => (
            <div key={party} className="rounded-lg border border-line bg-surface p-3">
              <div className="mb-2 max-w-72"><VictoryBanner party={party} language={language} /></div>
              <ul className="m-0 list-disc space-y-1 ps-5">
                {rules.win[party].map((condition) => <li key={condition}>{condition}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </RuleSection>

      <RuleSection id={sectionId('setup')} title={rules.topics.setup}>
        <p>{rules.setup}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <table className="w-full max-w-xl border-collapse text-center text-sm [&_th]:border-b [&_th]:border-line [&_th]:px-1 [&_th]:py-1.5 [&_td]:border-b [&_td]:border-line [&_td]:p-1">
            <caption className="mb-1 text-left font-semibold">{rules.roleCounts}</caption>
            <thead>
              <tr className="bg-surface">
                {[rules.players, text.role.liberal, rules.ordinaryFascists, text.role.hitler].map((label) => <th key={label} scope="col">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {SECRET_HITLER_PLAYER_COUNTS.map((players) => {
                const { liberal, fascist, hitler } = secretHitlerRoleCounts(players)
                return <tr key={players}>
                  <th scope="row">{players}</th><td>{liberal}</td><td>{fascist}</td><td>{hitler}</td>
                </tr>
              })}
            </tbody>
          </table>
          <figure className="m-0 flex items-center gap-3 self-start rounded-lg border border-line bg-surface p-3">
            <div className="w-16 shrink-0">
              <IdentityCard identity={{ role: 'hitler' }} language={language} />
            </div>
            <div className="w-16 shrink-0">
              <PartyMembershipCard party="fascist" language={language} />
            </div>
            <figcaption className="text-sm">{rules.hitlerMembership}</figcaption>
          </figure>
        </div>
        <ul className="m-0 list-disc space-y-1 ps-5">
          {rules.knowledge.map((note) => <li key={note}>{note}</li>)}
        </ul>
        <aside role="note" className="flex items-start gap-2 rounded-lg border border-info-line bg-info-surface px-3 py-2 text-info">
          <Info size={18} className="mt-1 shrink-0" aria-hidden="true" />
          <strong>{rules.hitlerVisibility}</strong>
        </aside>
      </RuleSection>

      <RuleSection id={sectionId('election')} title={rules.topics.election}>
        <div className="flex flex-wrap items-center gap-2">
          <OfficePlacard office="president" language={language} />
          <OfficePlacard office="chancellor" language={language} />
          <div className="flex items-center gap-2">
            <Ballot vote="yes" language={language} wrapperClassName="w-14" /><Ballot vote="no" language={language} wrapperClassName="w-14" />
          </div>
        </div>
        <p>{rules.nomination}</p>
        <p>{rules.termLimits}</p>
        <p>{rules.ballots}</p>
      </RuleSection>

      <RuleSection id={sectionId('legislation')} title={rules.topics.legislation}>
        <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-3">
          {rules.legislativeSteps.map(({ title, detail }, index) => (
            <li key={title} className="rounded-lg border border-line bg-surface p-3">
              <div className="mb-2 flex items-center gap-1.5">
                {examplePolicies[index].map((party, slot) => <PolicyTile key={slot} party={party} language={language} wrapperClassName="w-9" />)}
              </div>
              <h4 className="m-0 font-bold">{title}</h4>
              <p className="mt-1 text-sm">{detail}</p>
            </li>
          ))}
        </ol>
        <p>{rules.legislativePrivacy}</p>
      </RuleSection>

      <RuleSection id={sectionId('powers')} title={rules.topics.powers}>
        <PowerGuide language={language} />
      </RuleSection>
      <RuleSection id={sectionId('chaos')} title={rules.topics.chaos}>
        <div className="w-full max-w-56"><ElectionTracker position={2} language={language} /></div>
        <p>{rules.tracker}</p>
        <p>{rules.chaos}</p>
      </RuleSection>
      <RuleSection id={sectionId('veto')} title={rules.topics.veto}>
        <p>{rules.veto}</p>
        <a href={officialRules} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1.5 font-semibold">
          {rules.source}<ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </RuleSection>
    </div>
  )
}
