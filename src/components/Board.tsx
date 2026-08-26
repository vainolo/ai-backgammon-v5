import type { GameState, Move, Player, PointIndex } from '../engine/types'
import { Checker } from './Checker'
import { Point } from './Point'

interface BoardProps {
  state: GameState
  selected: Move['from'] | null
  selectableFroms: Set<Move['from']>
  destinationsForSelected: Move[]
  onSelect: (from: Move['from']) => void
  onMove: (move: Move) => void
}

const TOP_POINTS: PointIndex[] = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]
const BOTTOM_POINTS: PointIndex[] = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]

function BarCell({
  player,
  count,
  selectable,
  selected,
  onClick,
}: {
  player: Player
  count: number
  selectable: boolean
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={['bar-cell', selectable ? 'point--selectable' : '', selected ? 'point--selected' : '']
        .filter(Boolean)
        .join(' ')}
      disabled={!selectable}
      onClick={onClick}
    >
      {Array.from({ length: count }, (_, i) => (
        <Checker key={i} player={player} />
      ))}
    </button>
  )
}

function OffTray({
  player,
  count,
  highlighted,
  onClick,
}: {
  player: Player
  count: number
  highlighted: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={['off-tray', highlighted ? 'point--highlighted' : ''].filter(Boolean).join(' ')}
      disabled={!highlighted}
      onClick={onClick}
    >
      <span className="off-tray__label">{player === 'white' ? 'White off' : 'Black off'}</span>
      <span className="off-tray__count">{count}</span>
    </button>
  )
}

export function Board({ state, selected, selectableFroms, destinationsForSelected, onSelect, onMove }: BoardProps) {
  const { board } = state

  // destinationsForSelected only ever holds moves for one player (the side
  // whose turn it is), so a single to-point lookup built once per render
  // covers every point, the bar, and the off tray.
  const destByTo = new Map(destinationsForSelected.map((m) => [m.to, m]))

  const renderPoint = (index: PointIndex, orientation: 'up' | 'down') => {
    const dest = destByTo.get(index)
    return (
      <Point
        key={index}
        index={index}
        point={board.points[index]}
        orientation={orientation}
        shade={index % 2 === 0 ? 'light' : 'dark'}
        selectable={selectableFroms.has(index)}
        highlighted={!!dest}
        selected={selected === index}
        onClick={() => (dest ? onMove(dest) : onSelect(index))}
      />
    )
  }

  const offDest = destByTo.get('off')

  return (
    <div className="board">
      <div className="board__row board__row--top">
        {TOP_POINTS.slice(0, 6).map((p) => renderPoint(p, 'down'))}
        <BarCell
          player="black"
          count={board.bar.black}
          selectable={selectableFroms.has('bar') && state.turn === 'black'}
          selected={selected === 'bar' && state.turn === 'black'}
          onClick={() => onSelect('bar')}
        />
        {TOP_POINTS.slice(6).map((p) => renderPoint(p, 'down'))}
        <OffTray
          player="white"
          count={board.off.white}
          highlighted={!!offDest && state.turn === 'white'}
          onClick={() => offDest && onMove(offDest)}
        />
      </div>
      <div className="board__row board__row--bottom">
        {BOTTOM_POINTS.slice(0, 6).map((p) => renderPoint(p, 'up'))}
        <BarCell
          player="white"
          count={board.bar.white}
          selectable={selectableFroms.has('bar') && state.turn === 'white'}
          selected={selected === 'bar' && state.turn === 'white'}
          onClick={() => onSelect('bar')}
        />
        {BOTTOM_POINTS.slice(6).map((p) => renderPoint(p, 'up'))}
        <OffTray
          player="black"
          count={board.off.black}
          highlighted={!!offDest && state.turn === 'black'}
          onClick={() => offDest && onMove(offDest)}
        />
      </div>
    </div>
  )
}
