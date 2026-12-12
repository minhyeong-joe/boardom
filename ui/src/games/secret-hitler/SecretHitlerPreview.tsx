import { useState, type ReactNode } from 'react'
import { ArrowLeft, BookOpen, ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import cover from '../../assets/secret-hitler/cover.webp'
import { GameResourceBar } from '../../components/GameResourceBar'
import { translateRoom } from '../../i18n/roomText'
import { translations, type Language } from '../../i18n/translations'
import { Ballot, IdentityCard, OfficePlacard, PartyMembershipCard, PolicyFolder, PolicyPile, PolicyTile, VictoryBanner } from './GamePieces'
import type { Identity, VoteChoice } from './GamePieces'
import { ElectionTracker, GameTable, PolicyBoard } from './GameTable'
import { secretHitlerText, secretHitlerTitle } from './i18n'
import { fascistBoardSizes } from './pieces'
import { SecretHitlerRulebook } from './SecretHitlerRulebook'
import './preview.css'

const parties = ['liberal', 'fascist'] as const
const offices = ['president', 'chancellor'] as const
const ballots = ['yes', 'no'] as const
const liberalPortraits = [1, 2, 3, 4, 5, 6] as const
const fascistPortraits = [1, 2, 3] as const
const names = ['Mina', 'Jae', 'Rory', 'Alex', 'Sam', 'Noel', 'Casey', 'Imani']
const previewVotes: readonly VoteChoice[] = ['yes', 'yes', 'no', 'yes', 'no', 'no', 'yes', 'yes']
const knownIdentities: Partial<Record<string, Identity>> = {
  Rory: { role: 'fascist', portrait: 1 },
  Alex: { role: 'fascist', portrait: 2 },
  Sam: { role: 'hitler' },
}
const states = ['setup', 'election', 'legislation'] as const
const perspectives = ['public', 'fascistView', 'hitlerView'] as const

function PreviewSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="sh-preview-section grid min-w-0 gap-4" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

function PieceExample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="sh-piece-example">
      <div>{children}</div>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

function TablePreview({ language }: { language: Language }) {
  const [state, setState] = useState<typeof states[number]>('setup')
  const [perspective, setPerspective] = useState<typeof perspectives[number]>('fascistView')
  const [ballotsRevealed, setBallotsRevealed] = useState(false)
  const text = secretHitlerText[language]
  const seats = names.map((name, index) => {
    const identity = perspective === 'fascistView' || (perspective === 'hitlerView' && name === 'Sam')
      ? knownIdentities[name]
      : undefined
    const piece = state === 'setup'
      ? <IdentityCard key={identity?.role ?? 'hidden'} identity={identity} language={language} reveal />
      : state === 'election'
        ? <Ballot key={ballotsRevealed ? 'open' : 'hidden'} vote={ballotsRevealed ? previewVotes[index] : undefined} language={language} reveal />
        : undefined
    return {
      id: name,
      name,
      active: state === 'setup' ? (perspective === 'fascistView' && name === 'Rory') || (perspective === 'hitlerView' && name === 'Sam') : name === 'Mina',
      office: state === 'setup' ? undefined : index === 0 ? offices[0] : index === 1 ? offices[1] : undefined,
      piece,
    }
  })

  return (
    <div className="sh-table-preview">
      <div className="sh-preview-toolbar">
        <div className="sh-preview-options" role="group" aria-label={text.controls}>
          {states.map((value) => (
            <button key={value} type="button" aria-pressed={state === value} onClick={() => setState(value)}>
              {text.state[value]}
            </button>
          ))}
        </div>
        {state === 'setup' && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            {text.perspective}
            <select value={perspective} onChange={(event) => {
              const value = perspectives.find((option) => option === event.target.value)
              if (value) setPerspective(value)
            }}>
              {perspectives.map((value) => <option key={value} value={value}>{text[value]}</option>)}
            </select>
          </label>
        )}
        {state === 'election' && (
          <button className="sh-preview-toggle" type="button" aria-pressed={ballotsRevealed}
            onClick={() => setBallotsRevealed((revealed) => !revealed)}>
            {text.revealBallots}
          </button>
        )}
      </div>
      <GameTable seats={seats} language={language}>
        <div className="sh-table-boards">
          <PolicyPile pile="draw" count={state === 'setup' ? 17 : state === 'legislation' ? 6 : 9} language={language} />
          <div className="grid min-w-0 gap-2">
            <PolicyBoard party="liberal" enacted={state === 'setup' ? 0 : 2} tracker={state === 'setup' ? 0 : 1} language={language} />
            <PolicyBoard party="fascist" size="7-8" enacted={state === 'setup' ? 0 : 2} language={language} />
          </div>
          <PolicyPile pile="discard" count={state === 'setup' ? 0 : 4} language={language} />
        </div>
        {state === 'legislation' && (
          <div className="sh-policy-tray" aria-label={text.presidentHand} role="group">
            <PolicyFolder language={language} />
            <PolicyTile party="liberal" language={language} />
            <PolicyTile party="fascist" language={language} />
            <PolicyTile party="fascist" language={language} />
          </div>
        )}
      </GameTable>
    </div>
  )
}

