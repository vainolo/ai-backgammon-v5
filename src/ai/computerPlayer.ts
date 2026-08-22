import { applyMove } from '../engine/moves'
import type { BoardState, GameState, Move, Player } from '../engine/types'
import { evaluateBoard } from './heuristics'

function applySequence(board: BoardState, sequence: Move[]): BoardState {
  return sequence.reduce((b, move) => applyMove(b, move), board)
}

export interface ChooseOptions {
  /** 0 = always pick the top-scoring sequence; higher = noisier/weaker play. */
  randomness?: number
  random?: () => number
}

/**
 * Pick the best legal move sequence for `player` this turn using the local
 * heuristic evaluator. Purely local computation — no network calls.
 */
export function chooseBestSequence(
  board: BoardState,
  player: Player,
  sequences: Move[][],
  options: ChooseOptions = {},
): Move[] | null {
  if (sequences.length === 0) return null
  const { randomness = 0, random = Math.random } = options

  let best = sequences[0]
  let bestScore = -Infinity
  for (const seq of sequences) {
    const resultBoard = applySequence(board, seq)
    const noise = randomness > 0 ? (random() - 0.5) * randomness : 0
    const score = evaluateBoard(resultBoard, player) + noise
    if (score > bestScore) {
      bestScore = score
      best = seq
    }
  }
  return best
}

export function chooseComputerSequence(state: GameState, options: ChooseOptions = {}): Move[] | null {
  return chooseBestSequence(state.board, state.turn, state.legalFullSequences, options)
}
