'use client'

import { useEffect, useRef, useState } from 'react'
import { useConvexConnectionState } from 'convex/react'
import { Volume2, VolumeX } from 'lucide-react'
import { getPreference, preferences, setPreference, usePreference } from '../lib/preferences'
import { TableAudio } from '../lib/table-audio'
import { ChipSoundCursor, describeTableChange, legacyChipSounds, type ChipLogEvent, type SoundRoom } from '../lib/table-sound-events'

export function useRoomAudio() {
  const [audio] = useState(() => new TableAudio())

  useEffect(() => {
    function unlock(event: Event) {
      if (event.isTrusted && getPreference(preferences.sound) === 'on') audio.resume()
    }

    function onVisibilityChange() {
      if (document.hidden) audio.stop()
      else if (getPreference(preferences.sound) === 'on') audio.resumeIfStarted()
    }

    const gestures = ['pointerup', 'click', 'keydown']
    for (const gesture of gestures) window.addEventListener(gesture, unlock, true)
    document.addEventListener('visibilitychange', onVisibilityChange)
    const stop = () => audio.stop()
    window.addEventListener('pagehide', stop)
    return () => {
      for (const gesture of gestures) window.removeEventListener(gesture, unlock, true)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', stop)
      audio.close()
    }
  }, [audio])

  return audio
}

type TableSoundOptions = {
  audio: TableAudio
  room: SoundRoom
  events?: readonly ChipLogEvent[]
  playerId: string
  myTurn: boolean
  realTable: boolean
}

export function useTableSound({ audio, room, events, playerId, myTurn, realTable }: TableSoundOptions) {
  const enabled = usePreference(preferences.sound) === 'on'
  const { isWebSocketConnected, connectionCount, connectionRetries } = useConvexConnectionState()
  const previous = useRef<{ room: SoundRoom; events?: readonly ChipLogEvent[]; myTurn: boolean; connectionCount: number; connectionRetries: number }>(null)
  const cursor = useRef<{ log: ChipSoundCursor; started: boolean }>(null)
  const rejoining = useRef(false)

  useEffect(() => {
    const before = previous.current
    previous.current = { room, events, myTurn, connectionCount, connectionRetries }
    if (!cursor.current || before?.room.gameLogId !== room.gameLogId) {
      cursor.current = { log: new ChipSoundCursor(), started: before?.room.status === 'lobby' }
    }
    if (!isWebSocketConnected || (before && before.connectionCount !== connectionCount)) rejoining.current = true
    const syncing = rejoining.current
    if (isWebSocketConnected && connectionRetries === 0 && before && (
      before.room !== room || before.events !== events || before.connectionRetries > 0
    )) {
      rejoining.current = false
    }

    const audible = Boolean(before) && enabled && isWebSocketConnected && !syncing && !document.hidden
    // The log can load after the room when joining or reloading a live table.
    const chips = events ? cursor.current.log.consume(events, playerId, audible && cursor.current.started) : []
    if (events) cursor.current.started = true
    if (!enabled || !isWebSocketConnected || syncing || document.hidden || room.status === 'lobby') audio.stop()
    if (!before || !audible || room.status === 'lobby') return

    const change = describeTableChange(before.room, room, before.myTurn, myTurn)
    if (change.deal) {
      audio.stop()
      audio.play('deal')
    }
    if (!room.gameLogId && !change.deal) chips.push(...legacyChipSounds(before.room, room, playerId))
    const chipTail = audio.playChips(chips)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const animated = realTable && !reducedMotion
    const boardDelay = Math.max(chipTail, change.deal ? 0.145 : 0, animated ? change.boardStart * 0.085 : 0)
    for (let index = 0; index < change.boardCards; index++) audio.play('card', boardDelay + index * 0.085, 0.79)

    // Let the first card in the reveal popup start turning before the hand cue.
    const handDelay = reducedMotion ? 0 : 0.18
    for (let index = 0; index < change.hands; index++) audio.play('hand', handDelay + index * 0.088)
    const afterHand = change.hands ? handDelay + (change.hands - 1) * 0.088 + 0.17 : 0
    if (change.outcome) audio.play(change.outcome, afterHand)
    else if (change.turn) audio.play('turn', Math.max(afterHand, chipTail))
  }, [audio, connectionCount, connectionRetries, enabled, events, isWebSocketConnected, myTurn, playerId, realTable, room])

  useEffect(() => () => audio.stop(), [audio])

  function toggle() {
    const next = enabled ? 'off' : 'on'
    if (next === 'off') audio.stop()
    setPreference(preferences.sound, next)
    if (next === 'on') audio.resume()
  }

  return { enabled, toggle }
}

export function SoundToggle({ enabled, toggle, toolbar = false }: { enabled: boolean; toggle: () => void; toolbar?: boolean }) {
  const Icon = enabled ? Volume2 : VolumeX
  return (
    <button
      type="button"
      className={toolbar ? 'table-fullscreen-button sound-toggle' : 'sound-toggle sound-toggle-label'}
      aria-label="Effets sonores"
      aria-pressed={enabled}
      title={enabled ? 'Couper les effets sonores' : 'Activer les effets sonores'}
      onClick={toggle}
    >
      <Icon size={17} aria-hidden="true"/>
      {!toolbar && <span>Son</span>}
    </button>
  )
}
