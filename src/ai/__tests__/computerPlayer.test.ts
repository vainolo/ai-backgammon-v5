import { describe, expect, it } from 'vitest'
import { createInitialBoard } from '../../engine/board'
import { getLegalMoveSequences } from '../../engine/moves'
import type { BoardState } from '../../engine/types'
import { chooseBestSequence } from '../computerPlayer'
import { evaluateBoard, hitChance } from '../heuristics'

function emptyBoard(): BoardState {
  const points: BoardState['points'] = {}
  for (let i = 1; i <= 24; i++) points[i] = null
  return { points, bar: { white: 0, black: 0 }, off: { white: 0, black: 0 } }
}

describe('heuristics', () => {
  it('scores the symmetric starting position identically for both players', () => {
    const board = createInitialBoard()
    expect(evaluateBoard(board, 'white')).toBe(evaluateBoard(board, 'black'))
  })

  it('computes a plausible hit chance for a direct-shot blot', () => {
    const board = createInitialBoard()
    // white blot arrangement: put a lone white checker 3 away from black's 8-point stack
    board.points[11] = { player: 'white', count: 1 }
    const chance = hitChance(board, 11, 'white')
    expect(chance).toBeGreaterThan(0)
    expect(chance).toBeLessThanOrEqual(1)
  })

  it('counts a hit from an on-board checker using the die not spent entering from the bar', () => {
    // Black has one checker on the bar (must enter first) and one checker on
    // the board at point 15. A white blot sits at point 10: 15 -> 10 is a
    // direct 5-pip shot for the on-board checker, playable with whichever die
    // isn't used to enter. Entry points (19-24, white's home) are all open,
    // so this hits on every roll that includes a 5: 11 of the 36 outcomes.
    const board = emptyBoard()
    board.bar.black = 1
    board.points[15] = { player: 'black', count: 1 }
    board.points[10] = { player: 'white', count: 1 }
    expect(hitChance(board, 10, 'white')).toBeCloseTo(11 / 36, 10)
  })

  it('counts a doubles hit that needs all 3 post-entry steps', () => {
    // Black has one checker on the bar, nothing else on the board. Rolling
    // double 5s: enter (bar -> 20), then walk the same checker three more
    // 5-pip steps (20 -> 15 -> 10 -> 5) to hit the white blot at 5, using
    // all 4 dice. Target point 5 was chosen so this is the *only* roll that
    // reaches it: for entry(q) - k*q = 5 with q a die 1-6 and k in {1,2,3}
    // (fewer post-entry steps, i.e. a weaker roll also reaching it), that
    // requires q*(k+1) = 20, whose only factorization with q <= 6 is
    // q=5, k=3 - no smaller double, and no distinct-dice (enter, continue)
    // pair sums to the 20 pips that would be needed either.
    const board = emptyBoard()
    board.bar.black = 1
    board.points[5] = { player: 'white', count: 1 }
    expect(hitChance(board, 5, 'white')).toBeCloseTo(1 / 36, 10)
  })
})

describe('chooseBestSequence', () => {
  it('picks a legal sequence from the opening position within reasonable time', () => {
    const board = createInitialBoard()
    const sequences = getLegalMoveSequences(board, 'white', [3, 1])
    expect(sequences.length).toBeGreaterThan(0)
    const start = Date.now()
    const best = chooseBestSequence(board, 'white', sequences)
    const elapsed = Date.now() - start
    expect(best).not.toBeNull()
    expect(elapsed).toBeLessThan(5000)
  })

  it('prefers hitting a blot when a safe hit is available', () => {
    const board = createInitialBoard()
    board.points[1] = { player: 'white', count: 1 }
    board.points[4] = { player: 'black', count: 1 }
    board.points[11] = null
    board.points[12] = { player: 'white', count: 6 }
    const sequences = getLegalMoveSequences(board, 'white', [3, 1])
    const best = chooseBestSequence(board, 'white', sequences)
    expect(best).not.toBeNull()
    expect(best!.some((m) => m.hit)).toBe(true)
  })
})
