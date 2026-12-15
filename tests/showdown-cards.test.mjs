import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitBestCards } from '../lib/showdown-cards.ts'

const categories = [
  ['Carte haute (As)', [1, 13, 11, 9, 6], 0],
  ['Paire', [13, 26, 27, 50, 48], 2],
  ['Double paire', [13, 26, 48, 35, 21], 4],
  ['Brelan', [13, 26, 39, 27, 50], 3],
  ['Quinte', [5, 17, 29, 41, 1], 5],
  ['Couleur', [1, 13, 10, 7, 4], 5],
  ['Full', [9, 22, 35, 13, 26], 5],
  ['Carré', [9, 22, 35, 48, 1], 4],
  ['Quinte flush', [1, 13, 12, 11, 10], 5],
]

for (const [category, bestCards, combinationSize] of categories) {
  test(`splits ${category} without reordering the evaluated cards`, () => {
    const { combination, kickers } = splitBestCards(category, Object.freeze(bestCards))
    assert.equal(combination.length, combinationSize)
    assert.equal(kickers.length, 5 - combinationSize)
    assert.deepEqual([...combination, ...kickers], bestCards)
  })
}

test('issue #19 example with a shared pair', () => {
  assert.deepEqual(splitBestCards('Paire', [13, 26, 27, 50, 48]), { combination: [13, 26], kickers: [27, 50, 48] })
  assert.deepEqual(splitBestCards('Paire', [13, 26, 12, 36, 48]), { combination: [13, 26], kickers: [12, 36, 48] })
  assert.deepEqual(splitBestCards('Double paire', [13, 26, 48, 35, 21]), { combination: [13, 26, 48, 35], kickers: [21] })
})

test('issue #19 example with high cards and one pair', () => {
  assert.deepEqual(splitBestCards('Carte haute (As)', [27, 13, 50, 48, 32]), { combination: [], kickers: [27, 13, 50, 48, 32] })
  assert.deepEqual(splitBestCards('Carte haute (Roi)', [13, 12, 36, 48, 32]), { combination: [], kickers: [13, 12, 36, 48, 32] })
  assert.deepEqual(splitBestCards('Paire', [35, 48, 13, 21, 32]), { combination: [35, 48], kickers: [13, 21, 32] })
})

test('historical reveals without evaluated cards have no breakdown', () => {
  assert.equal(splitBestCards('Paire'), null)
  assert.equal(splitBestCards('Paire', []), null)
  assert.equal(splitBestCards('Paire', [13, 26]), null)
})
