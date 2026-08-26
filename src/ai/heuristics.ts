import { pipCount } from '../engine/board'
import { isOccupiable } from '../engine/moves'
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
  return isOccupiable(board, point, mover)
}

/**
 * Whether `opponent` (relative to the blot's owner) can hit a blot at
 * `target` with a specific (d1, d2) roll.
 *
 * With no checkers on the bar, this models direct single-die shots, one
 * combined two-die shot through an open intermediate point, and (for
 * doubles) up to a 4-step walk through open points — all from any on-board
 * checker.
 *
 * With exactly one checker on the bar, that checker must enter before
 * anything else moves: direct entry-hits are checked, then (for a
 * non-double roll) the other die may be played by the entered checker or
 * any other checker on the board, and (for a double) the entered checker
 * may continue walking up to three more steps and any other checker may
 * also use one of the remaining pips.
 *
 * With two or more checkers on the bar, only direct entry-hits are modeled
 * (both/all dice are typically needed just for entries) — modeling every
 * multi-entry combination isn't worth the complexity for a heuristic
 * estimate.
 */
function canHit(board: BoardState, opponent: Player, target: number, d1: number, d2: number): boolean {
  const dir = direction(opponent)
  const barCount = board.bar[opponent]
  const isDouble = d1 === d2
  const boardPoints: number[] = []
  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    if (p && p.player === opponent) boardPoints.push(i)
  }

  if (barCount >= 2) {
    return (isDouble ? [d1] : [d1, d2]).some((pip) => entryPoint(opponent, pip) === target)
  }

  if (barCount === 1) {
    if ((isDouble ? [d1] : [d1, d2]).some((pip) => entryPoint(opponent, pip) === target)) return true

    if (isDouble) {
      const pip = d1
      const entry = entryPoint(opponent, pip)
      if (isOpenFor(board, entry, opponent)) {
        let cur = entry
        for (let steps = 1; steps <= 3; steps++) {
          cur = cur + dir * pip
          if (cur === target) return true
          if (!isOpenFor(board, cur, opponent)) break
        }
        if (boardPoints.some((from) => from + dir * pip === target)) return true
      }
    } else {
      for (const [enterPip, otherPip] of [
        [d1, d2],
        [d2, d1],
      ]) {
        const entry = entryPoint(opponent, enterPip)
        if (!isOpenFor(board, entry, opponent)) continue
        if (entry + dir * otherPip === target) return true
        if (boardPoints.some((from) => from + dir * otherPip === target)) return true
      }
    }
    return false
  }

  // No one on the bar: any on-board checker can use either die.
  if ((isDouble ? [d1] : [d1, d2]).some((pip) => boardPoints.some((from) => from + dir * pip === target))) {
    return true
  }

  for (const [first, second] of [
    [d1, d2],
    [d2, d1],
  ]) {
    for (const from of boardPoints) {
      const mid = from + dir * first
      if (!isOpenFor(board, mid, opponent)) continue
      if (mid + dir * second === target) return true
    }
  }

  if (isDouble) {
    const pip = d1
    for (const from of boardPoints) {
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
