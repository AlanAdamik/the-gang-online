'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BellRing, Eye } from 'lucide-react'
import { splitBestCards } from '../lib/showdown-cards'
import { Card } from './playing-card'

export type ShowdownReveal = {
  playerId: string
  cards: number[]
  category: string
  score: number
  bestCards?: number[]
  tripped?: boolean
  afterAlarm?: boolean
}

type ShowdownHandsProps = {
  reveals: ShowdownReveal[]
  players: { id: string; name: string }[]
  revealOrder?: string[]
  viewerId?: string
  nextPlayerId?: string
  openReveal?: boolean
  boardSize: number
  variant: 'table' | 'panel'
}

const COMPACT_THRESHOLD = 4
const POPUP_HOLD_MS = 2200
const POPUP_FLY_MS = 650

function useRevealQueue(reveals: ShowdownReveal[]) {
  const seenRef = useRef<Set<string> | null>(null)
  const [queue, setQueue] = useState<string[]>([])

  useEffect(() => {
    const ids = reveals.map((reveal) => reveal.playerId)
    if (!seenRef.current) {
      seenRef.current = new Set(ids)
      return
    }
    const seen = seenRef.current
    const fresh = ids.filter((id) => !seen.has(id))
    if (!ids.length) seen.clear()
    if (!fresh.length) return
    fresh.forEach((id) => seen.add(id))
    setQueue((current) => [...current, ...fresh])
  }, [reveals])

  const finish = () => setQueue((current) => current.slice(1))
  return { activeId: queue[0], finish }
}

function rowRect(row: HTMLElement) {
  const own = row.getBoundingClientRect()
  if (own.width && own.height) return own
  const cells = Array.from(row.children).map((cell) => cell.getBoundingClientRect()).filter((rect) => rect.width && rect.height)
  if (!cells.length) return null
  const left = Math.min(...cells.map((rect) => rect.left))
  const top = Math.min(...cells.map((rect) => rect.top))
  const right = Math.max(...cells.map((rect) => rect.right))
  const bottom = Math.max(...cells.map((rect) => rect.bottom))
  return new DOMRect(left, top, right - left, bottom - top)
}

type RevealPopupProps = {
  reveal: ShowdownReveal
  name: string
  token: number
  isYou: boolean
  pocketCards: number[]
  getTarget: () => HTMLElement | null
  onDone: () => void
}

const cardGroupLabels = {
  pocket: 'Main',
  combination: 'Combinaison',
  kickers: 'Kickers',
}

function RevealCardGroups({ reveal, pocketCards, popup = false }: {
  reveal: ShowdownReveal
  pocketCards: number[]
  popup?: boolean
}) {
  const groups = splitBestCards(reveal.category, reveal.bestCards)
  const prefix = popup ? 'reveal-popup' : 'showdown'
  let evaluatedIndex = 0

  return (['pocket', 'combination', 'kickers'] as const).map((group) => {
    const isPocketGroup = group === 'pocket'
    const cards = isPocketGroup ? pocketCards : groups?.[group] ?? []
    const label = cardGroupLabels[group]
    const emptyLabel = groups || isPocketGroup
      ? { pocket: 'Aucune carte', combination: 'Aucune combinaison', kickers: 'Aucun kicker' }[group]
      : 'Cartes indisponibles'

    return <div
      key={group}
      className={`${prefix}-group ${prefix}-${group}`}
      role={popup ? 'group' : 'cell'}
      aria-label={label}
    >
      <span className={`${prefix}-label`} aria-hidden="true">{label}</span>
      <div className={`${prefix}-cards`}>
        {cards.length ? cards.map((card, index) => {
          const unused = isPocketGroup && groups && !reveal.bestCards?.includes(card)
          const fromPocket = !isPocketGroup && pocketCards.includes(card)
          const delay = isPocketGroup ? 180 + index * 90 : 360 + evaluatedIndex++ * 70
          return <span
            key={card}
            className={`${prefix}-card${unused ? ' is-unused' : ''}${fromPocket ? ' is-pocket' : ''}`}
            style={popup ? { animationDelay: `${delay}ms` } : undefined}
          >
            <Card value={card} small={!popup || !isPocketGroup}/>
          </span>
        }) : <span className={`${prefix}-missing`} role="img" aria-label={emptyLabel}>—</span>}
      </div>
    </div>
  })
}

