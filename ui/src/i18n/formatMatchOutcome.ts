import type { MatchOutcome } from '../../../shared/match-history'
import { translations, type Language } from './translations'

const ordinals = new Intl.PluralRules('en', { type: 'ordinal' })
const suffixes = { one: 'st', two: 'nd', few: 'rd', zero: 'th', many: 'th', other: 'th' }

export function formatMatchOutcome(outcome: MatchOutcome, language: Language) {
  const { rank } = outcome
  if (typeof rank !== 'number') {
    const messages = translations[language]
    return outcome.status === 'forfeited' ? messages.matchForfeited : messages.matchAbandoned
  }
  if (language === 'ko') return `${rank}위`
  return `${rank}${suffixes[ordinals.select(rank)]}`
}
