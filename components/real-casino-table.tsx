'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { HelpCircle, LockOpen, Maximize, Minimize, Siren } from 'lucide-react'
import { preferences, setPreference, usePreference } from '../lib/preferences'
import { HandRankingsGuide } from './hand-rankings-guide'
import { Card } from './playing-card'
import { ShowdownHands, type ShowdownReveal } from './showdown-hands'
import { TokenFlightLayer, seatAnchor, useTokenFlights } from './token-flights'

type CasinoPlayer = {
  id: string
  name: string
  cards: number[]
  tokenPicks?: { round: number; value: number }[]
}

type RealCasinoTableProps = {
  players: CasinoPlayer[]
  board: number[]
  playerId: string
  phase?: 'ranking' | 'challenge' | 'reveal' | 'result'
  reveals: ShowdownReveal[]
  outcome?: 'success' | 'failed'
  gameOver?: boolean
  nextPlayerId?: string
  revealOrder?: string[]
  openReveal?: boolean
  canRevealOwn?: boolean
  burningCard: boolean
  tokenPicker?: ReactNode
  modifiers?: ReactNode
  tableAction?: ReactNode
  revealBusy: boolean
  onRevealHand: () => void
  notices?: ReactNode
  scoreboard?: ReactNode
  settings?: ReactNode
  soundToggle: ReactNode
  lockedTokenForRound?: (round: number) => number | null
  round?: number
}

function SeatTokens({ player, label, lockedTokenForRound }: { player: CasinoPlayer; label: string; lockedTokenForRound?: (round: number) => number | null }) {
  return <div className="casino-seat-token-history" aria-label={label} data-token-anchor={seatAnchor(player.id)}>
    {(player.tokenPicks ?? []).slice().sort((a, b) => a.round - b.round).map((token) => {
      const locked = lockedTokenForRound?.(token.round) === token.value
      return <span className={`casino-seat-history-chip chip-${roundColors[token.round - 1] ?? 'red'} ${locked ? 'is-locked' : ''}`} key={`${player.id}-${token.round}`} data-token-anchor={seatAnchor(player.id, token.round)} aria-label={`Manche ${token.round}, jeton ${token.value}${locked ? ', verrouillé' : ''}`} title={`Manche ${token.round}${locked ? ' · verrouillé' : ''}`}>
        {token.value}
      </span>
    })}
  </div>
}

const roundColors = ['white', 'yellow', 'orange', 'red']
const opponentSeats = [
  { left: 50, top: 9 },
  { left: 78, top: 24 },
  { left: 84, top: 50 },
  { left: 22, top: 24 },
  { left: 16, top: 50 },
]

function CardBack() {
  return <div className="casino-card-back" aria-label="Carte face cachée"><span>✳</span></div>
}

