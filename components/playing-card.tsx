'use client'

import { Club, Diamond, Heart, Spade } from 'lucide-react'
import { useCardTheme } from './card-theme'

const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const suits = ['♠', '♥', '♣', '♦']
const suitNames = ['pique', 'cœur', 'trèfle', 'carreau']
const rankNames = ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi']
const classicSuits = [
  { code: 'S', Icon: Spade },
  { code: 'H', Icon: Heart },
  { code: 'C', Icon: Club },
  { code: 'D', Icon: Diamond },
]

function ClassicFace({ rank, rankIndex, suitIndex }: { rank: string; rankIndex: number; suitIndex: number }) {
  const { code, Icon } = classicSuits[suitIndex]
  const court = rankIndex >= 10
  const index = <>{rank}<Icon /></>
  const indexClass = rank === '10' ? 'classic-index classic-index-ten' : 'classic-index'
  const artClass = court ? 'classic-art classic-art-court' : 'classic-art'

  return <>
    <span className={indexClass} aria-hidden="true">{index}</span>
    <img className={artClass} src={`/cards/classic/${code}-${rank}.svg`} alt="" draggable={false} />
    {!court && <Icon className="classic-compact-pip" aria-hidden="true" />}
    <span className={`${indexClass} classic-index-bottom`} aria-hidden="true">{index}</span>
  </>
}

export function Card({ value, small = false }: { value: number; small?: boolean }) {
  const theme = useCardTheme()
  const normalized = (value - 1) % 52
  const rankIndex = normalized % 13
  const suitIndex = Math.floor(normalized / 13)
  const rank = ranks[rankIndex]
  const suit = suits[suitIndex]
  const red = suitIndex === 1 || suitIndex === 3

  return <div className={`hand-card ${small ? 'mini-hand-card' : ''} ${red ? 'red-card' : ''} ${theme === 'classic' ? 'card-classic' : ''}`} role="img" aria-label={`${rankNames[rankIndex]} de ${suitNames[suitIndex]}`}>
    {theme === 'classic' ? <ClassicFace rank={rank} rankIndex={rankIndex} suitIndex={suitIndex} /> : <>
      <span className="card-corner">{rank}<small>{suit}</small></span>
      <span className="card-suit">{suit}</span>
      <span className="card-corner card-corner-bottom">{rank}<small>{suit}</small></span>
    </>}
  </div>
}
