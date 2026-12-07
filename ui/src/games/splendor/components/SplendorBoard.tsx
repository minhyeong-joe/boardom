import {
  SPLENDOR_GEMS, SPLENDOR_MARKET_SIZE, SPLENDOR_MAX_NOBLES, SPLENDOR_TIERS,
  type SplendorBoardState,
} from '../../../../../shared/splendor-room.mjs'
import type { Language } from '../../../i18n/translations'
import { splendorRoomText, splendorText } from '../i18n'
import { Card } from './Card'
import { Gem } from './Gem'
import { Noble } from './Noble'

export function SplendorBoard({ board, language }: { board: SplendorBoardState | null; language: Language }) {
  const labels = splendorRoomText[language]
  const text = splendorText[language]

  return (
    <section className="splendor-market" aria-label={labels.board}>
      <div className="splendor-nobles" aria-label={labels.nobles}>
        {board
          ? board.nobles.map((noble) => <Noble key={noble} noble={noble} label={labels.nobles} className="splendor-noble" />)
          : Array.from({ length: SPLENDOR_MAX_NOBLES }, (_, index) => <span key={index} className="splendor-placeholder splendor-noble" />)}
      </div>

      {SPLENDOR_TIERS.map((tier) => (
        <div key={tier} className="splendor-market-row" aria-label={text.level(tier)}>
          <div className="splendor-deck">
            <span className="splendor-level" aria-hidden="true">{text.level(tier)}</span>
            <Card tier={tier} alt={text.level(tier)} className="splendor-market-card" />
          </div>
          {Array.from({ length: SPLENDOR_MARKET_SIZE }, (_, index) => {
            const card = board?.market[tier][index]
            return card
              ? <Card key={index} {...card} alt={`${text.level(tier)} · ${text.gems[card.bonus]}`} className="splendor-market-card" />
              : <span key={index} className="splendor-placeholder splendor-market-card" />
          })}
        </div>
      ))}

      <ul className="splendor-gem-supply" aria-label={labels.supply}>
        {SPLENDOR_GEMS.map((gem) => (
          <li key={gem}>
            <Gem gem={gem} alt={text.gems[gem]} />
            {board && <span className="splendor-token-count">{board.supply[gem]}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
