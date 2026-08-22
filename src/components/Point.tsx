import type { PointIndex } from '../engine/types'
import { Checker } from './Checker'

interface PointProps {
  index: PointIndex
  point: { player: 'white' | 'black'; count: number } | null
  orientation: 'up' | 'down'
  shade: 'light' | 'dark'
  selectable: boolean
  highlighted: boolean
  selected: boolean
  onClick: () => void
}

const MAX_SHOWN = 5

export function Point({ point, orientation, shade, selectable, highlighted, selected, onClick }: PointProps) {
  const count = point?.count ?? 0
  const shown = Math.min(count, MAX_SHOWN)
  const overflow = count - shown

  const checkers = Array.from({ length: shown }, (_, i) => (
    <Checker key={i} player={point!.player} />
  ))

  return (
    <button
      type="button"
      className={[
        'point',
        `point--${orientation}`,
        `point--${shade}`,
        selectable ? 'point--selectable' : '',
        highlighted ? 'point--highlighted' : '',
        selected ? 'point--selected' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
      disabled={!selectable && !highlighted}
      aria-label={`Point`}
    >
      <div className="point__triangle" />
      <div className="point__checkers">
        {checkers}
        {overflow > 0 && <span className="point__overflow">+{overflow}</span>}
      </div>
    </button>
  )
}
