import { createContext, useContext } from 'react'
import type { FriendsState } from './FriendsProvider'

export const FriendsContext = createContext<FriendsState | null>(null)

export function useFriends() {
  return useContext(FriendsContext)
}
