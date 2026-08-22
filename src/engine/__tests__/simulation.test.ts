import { describe, expect, it } from 'vitest'
import { chooseBestSequence } from '../../ai/computerPlayer'
import { checkerCount } from '../board'
import { createGame, playMove, rollForTurn } from '../game'
import type { GameState } from '../types'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function playFullGame(seed: number): GameState {
  const random = mulberry32(seed)
  let state = createGame(random)
  let turns = 0
  const MAX_TURNS = 2000

  while (!state.winner && turns < MAX_TURNS) {
    state = rollForTurn(state, random)
    while (state.dice && state.awaitingMove && !state.winner) {
      const sequence = chooseBestSequence(state.board, state.turn, state.legalFullSequences, {
        randomness: 4,
        random,
      })
      if (!sequence) break
      for (const move of sequence) {
        state = playMove(state, move)
        if (state.winner) break
      }
    }
    turns++
  }
  return state
}

describe('full game simulation', () => {
  it('plays to completion without throwing, checker counts always conserved', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const final = playFullGame(seed)
      expect(checkerCount(final.board, 'white')).toBe(15)
      expect(checkerCount(final.board, 'black')).toBe(15)
      expect(final.winner).not.toBeNull()
      expect(final.board.off[final.winner!]).toBe(15)
    }
  })
})
