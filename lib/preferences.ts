'use client'

import { useCallback, useSyncExternalStore } from 'react'

export type CardTheme = 'minimal' | 'classic'
export type DisplayMode = 'text' | 'real'
export type GameMode = 'advanced' | 'professional' | 'master-thief'

export function normalizePlayerName(value: string) {
  return value.trim().slice(0, 20)
}

function choice<T extends string>(key: string, fallback: T, values: readonly T[]) {
  return {
    key,
    fallback,
    parse: (value: string) => values.find((option) => option === value) ?? fallback,
  }
}

export const preferences = {
  playerName: { key: 'gang-player-name', fallback: '', parse: normalizePlayerName },
  cardTheme: choice<CardTheme>('gang-card-theme', 'minimal', ['minimal', 'classic']),
  displayMode: choice<DisplayMode>('gang-display-mode', 'real', ['text', 'real']),
  handGuide: choice<'closed' | 'open'>('gang-hand-guide', 'closed', ['closed', 'open']),
  sound: choice<'on' | 'off'>('gang-sound', 'on', ['on', 'off']),
  gameMode: choice<GameMode>('gang-game-mode', 'advanced', ['advanced', 'professional', 'master-thief']),
}

type Preference<T extends string> = { key: string; fallback: T; parse: (value: string) => T }

const listeners = new Set<() => void>()
const memory = new Map<string, string>()
const pendingWrites = new Set<string>()

export function getPreference<T extends string>(preference: Preference<T>): T {
  if (typeof window === 'undefined') return preference.fallback
  const { key, fallback, parse } = preference
  if (!pendingWrites.has(key)) {
    try {
      const value = window.localStorage.getItem(key)
      if (value === null) memory.delete(key)
      else memory.set(key, value)
    } catch {
      // Use the last value available in this page.
    }
  }
  return parse(memory.get(key) ?? fallback)
}

export function setPreference<T extends string>(preference: Preference<T>, value: NoInfer<T>) {
  const { key, parse } = preference
  const clean = parse(value)
  memory.set(key, clean)
  let saved = false
  try {
    window.localStorage.setItem(key, clean)
    pendingWrites.delete(key)
    saved = true
  } catch {
    pendingWrites.add(key)
  }
  listeners.forEach((listener) => listener())
  return saved
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function usePreference<T extends string>(preference: Preference<T>) {
  const read = useCallback(() => getPreference(preference), [preference])
  const readServer = useCallback(() => preference.fallback, [preference])
  return useSyncExternalStore(subscribe, read, readServer)
}