export default function SecretHitlerPreview({ language }: { language: Language }) {
  const text = secretHitlerText[language]
  const messages = translations[language]
  const sections = ['table', 'boards', 'identities', 'policies', 'outcomes'] as const

  return (
    <article className="sh-preview grid w-full min-w-0 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="sh-preview-back inline-flex w-fit items-center gap-2" to="/catalog">
          <ArrowLeft size={17} aria-hidden="true" />{messages.backToCatalog}
        </Link>
        <div className="[&_button]:min-h-10 [&_button]:rounded-lg [&_button]:border [&_button]:border-line [&_button]:bg-paper [&_button]:px-3 [&_button]:text-sm [&_button]:font-semibold">
          <GameResourceBar closeLabel={translateRoom(language, 'close')} loadingLabel={messages.loading}
            resource={{ label: messages.howToPlay, icon: BookOpen, content: <SecretHitlerRulebook language={language} /> }} />
        </div>
      </div>
      <header className="sh-preview-hero">
        <img src={cover} alt="" />
        <div>
          <p>{secretHitlerTitle[language]} · {text.preview}</p>
          <h1>{text.previewTitle}</h1>
        </div>
      </header>
      <nav className="sh-preview-nav flex flex-wrap gap-2" aria-label={text.navigation}>
        {sections.map((section) => <a key={section} href={`#sh-${section}`}>{text[section]}</a>)}
      </nav>
      <PreviewSection id="sh-table" title={text.table}>
        <TablePreview language={language} />
      </PreviewSection>
      <PreviewSection id="sh-boards" title={text.boards}>
        <div className="sh-board-gallery grid min-w-0 gap-3">
          <PieceExample label={text.role.liberal}>
            <PolicyBoard party="liberal" enacted={0} language={language} />
          </PieceExample>
          {fascistBoardSizes.map((size) => (
            <PieceExample key={size} label={`${text.role.fascist} · ${text.playerCount(size.replace('-', '–'))}`}>
              <PolicyBoard party="fascist" size={size} enacted={0} language={language} />
            </PieceExample>
          ))}
        </div>
      </PreviewSection>
      <PreviewSection id="sh-identities" title={text.identities}>
        <div className="sh-gallery-row">
          {liberalPortraits.map((portrait) => (
            <PieceExample key={portrait} label={text.role.liberal}>
              <IdentityCard identity={{ role: 'liberal', portrait }} language={language} />
            </PieceExample>
          ))}
          {fascistPortraits.map((portrait) => (
            <PieceExample key={portrait} label={text.role.fascist}>
              <IdentityCard identity={{ role: 'fascist', portrait }} language={language} />
            </PieceExample>
          ))}
          <PieceExample label={text.role.hitler}><IdentityCard identity={{ role: 'hitler' }} language={language} /></PieceExample>
          <PieceExample label={text.hidden}><IdentityCard language={language} /></PieceExample>
        </div>
        <h3>{text.membership}</h3>
        <div className="sh-gallery-row">
          {parties.map((party) => (
            <PieceExample key={party} label={text.role[party]}><PartyMembershipCard party={party} language={language} /></PieceExample>
          ))}
          <PieceExample label={text.hidden}><PartyMembershipCard language={language} /></PieceExample>
        </div>
      </PreviewSection>
      <PreviewSection id="sh-policies" title={text.policies}>
        <div className="sh-gallery-row">
          {parties.map((party) => (
            <PieceExample key={party} label={text.role[party]}><PolicyTile party={party} language={language} /></PieceExample>
          ))}
          <PieceExample label={text.hidden}><PolicyTile language={language} /></PieceExample>
          <PieceExample label={text.folder}><PolicyFolder language={language} /></PieceExample>
          <PieceExample label={text.tracker}><ElectionTracker position={2} language={language} /></PieceExample>
        </div>
        <div className="sh-vote-gallery grid gap-5">
          <div className="grid gap-2">
            <h3>{text.ballots}</h3>
            <div className="sh-gallery-row">
              {ballots.map((vote) => (
                <PieceExample key={vote} label={text.vote[vote]}><Ballot vote={vote} language={language} /></PieceExample>
              ))}
              <PieceExample label={text.hidden}><Ballot language={language} /></PieceExample>
            </div>
          </div>
          <div className="grid content-start gap-2">
            <h3>{text.offices}</h3>
            <div className="flex flex-wrap gap-2">
              {offices.map((office) => <OfficePlacard key={office} office={office} language={language} />)}
            </div>
          </div>
        </div>
      </PreviewSection>
      <PreviewSection id="sh-outcomes" title={text.outcomes}>
        <div className="sh-board-gallery grid min-w-0 gap-3">
          {parties.map((party) => (
            <PieceExample key={party} label={text.victory[party]}><VictoryBanner party={party} language={language} /></PieceExample>
          ))}
        </div>
      </PreviewSection>
      <a className="sh-preview-credit inline-flex w-fit items-center gap-2" href="https://www.secrethitler.com/">
        {text.source}<ExternalLink size={14} aria-hidden="true" />
      </a>
    </article>
  )
}
