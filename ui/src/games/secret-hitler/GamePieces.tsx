import { Fingerprint, Vote } from 'lucide-react'
import type { Language } from '../../i18n/translations'
import { pieceImage } from './assets'
import { secretHitlerText } from './i18n'
import './pieces.css'

export type Party = 'liberal' | 'fascist'
export type Identity = { role: 'liberal'; portrait: 1 | 2 | 3 | 4 | 5 | 6 }
  | { role: 'fascist'; portrait: 1 | 2 | 3 }
  | { role: 'hitler' }
export type Office = 'president' | 'chancellor'
export type VoteChoice = 'yes' | 'no'

type Localized = { language: Language }

export function IdentityCard({ identity, language, reveal = false }: Localized & {
  identity?: Identity
  reveal?: boolean
}) {
  const text = secretHitlerText[language]
  if (!identity) {
    return (
      <span className="sh-card-back sh-card-back-identity" role="img" aria-label={text.hidden}>
        <Fingerprint size={22} aria-hidden="true" />
      </span>
    )
  }
  const file = identity.role === 'hitler' ? 'role-hitler' : `role-${identity.role}-${identity.portrait}`
  return <img className={reveal ? 'sh-reveal' : undefined} src={pieceImage(file)} alt={text.role[identity.role]} />
}

export function PartyMembershipCard({ party, language }: Localized & { party?: Party }) {
  const text = secretHitlerText[language]
  return <img src={pieceImage(party ? `party-membership-${party}` : 'party-membership')}
    alt={`${text.membership} · ${party ? text.role[party] : text.hidden}`} />
}

export function PolicyTile({ party, language, onBoard = false }: Localized & {
  party?: Party
  onBoard?: boolean
}) {
  const text = secretHitlerText[language]
  const file = !party ? 'board-policy' : `${onBoard ? 'board-policy' : 'policy'}-${party}`
  return <img src={pieceImage(file)} alt={party ? text.role[party] : text.hidden} />
}

export function Ballot({ vote, language, reveal = false }: Localized & {
  vote?: VoteChoice
  reveal?: boolean
}) {
  const text = secretHitlerText[language]
  if (!vote) {
    return (
      <span className="sh-card-back sh-card-back-ballot" role="img" aria-label={text.hidden}>
        <Vote size={20} aria-hidden="true" />
      </span>
    )
  }
  return <img className={reveal ? 'sh-reveal' : undefined} src={pieceImage(`vote-${vote}`)} alt={text.vote[vote]} />
}

export function OfficePlacard({ office, language }: Localized & { office: Office }) {
  return <span className="sh-placard" data-office={office}>{secretHitlerText[language].office[office]}</span>
}

export function PolicyPile({ pile, count, language }: Localized & {
  pile: 'draw' | 'discard'
  count: number
}) {
  const text = secretHitlerText[language]
  return (
    <figure className="sh-pile">
      <img src={pieceImage(`board-${pile}`)} alt="" />
      <figcaption>{text[pile]}<span>{text.cards(count)}</span></figcaption>
    </figure>
  )
}

export function PolicyFolder({ language }: Localized) {
  return (
    <div className="sh-folder" role="img" aria-label={secretHitlerText[language].folder}>
      <img src={pieceImage('policy-folder-back')} alt="" />
      <img src={pieceImage('policy-folder-cover-front')} alt="" />
    </div>
  )
}

export function VictoryBanner({ party, language }: Localized & { party: Party }) {
  return <img src={pieceImage(`victory-${party}-header`)} alt={secretHitlerText[language].victory[party]} />
}
