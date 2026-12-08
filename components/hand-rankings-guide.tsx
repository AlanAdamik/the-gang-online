'use client'

import { useState, type Ref } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Club, Diamond, Heart, Spade, X } from 'lucide-react'

const suits = {
  s: { Icon: Spade, name: 'pique', red: false },
  h: { Icon: Heart, name: 'cœur', red: true },
  c: { Icon: Club, name: 'trèfle', red: false },
  d: { Icon: Diamond, name: 'carreau', red: true },
}
const rankNames: Record<string, string> = { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet' }
type ExampleCard = `${number | 'A' | 'K' | 'Q' | 'J'}${keyof typeof suits}`
type Example = { name: string; groups: ExampleCard[][]; extras?: ExampleCard[]; tip: string }

const examples: Example[] = [
  { name: 'Quinte flush royale', groups: [['10h', 'Jh', 'Qh', 'Kh', 'Ah']], tip: 'Du 10 à l’as, dans la même couleur. C’est la plus haute quinte flush.' },
  { name: 'Quinte flush', groups: [['4c', '5c', '6c', '7c', '8c']], tip: 'Cinq cartes qui se suivent, toutes de la même couleur. La carte au sommet de la suite départage deux quintes flush.' },
  { name: 'Carré', groups: [['9s', '9h', '9c', '9d']], extras: ['Ks'], tip: 'Quatre cartes de même valeur. Comparez le carré, puis la cinquième carte.' },
  { name: 'Full', groups: [['7s', '7h', '7c'], ['Qd', 'Qh']], tip: 'Un brelan et une paire. Comparez d’abord le brelan, puis la paire.' },
  { name: 'Couleur', groups: [['As', 'Js', '8s', '5s', '2s']], tip: 'Cinq cartes du même symbole, par exemple cinq piques. Comparez leurs valeurs de la plus haute à la plus basse.' },
  { name: 'Quinte', groups: [['5s', '6d', '7c', '8h', '9s']], tip: 'Cinq valeurs qui se suivent. La carte au sommet de la suite départage deux quintes. L’as peut aussi commencer la suite as, 2, 3, 4, 5.' },
  { name: 'Brelan', groups: [['6s', '6h', '6d']], extras: ['Qc', '3s'], tip: 'Trois cartes de même valeur. Comparez le brelan, puis les deux autres cartes de la plus haute à la plus basse.' },
  { name: 'Double paire', groups: [['Js', 'Jh'], ['4c', '4d']], extras: ['8s'], tip: 'Deux paires de valeurs différentes. Comparez la paire la plus haute, puis l’autre paire, puis la cinquième carte.' },
  { name: 'Paire', groups: [['10s', '10d']], extras: ['Ah', '7c', '3d'], tip: 'Deux cartes de même valeur. À paire égale, comparez les trois autres cartes de la plus haute à la plus basse.' },
  { name: 'Carte haute', groups: [['Kh']], extras: ['Jd', '8c', '6h', '3s'], tip: 'Si aucune combinaison ne se forme, comparez la carte la plus haute, puis les suivantes dans l’ordre.' },
]

function GuideCard({ card }: { card: ExampleCard }) {
  const rank = card.slice(0, -1)
  const { Icon, name, red } = suits[card.slice(-1) as keyof typeof suits]
  return <span className={`hand-guide-card${red ? ' is-red' : ''}`} role="img" aria-label={`${rankNames[rank] ?? rank} de ${name}`}>
    <span aria-hidden="true">{rank}</span><Icon size={10} fill="currentColor" aria-hidden="true"/>
  </span>
}

export function HandRankingsGuide({ id, headingRef, onClose, onReturn }: { id: string; headingRef: Ref<HTMLHeadingElement>; onClose: () => void; onReturn: () => void }) {
  const [expanded, setExpanded] = useState<number | null>(null)

  return <aside id={id} className="hand-guide" aria-labelledby={`${id}-title`} onKeyDown={(event) => {
    if (event.key === 'Escape' && !document.fullscreenElement) {
      event.stopPropagation()
      onClose()
    }
  }}>
    <header className="hand-guide-header">
      <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1}>Force des mains</h2>
      <button type="button" className="hand-guide-close" onClick={onClose} aria-label="Fermer la force des mains"><X size={17} aria-hidden="true"/></button>
    </header>
    <p>À l’abattage, comptez votre meilleure combinaison de cinq cartes parmi vos cartes privées et les cartes communes.</p>
    <div className="hand-guide-scale" aria-hidden="true"><span>Plus forte</span><ArrowDown size={13}/></div>
    <ol className="hand-guide-list" role="list">
      {examples.map(({ name, groups, extras, tip }, index) => {
        const open = expanded === index
        const tipId = `${id}-tip-${index}`
        return <li key={name}>
          <button type="button" className="hand-guide-row" aria-expanded={open} aria-controls={tipId} onClick={() => setExpanded(open ? null : index)}>
            <span className="hand-guide-name">{name}</span>
            <span className="hand-guide-cards">
              {groups.map((group) => <span className="hand-guide-group" key={group[0]}>{group.map((card) => <GuideCard card={card} key={card}/>)}</span>)}
              {extras && <span className="hand-guide-group hand-guide-extras">{extras.map((card) => <GuideCard card={card} key={card}/>)}</span>}
            </span>
            <ChevronDown className="hand-guide-chevron" size={14} aria-hidden="true"/>
          </button>
          <p id={tipId} className="hand-guide-tip" hidden={!open}>{tip}</p>
        </li>
      })}
    </ol>
    <div className="hand-guide-scale" aria-hidden="true"><span>Plus faible</span></div>
    <p>Si les cinq valeurs sont à égalité, les deux mains peuvent être révélées dans n’importe quel ordre.</p>
    <button type="button" className="hand-guide-return" onClick={onReturn}><ArrowUp size={14} aria-hidden="true"/> Revenir à la table</button>
  </aside>
}
