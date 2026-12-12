import { Fingerprint, Vote } from 'lucide-react'
import { GameAssetDetails } from '../../components/GameAssetDetails'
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
type PieceAction = { onActivate: () => void; disabled?: boolean; pressed?: boolean }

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
  return <GameAssetDetails language={language} label={text.role[identity.role]} wrapperClassName="sh-inspect">
    <img className={reveal ? 'sh-reveal' : undefined} src={pieceImage(file)} alt="" />
  </GameAssetDetails>
}

export function PartyMembershipCard({ party, language }: Localized & { party?: Party }) {
  const text = secretHitlerText[language]
  return <GameAssetDetails language={language} label={`${text.membership} · ${party ? text.role[party] : text.hidden}`} wrapperClassName="sh-inspect">
    <img src={pieceImage(party ? `party-membership-${party}` : 'party-membership')} alt="" />
  </GameAssetDetails>
}

export function PolicyTile({ party, language, onBoard = false, action, wrapperClassName }: Localized & {
  party?: Party
  onBoard?: boolean
  action?: PieceAction
  wrapperClassName?: string
}) {
  const text = secretHitlerText[language]
  const file = !party ? 'board-policy' : `${onBoard ? 'board-policy' : 'policy'}-${party}`
  if (!party || onBoard) return <img src={pieceImage(file)} alt={party ? text.policy[party] : text.hidden} />
  return <GameAssetDetails language={language} label={text.policy[party]} wrapperClassName={wrapperClassName ?? 'sh-inspect'}
    onActivate={action?.onActivate} activationAttributes={{ disabled: action?.disabled, 'aria-pressed': action?.pressed }}>
    <img src={pieceImage(file)} alt="" />
    {action && <span className="sh-choice-label" aria-hidden="true">{text.policy[party]}</span>}
  </GameAssetDetails>
}

export function Ballot({ vote, language, reveal = false, action, wrapperClassName }: Localized & {
  vote?: VoteChoice
  reveal?: boolean
  action?: PieceAction
  wrapperClassName?: string
}) {
  const text = secretHitlerText[language]
  if (!vote) {
    return (
      <span className="sh-card-back sh-card-back-ballot" role="img" aria-label={text.hidden}>
        <Vote size={20} aria-hidden="true" />
      </span>
    )
  }
  return <GameAssetDetails language={language} label={text.vote[vote]} wrapperClassName={wrapperClassName ?? 'sh-inspect'}
    onActivate={action?.onActivate} activationAttributes={{ disabled: action?.disabled, 'aria-pressed': action?.pressed }}>
    <img className={reveal ? 'sh-reveal' : undefined} src={pieceImage(`vote-${vote}`)} alt="" />
    {action && <span className="sh-choice-label" aria-hidden="true">{text.vote[vote]}</span>}
  </GameAssetDetails>
}

export function OfficePlacard({ office, language, label }: Localized & { office: Office; label?: string }) {
  return <span className="sh-placard" data-office={office}>{label ?? secretHitlerText[language].office[office]}</span>
}

export function PolicyPile({ pile, count, language }: Localized & {
  pile: 'draw' | 'discard'
  count: number
}) {
  const text = secretHitlerText[language]
  return (
    <figure className="sh-pile">
      <GameAssetDetails language={language} label={`${text[pile]} · ${text.cards(count)}`} wrapperClassName="sh-inspect">
        <img src={pieceImage(`board-${pile}`)} alt="" />
      </GameAssetDetails>
      <figcaption>{text[pile]}<span>{text.cards(count)}</span></figcaption>
    </figure>
  )
}

export function PolicyFolder({ language }: Localized) {
  return (
    <GameAssetDetails language={language} label={secretHitlerText[language].folder} wrapperClassName="sh-inspect">
      <span className="sh-folder">
        <img src={pieceImage('policy-folder-back')} alt="" />
        <img src={pieceImage('policy-folder-cover-front')} alt="" />
      </span>
    </GameAssetDetails>
  )
}

export function VictoryBanner({ party, language }: Localized & { party: Party }) {
  return <GameAssetDetails language={language} label={secretHitlerText[language].victory[party]} wrapperClassName="sh-inspect">
    <img src={pieceImage(`victory-${party}-header`)} alt="" />
  </GameAssetDetails>
}
