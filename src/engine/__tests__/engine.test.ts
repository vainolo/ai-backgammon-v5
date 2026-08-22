import { describe, expect, it } from 'vitest'
import { cloneBoard, createInitialBoard, pipCount } from '../board'
import { getLegalMoveSequences, applyMove, canBearOff, legalMovesForDie } from '../moves'
import type { BoardState } from '../types'
import { createGame, playMove, rollForTurn } from '../game'

function emptyBoard(): BoardState {
  const points: BoardState['points'] = {}
  for (let i = 1; i <= 24; i++) points[i] = null
  return { points, bar: { white: 0, black: 0 }, off: { white: 0, black: 0 } }
}

describe('board setup', () => {
  it('creates the standard starting position with 15 checkers per side', () => {
    const board = createInitialBoard()
    expect(pipCount(board, 'white')).toBe(167)
    expect(pipCount(board, 'black')).toBe(167)
  })

  it('clone produces an independent copy', () => {
    const board = createInitialBoard()
    const clone = cloneBoard(board)
    clone.points[1] = null
    expect(board.points[1]).not.toBeNull()
  })
})

describe('legalMovesForDie', () => {
  it('white moves increase point number, black decreases', () => {
    const board = createInitialBoard()
    const whiteMoves = legalMovesForDie(board, 'white', 3)
    expect(whiteMoves.some((m) => m.from === 1 && m.to === 4)).toBe(true)
    const blackMoves = legalMovesForDie(board, 'black', 3)
    expect(blackMoves.some((m) => m.from === 24 && m.to === 21)).toBe(true)
  })

  it('blocks moves onto a point with 2+ enemy checkers', () => {
    const board = createInitialBoard()
    // black owns point 6 with 5 checkers; white cannot land there from point 1 with a 5
    const whiteMoves = legalMovesForDie(board, 'white', 5)
    expect(whiteMoves.some((m) => m.from === 1 && m.to === 6)).toBe(false)
  })

  it('must enter from the bar before any other move', () => {
    const board = createInitialBoard()
    board.bar.white = 1
    const moves = legalMovesForDie(board, 'white', 3)
    expect(moves.every((m) => m.from === 'bar')).toBe(true)
    expect(moves[0]).toMatchObject({ from: 'bar', to: 3 })
  })

  it('cannot enter from the bar onto a point with 2+ enemy checkers', () => {
    const board = createInitialBoard()
    board.bar.white = 1
    // black owns point 6 with 5 checkers; white entering with pip 6 -> point 6
    const moves = legalMovesForDie(board, 'white', 6)
    expect(moves.length).toBe(0)
  })

  it('hitting a blot sends the opponent checker to the bar', () => {
    const board = emptyBoard()
    board.points[5] = { player: 'white', count: 1 }
    board.points[8] = { player: 'black', count: 1 }
    const moves = legalMovesForDie(board, 'white', 3)
    const hitMove = moves.find((m) => m.to === 8)
    expect(hitMove?.hit).toBe(true)
    const next = applyMove(board, hitMove!)
    expect(next.bar.black).toBe(1)
    expect(next.points[8]).toEqual({ player: 'white', count: 1 })
  })
})

describe('bearing off', () => {
  it('cannot bear off until all checkers are home', () => {
    const board = emptyBoard()
    board.points[19] = { player: 'white', count: 1 }
    board.points[10] = { player: 'white', count: 1 }
    expect(canBearOff(board, 'white')).toBe(false)
  })

  it('bears off with an exact roll', () => {
    const board = emptyBoard()
    board.points[24] = { player: 'white', count: 2 }
    const moves = legalMovesForDie(board, 'white', 1)
    expect(moves).toContainEqual({ player: 'white', from: 24, to: 'off', pips: 1, hit: false })
  })

  it('bears off the farthest checker with an overage roll when no exact match exists', () => {
    const board = emptyBoard()
    board.points[22] = { player: 'white', count: 1 } // distance 3
    board.points[24] = { player: 'white', count: 1 } // distance 1
    const moves = legalMovesForDie(board, 'white', 6)
    expect(moves).toContainEqual({ player: 'white', from: 22, to: 'off', pips: 6, hit: false })
    expect(moves.some((m) => m.from === 24)).toBe(false)
  })

  it('does not allow an overage bear-off when a farther checker still exists', () => {
    const board = emptyBoard()
    board.points[19] = { player: 'white', count: 1 } // distance 6, farthest
    board.points[24] = { player: 'white', count: 1 } // distance 1
    const moves = legalMovesForDie(board, 'white', 3)
    expect(moves.some((m) => m.to === 'off')).toBe(false)
  })
})

describe('getLegalMoveSequences: must use max dice, larger die tie-break', () => {
  it('uses all four dice on a double when possible', () => {
    const board = emptyBoard()
    board.points[1] = { player: 'black', count: 4 }
    const sequences = getLegalMoveSequences(board, 'black', [2, 2])
    expect(sequences.every((s) => s.length === 4)).toBe(true)
  })

  it('forces the larger die when only one of two distinct dice can be played', () => {
    const board = emptyBoard()
    board.points[1] = { player: 'white', count: 1 } // the only mobile checker
    board.points[24] = { player: 'white', count: 14 } // inert: out of range for 5/6, can't bear off
    board.points[12] = { player: 'black', count: 2 } // blocks the point both chains would land on
    // pip 5 alone: 1->6 (open). pip 6 alone: 1->7 (open). Either chain's second
    // step (1->6->12 or 1->7->12) is blocked, so only one die can be played.
    const sequences = getLegalMoveSequences(board, 'white', [5, 6])
    expect(sequences.length).toBeGreaterThan(0)
    expect(sequences.every((s) => s.length === 1)).toBe(true)
    expect(sequences.every((s) => s[0].pips === 6)).toBe(true)
    expect(sequences.some((s) => s[0].to === 7)).toBe(true)
  })
})

describe('full game flow', () => {
  it('rolling and playing moves advances the turn', () => {
    let toggle = false
    let state = createGame(() => {
      toggle = !toggle
      return toggle ? 0.9 : 0.1 // alternates so the opening roll always breaks the tie
    })
    state = rollForTurn(state, () => 0.5) // both dice = 4
    expect(state.dice).not.toBeNull()
    if (state.legalFullSequences.length > 0) {
      const seq = state.legalFullSequences[0]
      for (const move of seq) {
        state = playMove(state, move)
      }
      expect(state.dice).toBeNull()
      expect(state.movesPlayedThisTurn).toEqual([])
    }
  })
})
