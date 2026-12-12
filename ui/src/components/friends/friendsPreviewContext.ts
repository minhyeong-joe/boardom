import { createContext, useContext } from 'react'
import type { FriendsPreview } from './FriendsPreviewProvider'

export const FriendsPreviewContext = createContext<FriendsPreview | null>(null)

export function useFriendsPreview() {
  return useContext(FriendsPreviewContext)
}
