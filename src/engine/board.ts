import type { BoardState, Player, PointIndex } from './types'

export function createInitialBoard(): BoardState {
  const points: BoardState['points'] = {}
  for (let i = 1; i <= 24; i++) points[i] = null

  // Standard backgammon starting position, White moving 1->24, Black 24->1.
  points[1] = { player: 'white', count: 2 }
  points[12] = { player: 'white', count: 5 }
  points[17] = { player: 'white', count: 3 }
  points[19] = { player: 'white', count: 5 }

  points[24] = { player: 'black', count: 2 }
  points[13] = { player: 'black', count: 5 }
  points[8] = { player: 'black', count: 3 }
  points[6] = { player: 'black', count: 5 }

  return {
    points,
    bar: { white: 0, black: 0 },
    off: { white: 0, black: 0 },
  }
}

export function cloneBoard(board: BoardState): BoardState {
  const points: BoardState['points'] = {}
  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    points[i] = p ? { player: p.player, count: p.count } : null
  }
  return {
    points,
    bar: { ...board.bar },
    off: { ...board.off },
  }
}

export function checkerCount(board: BoardState, player: Player): number {
  let total = board.bar[player] + board.off[player]
  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    if (p && p.player === player) total += p.count
  }
  return total
}

export function pointOwner(board: BoardState, point: PointIndex) {
  return board.points[point]
}

/** Pip count: total distance for `player` to bear off all checkers. */
export function pipCount(board: BoardState, player: Player): number {
  let total = 0
  for (let i = 1; i <= 24; i++) {
    const p = board.points[i]
    if (p && p.player === player) {
      const distance = player === 'white' ? 25 - i : i
      total += distance * p.count
    }
  }
  total += board.bar[player] * 25
  return total
}