export function RealCasinoTable({ players, board, playerId, phase, reveals, nextPlayerId, revealOrder = [], openReveal = false, canRevealOwn = false, burningCard, tokenPicker, modifiers, tableAction, revealBusy, onRevealHand, outcome, gameOver = false, notices, scoreboard, settings, soundToggle, lockedTokenForRound, round }: RealCasinoTableProps) {
  const layoutRef = useRef<HTMLDivElement>(null)
  const guideButtonRef = useRef<HTMLButtonElement>(null)
  const guideHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusGuideOnOpen = useRef(false)
  const guideId = useId()
  const surfaceRef = useRef<HTMLDivElement>(null)
  const { flights, receivingSeats, completeFlight } = useTokenFlights({ surfaceRef, players, round, active: phase === 'ranking' && Boolean(tokenPicker), color: roundColors[(round ?? 1) - 1] ?? 'red' })
  const [isFullscreen, setIsFullscreen] = useState(false)
  const showRankings = usePreference(preferences.handGuide) === 'open'

  useLayoutEffect(() => {
    if (showRankings && focusGuideOnOpen.current) {
      focusGuideOnOpen.current = false
      guideHeadingRef.current?.focus()
    }
  }, [showRankings])

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === layoutRef.current)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  function focusGuideButton() {
    guideButtonRef.current?.focus()
  }

  function closeGuide() {
    setPreference(preferences.handGuide, 'closed')
    focusGuideButton()
  }

  function toggleGuide() {
    if (showRankings) {
      closeGuide()
    } else {
      focusGuideOnOpen.current = true
      setPreference(preferences.handGuide, 'open')
    }
  }

  async function toggleFullscreen() {
    const layout = layoutRef.current
    if (!layout) return
    try {
      if (document.fullscreenElement === layout) await document.exitFullscreen()
      else await layout.requestFullscreen?.()
    } catch {
      // The browser may reject the request. The fullscreenchange event controls the UI state.
    }
  }

  const opponents = players.filter((player) => player.id !== playerId)
  const fullscreenLabel = isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'

  const stage = <section className="real-table-stage" aria-label="Table de casino en direct">
    {scoreboard && <div className="casino-table-scoreboard">{scoreboard}</div>}
    <div className="casino-table-controls">
      {settings}
      {soundToggle}
      <button ref={guideButtonRef} type="button" className="table-fullscreen-button table-help-button" onClick={toggleGuide} aria-expanded={showRankings} aria-controls={showRankings ? guideId : undefined} aria-label={showRankings ? 'Masquer la force des mains' : 'Afficher la force des mains'} title="Force des mains">
        <HelpCircle size={18} aria-hidden="true"/>
      </button>
      <button type="button" className="table-fullscreen-button" onClick={() => void toggleFullscreen()} aria-label={fullscreenLabel} title={fullscreenLabel}>
        {isFullscreen ? <Minimize size={17}/> : <Maximize size={17}/>}
      </button>
    </div>
    <div ref={surfaceRef} className={`casino-table-surface ${tokenPicker ? 'casino-table-surface-picking' : ''} ${phase === 'result' && outcome ? `casino-table-surface-${outcome}` : ''}`}>
      <div className="casino-table-felt" aria-hidden="true" />
      {opponents.map((player, index) => {
        const position = opponentSeats[Math.floor(index * opponentSeats.length / Math.max(opponents.length, 1))]
        const hasRevealed = reveals.some((reveal) => reveal.playerId === player.id)
        const cardsAreVisible = phase !== 'reveal' && phase !== 'result' && hasRevealed
        const isTheirTurn = phase === 'reveal' && nextPlayerId === player.id
        const mayRevealNow = openReveal && !hasRevealed && revealOrder.includes(player.id)

        return <article key={player.id} className={`casino-seat ${receivingSeats[player.id] ? 'is-receiving-token' : ''} ${isTheirTurn ? 'is-turn' : ''}`} style={{ left: `${position.left}%`, top: `${position.top}%` }} aria-label={`${player.name}${isTheirTurn ? ', c’est à son tour de révéler' : ''}`}>
          {isTheirTurn && <span className="casino-seat-turn-badge">À son tour</span>}
          {mayRevealNow && <span className="casino-seat-turn-badge is-open">Peut révéler</span>}
          <div className="casino-seat-name">{player.name}</div>
          {!player.tokenPicks?.length && <span className="casino-seat-waiting">{phase === 'reveal' ? isTheirTurn ? 'À son tour' : 'Attend de révéler' : 'Prêt à classer'}</span>}
          <div className={`casino-pocket-cards ${hasRevealed ? 'casino-pocket-cards-revealed' : ''}`} aria-label={cardsAreVisible ? `Cartes de ${player.name}` : `Cartes cachées de ${player.name}`}>
            {(cardsAreVisible ? player.cards : [0, 1]).map((value, cardIndex) => cardsAreVisible
              ? <Card key={`${player.id}-card-${cardIndex}-${value}`} value={value} small/>
              : <CardBack key={`${player.id}-back-${cardIndex}`}/>
            )}
          </div>
          <SeatTokens player={player} label={`Jetons de ${player.name} par manche`} lockedTokenForRound={lockedTokenForRound}/>
        </article>
      })}

      {(() => {
        const me = players.find((player) => player.id === playerId)
        if (!me) return null
        const hasRevealed = reveals.some((reveal) => reveal.playerId === me.id)

        const isMyTurn = phase === 'reveal' && nextPlayerId === me.id
        return <article className={`casino-seat casino-seat-you ${receivingSeats[me.id] ? 'is-receiving-token' : ''} ${isMyTurn ? 'is-turn' : ''}`} aria-label={`${me.name}, vous${isMyTurn ? ', c’est à vous de révéler' : ''}`}>
          <div className="casino-seat-name">{me.name}<span>VOUS</span></div>
          <div className={`casino-pocket-cards casino-pocket-cards-own ${hasRevealed ? 'casino-pocket-cards-revealed' : ''}`} aria-label={hasRevealed ? 'Vos cartes sont affichées au centre de la table' : 'Vos cartes privées'}>
            {hasRevealed ? [0, 1].map((cardIndex) => <CardBack key={`${me.id}-back-${cardIndex}`}/>) : me.cards.map((value, cardIndex) => <Card key={`${me.id}-card-${cardIndex}-${value}`} value={value} small/>)}
          </div>
          <SeatTokens player={me} label="Vos jetons par manche" lockedTokenForRound={lockedTokenForRound}/>
          {canRevealOwn && !hasRevealed && <button type="button" className="casino-reveal-button" disabled={revealBusy} onClick={onRevealHand}>
            {revealBusy ? 'Révélation…' : 'Révéler ma main'}
          </button>}
        </article>
      })()}

      <div className={`casino-board-center ${tokenPicker ? 'casino-board-center-picking' : ''} ${reveals.length && (phase === 'reveal' || phase === 'result') ? 'casino-board-center-revealing' : ''}`}>
        <span className="casino-board-kicker">LE TABLEAU COMMUN</span>
        <div className="casino-board-cards" aria-label={`Tableau commun, ${board.length} cartes sur 5`}>
          {board.length ? board.map((card, index) => <div className="casino-dealt-card" key={card} style={{ animationDelay: `${index * 85}ms` }}><Card value={card} small/></div>) : <span className="casino-board-empty">{phase === 'ranking' ? 'Les premières cartes vont bientôt tomber sur le tapis' : 'Le tableau apparaîtra ici'}</span>}
        </div>
        <span className="casino-board-count">{board.length} / 5 CARTES</span>
        {(phase === 'reveal' || phase === 'result') && <ShowdownHands reveals={reveals} players={players} revealOrder={revealOrder} viewerId={playerId} nextPlayerId={nextPlayerId} openReveal={openReveal} boardSize={board.length} variant="table"/>}
        {tableAction && <div className="casino-table-action">{tableAction}</div>}
        {burningCard && <div className="casino-burn-card" aria-hidden="true"><CardBack/></div>}
      </div>
      {phase === 'result' && outcome && <div className={`heist-outcome-burst ${outcome === 'success' ? 'is-success' : 'is-failed'}`} role="status" aria-live="polite">
        <span className="heist-outcome-icon">{outcome === 'success' ? <LockOpen size={30} aria-hidden="true"/> : <Siren size={30} aria-hidden="true"/>}</span>
        <strong>{outcome === 'success' ? 'Coffre ouvert' : gameOver ? 'Démasqués' : 'Alarme !'}</strong>
        <span>{outcome === 'success' ? 'Le casse est réussi' : gameOver ? 'Limite d’alarmes atteinte — partie terminée' : 'L’ordre des mains est rompu'}</span>
      </div>}
      {tokenPicker && <div className="casino-table-token-picker">{tokenPicker}</div>}
      {modifiers && <div className="casino-table-modifiers">{modifiers}</div>}
      <TokenFlightLayer flights={flights} onDone={completeFlight}/>
    </div>
  </section>

  return <div ref={layoutRef} className={`casino-table-layout${showRankings ? ' is-guide-open' : ''}`}>
    {notices}
    {stage}
    {showRankings && <HandRankingsGuide id={guideId} headingRef={guideHeadingRef} onClose={closeGuide} onReturn={focusGuideButton}/>}
  </div>
}