function RevealPopup({ reveal, name, token, isYou, pocketCards, getTarget, onDone }: RevealPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(onDone)
  const skipRef = useRef<() => void>(() => {})
  doneRef.current = onDone
  const [container, setContainer] = useState<HTMLElement>(() => document.fullscreenElement as HTMLElement ?? document.body)

  useEffect(() => {
    const sync = () => setContainer(document.fullscreenElement as HTMLElement ?? document.body)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useLayoutEffect(() => {
    const popup = popupRef.current
    if (!popup) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let cancelled = false
    let flying = false
    let holdTimer = 0
    let current: Animation | undefined

    const flyToRow = () => {
      if (cancelled || flying) return
      flying = true
      window.clearTimeout(holdTimer)
      current?.cancel()
      const target = getTarget()
      const from = popup.getBoundingClientRect()
      let keyframes: Keyframe[]
      const to = target ? rowRect(target) : null
      if (to && !reduced) {
        const dx = to.left + to.width / 2 - (from.left + from.width / 2)
        const dy = to.top + to.height / 2 - (from.top + from.height / 2)
        const scale = Math.max(Math.min(to.width / from.width, to.height / from.height, 1), 0.15)
        keyframes = [
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${scale})`, opacity: 0.35 },
        ]
      } else {
        keyframes = [{ opacity: 1 }, { opacity: 0 }]
      }
      current = popup.animate(keyframes, { duration: reduced ? 200 : POPUP_FLY_MS, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' })
      current.onfinish = () => { if (!cancelled) doneRef.current() }
    }

    skipRef.current = flyToRow
    current = popup.animate(
      reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
            { transform: 'translate(-50%, -50%) scale(1.04)', opacity: 1, offset: 0.7 },
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          ],
      { duration: reduced ? 150 : 420, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' },
    )
    holdTimer = window.setTimeout(flyToRow, POPUP_HOLD_MS)

    return () => {
      cancelled = true
      window.clearTimeout(holdTimer)
      current?.cancel()
    }
  }, [getTarget, container])

  const status = reveal.tripped ? 'is-tripped' : reveal.afterAlarm ? 'is-after-alarm' : ''

  return createPortal(
    <div className="reveal-popup-layer">
      <div
        ref={popupRef}
        className={`reveal-popup ${status}`}
        role="dialog"
        aria-live="assertive"
        aria-label={`${name} révèle ${reveal.category}`}
      >
        <div className="reveal-popup-head">
          <span className="reveal-popup-token" aria-label={`Jeton rouge ${token}`}>{token}</span>
          <span className="reveal-popup-name">{isYou ? `${name} (vous)` : name}</span>
          {reveal.tripped && <span className="reveal-popup-alarm"><BellRing size={13} aria-hidden="true"/> Alarme</span>}
          {reveal.afterAlarm && <span className="reveal-popup-note">Après l’alarme</span>}
        </div>
        <strong className="reveal-popup-category">{reveal.category}</strong>
        <div className="reveal-popup-hands">
          <RevealCardGroups reveal={reveal} pocketCards={pocketCards} popup/>
        </div>
        <p className="reveal-popup-hint">À combinaison égale, les kickers départagent les mains.</p>
        <button type="button" className="reveal-popup-skip" onClick={() => skipRef.current()}>Continuer</button>
      </div>
    </div>,
    container,
  )
}

export function ShowdownHands({ reveals, players, revealOrder = [], viewerId, nextPlayerId, openReveal = false, boardSize, variant }: ShowdownHandsProps) {
  const { activeId, finish } = useRevealQueue(reveals)
  const rowRefs = useRef(new Map<string, HTMLDivElement>())
  const getTargetRef = useRef<() => HTMLElement | null>(() => null)
  getTargetRef.current = () => (activeId ? rowRefs.current.get(activeId) ?? null : null)
  
  const [getTarget] = useState(() => () => getTargetRef.current())

  const revealedIds = new Set(reveals.map((reveal) => reveal.playerId))
  const pendingIds = revealOrder.filter((id) => !revealedIds.has(id))
  if (!reveals.length && !pendingIds.length) return null

  const nameOf = (id: string) => players.find((player) => player.id === id)?.name ?? 'Joueur'
  const tokenOf = (id: string, fallback: number) => {
    const position = revealOrder.indexOf(id)
    return position === -1 ? fallback : position + 1
  }
  const pocketOf = (reveal: ShowdownReveal) => reveal.cards.slice(0, Math.max(reveal.cards.length - boardSize, 0))
  const rowCount = reveals.length + pendingIds.length
  const compact = variant === 'table' && rowCount > COMPACT_THRESHOLD
  const nextName = nextPlayerId ? nameOf(nextPlayerId) : ''
  const caption = nextPlayerId
    ? nextPlayerId === viewerId ? 'À vous de révéler votre main' : `Au tour de ${nextName} de révéler`
    : openReveal && pendingIds.length
      ? 'Alarme : les mains restantes peuvent être révélées dans n’importe quel ordre'
      : ''
  const activeIndex = reveals.findIndex((reveal) => reveal.playerId === activeId)
  const activeReveal = activeIndex === -1 ? undefined : reveals[activeIndex]

  return <div className={`showdown-wrap showdown-wrap-${variant}`}>
    {caption && <p className={`showdown-caption ${nextPlayerId === viewerId ? 'is-you' : ''}`} role="status" aria-live="polite">
      <Eye size={13} aria-hidden="true"/>
      <span>{caption}</span>
      {nextPlayerId && <span className="showdown-caption-step">{reveals.length + 1} / {rowCount}</span>}
    </p>}
    <div className={`showdown-hands showdown-hands-${variant} ${compact ? 'showdown-hands-compact' : ''}`} role="table" aria-label="Mains révélées, dans l’ordre des jetons">
      <div className="showdown-row showdown-row-head" role="row">
        <span role="columnheader">Joueur</span>
        {Object.values(cardGroupLabels).map((label) => <span key={label} role="columnheader">{label}</span>)}
      </div>
      {reveals.map((reveal, index) => {
        const name = nameOf(reveal.playerId)
        const pocketCards = pocketOf(reveal)
        const status = reveal.tripped ? 'is-tripped' : reveal.afterAlarm ? 'is-after-alarm' : ''
        const awaitingPopup = reveal.playerId === activeId

        return <div
          className={`showdown-row ${status} ${awaitingPopup ? 'is-awaiting-popup' : ''}`}
          role="row"
          key={reveal.playerId}
          ref={(node) => { if (node) rowRefs.current.set(reveal.playerId, node); else rowRefs.current.delete(reveal.playerId) }}
        >
          <div className="showdown-identity" role="cell">
            <div className="showdown-name">
              <span className="showdown-order" aria-label={`Jeton rouge ${tokenOf(reveal.playerId, index + 1)}`}>{tokenOf(reveal.playerId, index + 1)}</span>
              <span className="showdown-player" title={name}>{name}</span>
              {reveal.tripped && <span className="showdown-tag showdown-tag-alarm"><BellRing size={10} aria-hidden="true"/> Alarme</span>}
              {reveal.afterAlarm && <span className="showdown-tag">Après l’alarme</span>}
            </div>
            <strong className="showdown-category">{reveal.category}</strong>
          </div>
          <RevealCardGroups reveal={reveal} pocketCards={pocketCards}/>
        </div>
      })}
      {pendingIds.map((id) => {
        const isNext = id === nextPlayerId
        const isYou = id === viewerId
        const label = isNext ? isYou ? 'À vous' : 'À son tour' : openReveal ? isYou ? 'Vous pouvez révéler' : 'Peut révéler' : 'En attente'
        return <div className={`showdown-row is-pending ${isNext ? 'is-next' : ''}`} role="row" key={id}>
          <span className="showdown-name" role="cell">
            <span className="showdown-order" aria-label={`Jeton rouge ${tokenOf(id, 0)}`}>{tokenOf(id, 0)}</span>
            <span className="showdown-player">{isYou ? `${nameOf(id)} (vous)` : nameOf(id)}</span>
          </span>
          <span className="showdown-pending-status" role="cell">{label}</span>
        </div>
      })}
    </div>
    {activeReveal && <RevealPopup
      key={activeReveal.playerId}
      reveal={activeReveal}
      name={nameOf(activeReveal.playerId)}
      token={tokenOf(activeReveal.playerId, activeIndex + 1)}
      isYou={activeReveal.playerId === viewerId}
      pocketCards={pocketOf(activeReveal)}
      getTarget={getTarget}
      onDone={finish}
    />}
  </div>
}
