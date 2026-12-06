import type { MatchDetail, MatchHistoryResult } from '../../../shared/match-history'

async function getHistory<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/auth/match-history${path}`, { signal })
  if (!response.ok) throw new Error('Match history request failed')
  return response.json()
}

function historyQuery(game: string, playerId?: string) {
  const query = new URLSearchParams()
  if (game) query.set('game', game)
  if (playerId) query.set('player', playerId)
  return query.size ? `?${query}` : ''
}

export function listMatchHistory(game: string, signal: AbortSignal, playerId?: string) {
  return getHistory<MatchHistoryResult>(historyQuery(game, playerId), signal)
}

export function getMatchDetail(matchId: string, signal: AbortSignal, playerId?: string) {
  return getHistory<MatchDetail>(`/${encodeURIComponent(matchId)}${historyQuery('', playerId)}`, signal)
}
