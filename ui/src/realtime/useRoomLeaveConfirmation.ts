import { useEffect, useState, type RefObject } from 'react'

export type RoomNavigationGuard = RefObject<((destination: string) => void) | null>

export function useRoomLeaveConfirmation(hasRoom: boolean, guardRef: RoomNavigationGuard) {
  const [leaveDestination, setLeaveDestination] = useState<string | null>(null)

  useEffect(() => {
    if (!hasRoom) return
    guardRef.current = setLeaveDestination
    return () => {
      guardRef.current = null
    }
  }, [hasRoom, guardRef])

  return { leaveDestination, setLeaveDestination }
}
