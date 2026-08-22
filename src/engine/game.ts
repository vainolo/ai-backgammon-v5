import { createInitialBoard } from './board'
import { rollDice, type RandomFn } from './dice'
import { applyMove, getLegalMoveSequences } from './moves'
import { OTHER_PLAYER, type GameState, type Move, type Player } from './types'

export function createGame(random: RandomFn = Math.random): GameState {
  const board = createInitialBoard()
  const startingPlayer = openingRoll(random)
  return {
    board,
    turn: startingPlayer,
    dice: null,
    movesPlayedThisTurn: [],
    legalFullSequences: [],
    winner: null,
    awaitingMove: false,
  }
}

/** Backgammon's opening roll: reroll on ties until someone wins the roll. */
function openingRoll(random: RandomFn): Player {
  for (;;) {
    const [w, b] = rollDice(random)
    if (w > b) return 'white'
    if (b > w) return 'black'
  }
}

export function rollForTurn(state: GameState, random: RandomFn = Math.random): GameState {
  if (state.winner) return state
  if (state.dice) return state // already rolled

  const values = rollDice(random)
  const legalFullSequences = getLegalMoveSequences(state.board, state.turn, values)

  const nextState: GameState = {
    ...state,
    dice: { values, remaining: dicePips(values) },
    awaitingMove: true,
    movesPlayedThisTurn: [],
    legalFullSequences,
  }

  if (legalFullSequences.length === 0) {
    // no legal moves at all: turn passes automatically
    return endTurn(nextState)
  }
  return nextState
}

function dicePips(values: [number, number]): number[] {
  return values[0] === values[1] ? [values[0], values[0], values[0], values[0]] : [...values]
}

function moveEquals(a: Move, b: Move): boolean {
  return a.player === b.player && a.from === b.from && a.to === b.to && a.pips === b.pips
}

/** Distinct legal next moves given what's already been played this turn. */
export function nextMoveOptions(state: GameState): Move[] {
  const played = state.movesPlayedThisTurn
  const options: Move[] = []
  for (const seq of state.legalFullSequences) {
    if (seq.length <= played.length) continue
    if (!played.every((m, i) => moveEquals(m, seq[i]))) continue
    const candidate = seq[played.length]
    if (!options.some((m) => moveEquals(m, candidate))) options.push(candidate)
  }
  return options
}

/** Apply one move chosen from `nextMoveOptions(state)`. */
export function playMove(state: GameState, move: Move): GameState {
  if (!state.dice) throw new Error('playMove: dice have not been rolled')
  const options = nextMoveOptions(state)
  const chosen = options.find((m) => moveEquals(m, move))
  if (!chosen) throw new Error('playMove: move is not a legal next move for this turn')

  const nextBoard = applyMove(state.board, chosen)
  const movesPlayedThisTurn = [...state.movesPlayedThisTurn, chosen]
  const remaining = state.dice.remaining.slice()
  const idx = remaining.indexOf(chosen.pips)
  if (idx !== -1) remaining.splice(idx, 1)

  const winner = nextBoard.off[chosen.player] === 15 ? chosen.player : null

  const nextState: GameState = {
    ...state,
    board: nextBoard,
    dice: { ...state.dice, remaining },
    movesPlayedThisTurn,
  }

  if (winner) {
    return { ...nextState, winner, awaitingMove: false, dice: null, legalFullSequences: [] }
  }

  const turnComplete = state.legalFullSequences.every((seq) => seq.length === movesPlayedThisTurn.length)
  if (turnComplete) {
    return endTurn(nextState)
  }

  return nextState
}

export function endTurn(state: GameState): GameState {
  return {
    ...state,
    turn: OTHER_PLAYER[state.turn],
    dice: null,
    awaitingMove: false,
    movesPlayedThisTurn: [],
    legalFullSequences: [],
  }
}
