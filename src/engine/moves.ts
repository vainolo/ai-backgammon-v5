import { cloneBoard } from './board'
import { expandDice } from './dice'
import {
  type BoardState,
  type Move,
  type Player,
  type PointIndex,
  HOME_RANGE,
  OTHER_PLAYER,
  bearOffDistance,
  direction,
  entryPoint,
} from './types'

/** Whether `mover` could legally land a checker on `point` (own checkers, an
 * open point, or an opposing blot to hit). Does not check board bounds. */
export function isOccupiable(board: BoardState, point: PointIndex, mover: Player): boolean {
  const p = board.points[point]
  return !p || p.player === mover || p.count <= 1
}

export function canBearOff(board: BoardState, player: Player): boolean {
  if (board.bar[player] > 0) return false
  const [homeMin, homeMax] = HOME_RANGE[player]
  for (let i = 1; i <= 24; i++) {
    if (i >= homeMin && i <= homeMax) continue
    const p = board.points[i]
    if (p && p.player === player) return false
  }
  return true
}

function bearOffMovesForDie(board: BoardState, player: Player, pip: number): Move[] {
  const [homeMin, homeMax] = HOME_RANGE[player]

  let exactPoint: PointIndex | null = null
  for (let i = homeMin; i <= homeMax; i++) {
    const p = board.points[i]
    if (p && p.player === player && bearOffDistance(player, i) === pip) {
      exactPoint = i
      break
    }
  }
  if (exactPoint !== null) {
    return [{ player, from: exactPoint, to: 'off', pips: pip, hit: false }]
  }

  let maxDist = 0
  let farthestPoint: PointIndex | null = null
  for (let i = homeMin; i <= homeMax; i++) {
    const p = board.points[i]
    if (p && p.player === player) {
      const d = bearOffDistance(player, i)
      if (d > maxDist) {
        maxDist = d
        farthestPoint = i
      }
    }
  }
  if (farthestPoint !== null && maxDist < pip) {
    return [{ player, from: farthestPoint, to: 'off', pips: pip, hit: false }]
  }
  return []
}

/** All legal single-die moves for `player` playing pip value `pip`. */
export function legalMovesForDie(board: BoardState, player: Player, pip: number): Move[] {
  const opponent = OTHER_PLAYER[player]
  const moves: Move[] = []

  if (board.bar[player] > 0) {
    const entry = entryPoint(player, pip)
    const dest = board.points[entry]
    if (isOccupiable(board, entry, player)) {
      moves.push({
        player,
        from: 'bar',
        to: entry,
        pips: pip,
        hit: !!dest && dest.player === opponent && dest.count === 1,
      })
    }
    return moves
  }

  if (canBearOff(board, player)) {
    moves.push(...bearOffMovesForDie(board, player, pip))
  }

  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    if (!p || p.player !== player) continue
    const dest = i + direction(player) * pip
    if (dest < 1 || dest > 24) continue
    const destPoint = board.points[dest]
    if (isOccupiable(board, dest, player)) {
      moves.push({
        player,
        from: i,
        to: dest,
        pips: pip,
        hit: !!destPoint && destPoint.player === opponent && destPoint.count === 1,
      })
    }
  }

  return moves
}

export function applyMove(board: BoardState, move: Move): BoardState {
  const next = cloneBoard(board)
  const { player, from, to } = move
  const opponent = OTHER_PLAYER[player]

  if (from === 'bar') {
    next.bar[player] -= 1
  } else if (from === 'off') {
    throw new Error('applyMove: a checker cannot move from off')
  } else {
    const p = next.points[from]
    if (!p) throw new Error(`applyMove: no checker at point ${from}`)
    p.count -= 1
    if (p.count === 0) next.points[from] = null
  }

  if (to === 'off') {
    next.off[player] += 1
  } else if (to === 'bar') {
    throw new Error('applyMove: a checker cannot move to the bar')
  } else {
    const destPoint = next.points[to]
    if (destPoint && destPoint.player === opponent) {
      next.bar[opponent] += 1
      next.points[to] = { player, count: 1 }
    } else if (destPoint && destPoint.player === player) {
      destPoint.count += 1
    } else {
      next.points[to] = { player, count: 1 }
    }
  }

  return next
}

function removeOne(arr: number[], value: number): number[] {
  const idx = arr.indexOf(value)
  const copy = arr.slice()
  copy.splice(idx, 1)
  return copy
}

function generateSequences(board: BoardState, player: Player, pipsRemaining: number[]): Move[][] {
  const distinctPips = Array.from(new Set(pipsRemaining))
  const sequences: Move[][] = []
  let foundAny = false

  for (const pip of distinctPips) {
    const moves = legalMovesForDie(board, player, pip)
    for (const move of moves) {
      foundAny = true
      const nextBoard = applyMove(board, move)
      const remaining = removeOne(pipsRemaining, pip)
      const subSeqs = generateSequences(nextBoard, player, remaining)
      if (subSeqs.length === 0) {
        sequences.push([move])
      } else {
        for (const sub of subSeqs) sequences.push([move, ...sub])
      }
    }
  }

  if (!foundAny) return []
  return sequences
}

/**
 * All legal ways to use a dice roll, filtered per official rules:
 * a player must use as many dice as legally possible, and if only one of
 * two distinct dice can be played (not both, in either order), the larger
 * must be played if that's a legal option on its own.
 */
export function getLegalMoveSequences(
  board: BoardState,
  player: Player,
  dice: [number, number],
): Move[][] {
  const pips = expandDice(dice)
  const all = generateSequences(board, player, pips)
  if (all.length === 0) return []

  const maxLen = Math.max(...all.map((s) => s.length))
  let filtered = all.filter((s) => s.length === maxLen)

  if (dice[0] !== dice[1] && maxLen === 1) {
    const larger = Math.max(dice[0], dice[1])
    const usedLarger = filtered.filter((s) => s[0].pips === larger)
    if (usedLarger.length > 0) filtered = usedLarger
  }

  return filtered
}

export function hasAnyLegalMove(board: BoardState, player: Player, dice: [number, number]): boolean {
  return getLegalMoveSequences(board, player, dice).length > 0
}
