import { createContext, useSyncExternalStore } from 'react'

export const PhoneBack = createContext<((undo: () => void) => void) | null>(null)

const media = matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 499px)')

function subscribe(change: () => void) {
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}

export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => media.matches)
}
