import type { Player } from '../engine/types'

export function Checker({ player, ghost = false }: { player: Player; ghost?: boolean }) {
  return <div className={`checker checker--${player}${ghost ? ' checker--ghost' : ''}`} />
}
