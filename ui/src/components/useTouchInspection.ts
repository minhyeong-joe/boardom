import { useSyncExternalStore } from 'react'

const query = typeof window === 'undefined' ? undefined : window.matchMedia('(hover: none) and (pointer: coarse)')

function subscribe(listener: () => void) {
  query?.addEventListener('change', listener)
  return () => query?.removeEventListener('change', listener)
}

function getSnapshot() {
  return query?.matches ?? false
}

export function useTouchInspection() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
