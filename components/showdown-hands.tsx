import { BellRing, Eye } from 'lucide-react'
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

export function ShowdownHands({ reveals, players, revealOrder = [], viewerId, nextPlayerId, openReveal = false, boardSize, variant }: ShowdownHandsProps) {
  const revealedIds = new Set(reveals.map((reveal) => reveal.playerId))
  const pendingIds = revealOrder.filter((id) => !revealedIds.has(id))
  if (!reveals.length && !pendingIds.length) return null

  const nameOf = (id: string) => players.find((player) => player.id === id)?.name ?? 'Joueur'
  const tokenOf = (id: string, fallback: number) => {
    const position = revealOrder.indexOf(id)
    return position === -1 ? fallback : position + 1
  }
  const rowCount = reveals.length + pendingIds.length
  const compact = variant === 'table' && rowCount > COMPACT_THRESHOLD
  const nextName = nextPlayerId ? nameOf(nextPlayerId) : ''
  const caption = nextPlayerId
    ? nextPlayerId === viewerId ? 'À vous de révéler votre main' : `Au tour de ${nextName} de révéler`
    : openReveal && pendingIds.length
      ? 'Alarme : les mains restantes peuvent être révélées dans n’importe quel ordre'
      : ''

  return <div className={`showdown-wrap showdown-wrap-${variant}`}>
    {caption && <p className={`showdown-caption ${nextPlayerId === viewerId ? 'is-you' : ''}`} role="status" aria-live="polite">
      <Eye size={13} aria-hidden="true"/>
      <span>{caption}</span>
      {nextPlayerId && <span className="showdown-caption-step">{reveals.length + 1} / {rowCount}</span>}
    </p>}
    <div className={`showdown-hands showdown-hands-${variant} ${compact ? 'showdown-hands-compact' : ''}`} role="table" aria-label="Mains révélées, dans l’ordre des jetons">
      <div className="showdown-row showdown-row-head" role="row">
        <span role="columnheader">Joueur</span>
        <span role="columnheader">Combinaison</span>
        <span role="columnheader">Main</span>
        <span role="columnheader">5 meilleures cartes</span>
      </div>
      {reveals.map((reveal, index) => {
        const name = nameOf(reveal.playerId)
        const pocketCards = reveal.cards.slice(0, Math.max(reveal.cards.length - boardSize, 0))
        const bestCards = reveal.bestCards ?? []
        const status = reveal.tripped ? 'is-tripped' : reveal.afterAlarm ? 'is-after-alarm' : ''

        return <div className={`showdown-row ${status}`} role="row" key={reveal.playerId}>
          <span className="showdown-name" role="cell">
            <span className="showdown-order" aria-label={`Jeton rouge ${tokenOf(reveal.playerId, index + 1)}`}>{tokenOf(reveal.playerId, index + 1)}</span>
            <span className="showdown-player">{name}</span>
            {reveal.tripped && <span className="showdown-tag showdown-tag-alarm"><BellRing size={10} aria-hidden="true"/> Alarme</span>}
            {reveal.afterAlarm && <span className="showdown-tag">Après l’alarme</span>}
          </span>
          <strong className="showdown-category" role="cell">{reveal.category}</strong>
          <span className="showdown-cards showdown-pocket" role="cell" aria-label={`Main de ${name}`}>
            {pocketCards.map((card) => <span className={`showdown-card ${bestCards.length && !bestCards.includes(card) ? 'is-unused' : ''}`} key={card}><Card value={card} small/></span>)}
          </span>
          <span className="showdown-cards showdown-best" role="cell" aria-label={`Cinq meilleures cartes de ${name}`}>
            {bestCards.length
              ? bestCards.map((card) => <span className={`showdown-card ${pocketCards.includes(card) ? 'is-pocket' : ''}`} key={card}><Card value={card} small/></span>)
              : <span className="showdown-missing">—</span>}
          </span>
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
  </div>
}
