import { describe, expect, it } from 'vitest'
import { createInitialBoard } from '../../engine/board'
import { getLegalMoveSequences } from '../../engine/moves'
import { chooseBestSequence } from '../computerPlayer'
import { evaluateBoard, hitChance } from '../heuristics'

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
