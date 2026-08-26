export type Player = 'white' | 'black'

/**
 * Points are numbered 1-24 from White's perspective: White bears off past 24,
 * Black bears off past 1. White moves from low -> high numbers, Black moves
 * from high -> low numbers. `bar` and `off` are pseudo-points used for
 * checkers on the bar (hit) or already borne off.
 */
export type PointIndex = number // 1..24
export type Location = PointIndex | 'bar' | 'off'

export interface BoardState {
  /** points[i] holds the count of checkers for each player on point i (1-24) */
  points: Record<PointIndex, { player: Player; count: number } | null>
  bar: Record<Player, number>
  off: Record<Player, number>
}

export interface Dice {
  values: [number, number]
  /** the sequence of pips still available to use this turn (4 if doubles) */
  remaining: number[]
}

export interface Move {
  player: Player
  from: Location
  to: Location
  pips: number
  /** true if this move hits an opposing blot */
  hit: boolean
}

export interface GameState {
  board: BoardState
  turn: Player
  dice: Dice | null
  /** moves already played this turn, for undo/history/AI simulation */
  movesPlayedThisTurn: Move[]
  /**
   * All maximal legal move sequences for the current roll, computed once at
   * roll time from the turn-starting board. Every entry has equal length
   * (the most dice this roll can legally use). Incremental move choices are
   * validated as prefixes of these sequences so the "must use max dice"
   * rule holds even though moves are applied one at a time.
   */
  legalFullSequences: Move[][]
  winner: Player | null
  /** true once dice have been rolled and it's time to move */
  awaitingMove: boolean
}

export const OTHER_PLAYER: Record<Player, Player> = {
  white: 'black',
  black: 'white',
}

export const HOME_RANGE: Record<Player, [number, number]> = {
  white: [19, 24],
  black: [1, 6],
}

export function direction(player: Player): 1 | -1 {
  return player === 'white' ? 1 : -1
}

/** The point a checker bears off from the bar into, i.e. entry point for `pips`. */
export function entryPoint(player: Player, pips: number): PointIndex {
  return player === 'white' ? pips : 25 - pips
}

/** Pips `player` needs to bear a checker off from `point`. */
export function bearOffDistance(player: Player, point: PointIndex): number {
  return player === 'white' ? 25 - point : point
}
