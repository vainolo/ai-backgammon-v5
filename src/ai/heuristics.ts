import { pipCount } from '../engine/board'
import {
  type BoardState,
  type Player,
  HOME_RANGE,
  OTHER_PLAYER,
  direction,
  entryPoint,
} from '../engine/types'

function isOpenFor(board: BoardState, point: number, mover: Player): boolean {
  if (point < 1 || point > 24) return false
  const p = board.points[point]
  return !p || p.player === mover || p.count <= 1
}

/**
 * Whether `opponent` (relative to the blot's owner) can hit a blot at
 * `target` with a specific (d1, d2) roll: direct single-die shots, one
 * combined two-die shot through an open intermediate point, and (for
 * doubles) up to a 4-step walk through open points.
 */
function canHit(board: BoardState, opponent: Player, target: number, d1: number, d2: number): boolean {
  const dir = direction(opponent)
  const onBar = board.bar[opponent] > 0
  const fromPoints: Array<number | 'bar'> = []
  if (onBar) {
    fromPoints.push('bar')
  } else {
    for (let i = 1; i <= 24; i++) {
      const p = board.points[i]
      if (p && p.player === opponent) fromPoints.push(i)
    }
  }

  const stepFrom = (from: number | 'bar', pip: number): number =>
    from === 'bar' ? entryPoint(opponent, pip) : from + dir * pip

  for (const pip of d1 === d2 ? [d1] : [d1, d2]) {
    for (const from of fromPoints) {
      if (stepFrom(from, pip) === target) return true
    }
  }

  for (const [first, second] of [
    [d1, d2],
    [d2, d1],
  ]) {
    for (const from of fromPoints) {
      const mid = stepFrom(from, first)
      if (!isOpenFor(board, mid, opponent)) continue
      if (mid + dir * second === target) return true
    }
  }

  if (d1 === d2) {
    const pip = d1
    for (const from of fromPoints) {
      if (from === 'bar') continue
      let cur = from
      for (let steps = 1; steps <= 4; steps++) {
        cur = cur + dir * pip
        if (cur === target) return true
        if (!isOpenFor(board, cur, opponent)) break
      }
    }
  }

  return false
}

/** Fraction of the 36 dice-roll outcomes on which `opponent` can hit `target`. */
export function hitChance(board: BoardState, target: number, blotOwner: Player): number {
  const opponent = OTHER_PLAYER[blotOwner]
  let hits = 0
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      if (canHit(board, opponent, target, d1, d2)) hits++
    }
  }
  return hits / 36
}

const BLOT_HIT_PENALTY = 14
const MADE_POINT_BONUS = 4
const HOME_POINT_BONUS = 2
const BAR_PENALTY = 28
const OFF_BONUS = 20
const PIP_WEIGHT = 1

/** Heuristic score of `board` from `player`'s perspective; higher is better. */
export function evaluateBoard(board: BoardState, player: Player): number {
  const opponent = OTHER_PLAYER[player]
  let score = 0

  score += (board.off[player] - board.off[opponent]) * OFF_BONUS
  score += (pipCount(board, opponent) - pipCount(board, player)) * PIP_WEIGHT
  score -= board.bar[player] * BAR_PENALTY
  score += board.bar[opponent] * BAR_PENALTY

  const [homeMin, homeMax] = HOME_RANGE[player]
  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    if (!p) continue
    if (p.player === player) {
      if (p.count >= 2) {
        score += MADE_POINT_BONUS
        if (i >= homeMin && i <= homeMax) score += HOME_POINT_BONUS
      } else {
        score -= hitChance(board, i, player) * BLOT_HIT_PENALTY
      }
    }
  }

  return score
}
