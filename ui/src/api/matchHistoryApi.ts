import type { MatchDetail, MatchHistoryResult } from '../../../shared/match-history'

async function getHistory<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/auth/match-history${path}`, { signal })
  if (!response.ok) throw new Error('Match history request failed')
  return response.json()
}

export function listMatchHistory(game: string, signal: AbortSignal) {
  const query = game ? `?${new URLSearchParams({ game })}` : ''
  return getHistory<MatchHistoryResult>(query, signal)
}

export function getMatchDetail(matchId: string, signal: AbortSignal) {
  return getHistory<MatchDetail>(`/${encodeURIComponent(matchId)}`, signal)
}
