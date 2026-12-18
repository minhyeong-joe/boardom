import { createContext, useContext, useLayoutEffect } from 'react'

export const ACHIEVEMENT_RESULT_TOASTER_ID = 'achievement-result'
export const AchievementResultContext = createContext<(matchId: string, pending: boolean) => void>(() => {})

export function useAchievementResult(matchId: string | undefined) {
  const setPending = useContext(AchievementResultContext)
  useLayoutEffect(() => {
    if (!matchId) return
    setPending(matchId, true)
    return () => setPending(matchId, false)
  }, [matchId, setPending])
}
