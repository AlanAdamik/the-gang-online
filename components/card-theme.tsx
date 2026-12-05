'use client'

import { preferences, setPreference, usePreference, type CardTheme } from '../lib/preferences'

export function setCardTheme(theme: CardTheme) {
  setPreference(preferences.cardTheme, theme)
}

export function useCardTheme() {
  return usePreference(preferences.cardTheme)
}

export function CardThemeToggle() {
  const theme = useCardTheme()
  return <div className="game-view-toggle" role="group" aria-label="Choisir le style des cartes">
    <span>CARTES</span>
    <button type="button" aria-pressed={theme === 'minimal'} onClick={() => setCardTheme('minimal')}>Épurées</button>
    <button type="button" aria-pressed={theme === 'classic'} onClick={() => setCardTheme('classic')}>Classiques</button>
  </div>
}
