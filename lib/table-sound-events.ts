import type { ChipCue, TableCue } from './table-audio'

type TokenPick = { round: number; value: number }
type ChipOwner = TokenPick & { playerId: string }

export type SoundRoom = {
  status: 'lobby' | 'playing' | 'finished'
  phase?: 'ranking' | 'challenge' | 'reveal' | 'result'
  round: number
  gameLogId?: string
  communityCards?: readonly unknown[]
  reveals?: readonly { playerId: string }[]
  outcome?: 'success' | 'failed'
  tokenHistory?: readonly ChipOwner[]
  tokenStealNotice?: { targetPlayerId: string; createdAt: number; value: number }
  players: readonly { id: string; tokenPicks?: readonly TokenPick[] }[]
}

export type ChipLogEvent = {
  sequence: number
  type: string
  details: {
    round?: number
    playerId?: string
    value?: number
    previousValue?: number
    displacedPlayerName?: string
  }
}

function describeChip(actorId: string, playerId: string, exchange: boolean, lostOwnChip: boolean): ChipCue {
  return {
    cue: lostOwnChip ? 'stolen' : exchange ? 'exchange' : 'chip',
    remote: !lostOwnChip && actorId !== playerId,
  }
}

export class ChipSoundCursor {
  private sequence = 0
  private round?: number
  private owners = new Map<number, string>()

  consume(events: readonly ChipLogEvent[], playerId: string, audible: boolean) {
    let start = events.length
    while (start > 0 && events[start - 1].sequence > this.sequence) start--
    const sounds: ChipCue[] = []
    for (let index = start; index < events.length; index++) {
      const { sequence, type, details } = events[index]
      this.sequence = sequence
      if (type === 'heist_started' || type === 'game_started') this.owners.clear()
      if (type !== 'token_picked') continue
      const { round, value, playerId: actorId, previousValue, displacedPlayerName } = details
      if (round === undefined || value === undefined || !actorId) continue
      if (round !== this.round) {
        this.round = round
        this.owners.clear()
      }
      const displaced = displacedPlayerName !== undefined && this.owners.get(value) === playerId
      if (previousValue !== undefined && this.owners.get(previousValue) === actorId) this.owners.delete(previousValue)
      this.owners.set(value, actorId)
      if (audible) sounds.push(describeChip(actorId, playerId, previousValue !== undefined || displacedPlayerName !== undefined, displaced))
    }
    return sounds
  }
}

function visibleChips(room: SoundRoom): readonly ChipOwner[] {
  return room.tokenHistory ?? room.players.flatMap((player) =>
    (player.tokenPicks ?? []).map((pick) => ({ ...pick, playerId: player.id })),
  )
}

export function legacyChipSounds(before: SoundRoom, room: SoundRoom, playerId: string) {
  const previous = visibleChips(before)
  const notice = room.tokenStealNotice
  let pendingNotice = notice?.targetPlayerId === playerId && notice.createdAt !== before.tokenStealNotice?.createdAt
  const sounds = visibleChips(room).flatMap((chip) => {
    const priorPick = previous.find((entry) => entry.round === chip.round && entry.playerId === chip.playerId)
    if (priorPick?.value === chip.value) return []
    const priorOwner = previous.find((entry) => entry.round === chip.round && entry.value === chip.value)
    const lostOwnChip = pendingNotice && chip.round === room.round && notice?.value === chip.value
    if (lostOwnChip) pendingNotice = false
    return [describeChip(chip.playerId, playerId, Boolean(priorPick || priorOwner), lostOwnChip)]
  })
  if (pendingNotice) sounds.push({ cue: 'stolen', remote: false })
  return sounds
}

export function describeTableChange(before: SoundRoom, room: SoundRoom, wasMyTurn: boolean, myTurn: boolean) {
  const deal = room.status === 'playing' && (
    before.status === 'lobby' ||
    (room.phase === 'ranking' && (before.phase === 'result' || before.gameLogId !== room.gameLogId))
  )
  const boardStart = deal ? 0 : (before.communityCards?.length ?? 0)
  const boardCards = Math.max(0, (room.communityCards?.length ?? 0) - boardStart)
  const revealed = new Set(deal ? [] : before.reveals?.map(({ playerId }) => playerId))
  const hands = room.reveals?.filter(({ playerId }) => !revealed.has(playerId)).length ?? 0
  let outcome: TableCue | undefined
  if (before.phase !== 'result' && room.phase === 'result') {
    if (room.outcome === 'success') outcome = 'success'
    if (room.outcome === 'failed') outcome = room.status === 'finished' ? 'finalAlarm' : 'alarm'
  }
  return { deal, boardStart, boardCards, hands, outcome, turn: myTurn && !wasMyTurn }
}
