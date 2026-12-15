const combinationSizes = new Map([
  ['Carte haute', 0],
  ['Paire', 2],
  ['Double paire', 4],
  ['Brelan', 3],
  ['Quinte', 5],
  ['Couleur', 5],
  ['Full', 5],
  ['Carré', 4],
  ['Quinte flush', 5],
])

export function splitBestCards(category: string, bestCards?: readonly number[]) {
  const size = combinationSizes.get(category.replace(/^Carte haute \(.+\)$/, 'Carte haute'))
  if (size === undefined || bestCards?.length !== 5) return null

  // The evaluator puts made groups first and the remaining cards in descending rank order.
  return { combination: bestCards.slice(0, size), kickers: bestCards.slice(size) }
}
