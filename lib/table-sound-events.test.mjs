import assert from 'node:assert/strict'
import test from 'node:test'
import { ChipSoundCursor, describeTableChange, legacyChipSounds } from './table-sound-events.ts'

const ranking = { status: 'playing', phase: 'ranking', round: 1, players: [] }

function pick(sequence, playerId, value, details = {}) {
  return { sequence, type: 'token_picked', details: { round: 1, playerId, value, ...details } }
}

test('ordered moves track theft by player ID and only sound once per sequence', () => {
  const cursor = new ChipSoundCursor()
  const first = pick(1, 'viewer', 2)
  assert.deepEqual(cursor.consume([first], 'viewer', false), [])
  const batched = [first, pick(2, 'other', 2, { displacedPlayerName: 'Camille' }), pick(3, 'viewer', 3)]
  assert.deepEqual(cursor.consume(batched, 'viewer', true), [
    { cue: 'stolen', remote: false },
    { cue: 'chip', remote: false },
  ])
  assert.deepEqual(cursor.consume(batched, 'viewer', true), [])
})

test('swaps release the old chip, and a fresh heist clears old ownership', () => {
  const cursor = new ChipSoundCursor()
  const events = [
    pick(1, 'viewer', 1),
    pick(2, 'viewer', 2, { previousValue: 1 }),
    pick(3, 'other', 1),
    { sequence: 4, type: 'heist_started', details: {} },
    pick(5, 'other', 2),
  ]
  assert.deepEqual(cursor.consume(events, 'viewer', true), [
    { cue: 'chip', remote: false },
    { cue: 'exchange', remote: false },
    { cue: 'chip', remote: true },
    { cue: 'chip', remote: true },
  ])
})

test('legacy rooms use the personal notice once and ignore token removal', () => {
  const before = { ...ranking, tokenHistory: [{ round: 1, value: 1, playerId: 'viewer' }] }
  const after = {
    ...ranking,
    tokenHistory: [{ round: 1, value: 1, playerId: 'other' }],
    tokenStealNotice: { value: 1, targetPlayerId: 'viewer', createdAt: 10 },
  }
  assert.deepEqual(legacyChipSounds(before, after, 'viewer'), [{ cue: 'stolen', remote: false }])
  assert.deepEqual(legacyChipSounds(after, { ...after, tokenHistory: [] }, 'viewer'), [])
})

test('a deal with an early flop and a double board reveal use their card counts', () => {
  const before = { ...ranking, status: 'lobby' }
  const flop = { ...ranking, round: 2, communityCards: [1, 2, 3] }
  assert.deepEqual(describeTableChange(before, flop, false, false), {
    deal: true, boardStart: 0, boardCards: 3, hands: 0, outcome: undefined, turn: false,
  })
  const double = describeTableChange(flop, { ...flop, round: 4, communityCards: [1, 2, 3, 4, 5] }, false, false)
  assert.equal(double.boardStart, 3)
  assert.equal(double.boardCards, 2)
})

test('the terminal hand has one outcome and later hands only add reveal sounds', () => {
  const reveal = { ...ranking, phase: 'reveal', reveals: [{ playerId: 'first' }] }
  const final = {
    ...reveal, status: 'finished', phase: 'result', outcome: 'failed',
    reveals: [...reveal.reveals, { playerId: 'second' }],
  }
  const resolution = describeTableChange(reveal, final, true, false)
  assert.equal(resolution.hands, 1)
  assert.equal(resolution.outcome, 'finalAlarm')
  const later = describeTableChange(final, { ...final, reveals: [...final.reveals, { playerId: 'last' }] }, false, false)
  assert.equal(later.hands, 1)
  assert.equal(later.outcome, undefined)
})

test('security failure can raise an alarm without a hand reveal', () => {
  const challenge = { ...ranking, phase: 'challenge' }
  const change = describeTableChange(challenge, { ...challenge, phase: 'result', outcome: 'failed' }, false, false)
  assert.equal(change.hands, 0)
  assert.equal(change.outcome, 'alarm')
})

test('a late viewer can silently build chip ownership before hearing fresh moves', () => {
  const cursor = new ChipSoundCursor()
  const history = [pick(1, 'one', 1), pick(2, 'viewer', 2)]
  assert.deepEqual(cursor.consume(history, 'viewer', false), [])
  assert.deepEqual(cursor.consume(history, 'viewer', true), [])
  const current = [...history, pick(3, 'one', 2, { previousValue: 1, displacedPlayerName: 'Camille' })]
  assert.deepEqual(cursor.consume(current, 'viewer', true), [{ cue: 'stolen', remote: false }])
})
