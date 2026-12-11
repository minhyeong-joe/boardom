import type { MatchDetail, MatchHistoryResult } from '../../../shared/match-history'
import type { SplendorMaxScore } from '../../../shared/splendor-room.mjs'

async function getHistory<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/auth/match-history${path}`, { signal })
  if (!response.ok) throw new Error('Match history request failed')
  return response.json()
}

function historyQuery(game: string, playerId?: string, maxScore?: SplendorMaxScore) {
  const query = new URLSearchParams()
  if (game) query.set('game', game)
  if (playerId) query.set('player', playerId)
  if (maxScore !== undefined) query.set('maxScore', String(maxScore))
  return query.size ? `?${query}` : ''
}

export function listMatchHistory(game: string, signal: AbortSignal, playerId?: string, maxScore?: SplendorMaxScore) {
  return getHistory<MatchHistoryResult>(historyQuery(game, playerId, maxScore), signal)
}

export function getMatchDetail(matchId: string, signal: AbortSignal, playerId?: string) {
  return getHistory<MatchDetail>(`/${encodeURIComponent(matchId)}${historyQuery('', playerId)}`, signal)
}
