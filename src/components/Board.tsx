import type { GameState, Move, Player, PointIndex } from '../engine/types'
import { Checker } from './Checker'
import { Point } from './Point'

interface BoardProps {
  state: GameState
  selected: Move['from'] | null
  selectableFroms: Move['from'][]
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

  const destTo = (loc: PointIndex) => destinationsForSelected.find((m) => m.to === loc)

  const renderPoint = (index: PointIndex, orientation: 'up' | 'down') => {
    const dest = destTo(index)
    return (
      <Point
        key={index}
        index={index}
        point={board.points[index]}
        orientation={orientation}
        shade={index % 2 === 0 ? 'light' : 'dark'}
        selectable={selectableFroms.includes(index)}
        highlighted={!!dest}
        selected={selected === index}
        onClick={() => (dest ? onMove(dest) : onSelect(index))}
      />
    )
  }

  const offDestWhite = destinationsForSelected.find((m) => m.to === 'off' && m.player === 'white')
  const offDestBlack = destinationsForSelected.find((m) => m.to === 'off' && m.player === 'black')

  return (
    <div className="board">
      <div className="board__row board__row--top">
        {TOP_POINTS.slice(0, 6).map((p) => renderPoint(p, 'down'))}
        <BarCell
          player="black"
          count={board.bar.black}
          selectable={selectableFroms.includes('bar') && state.turn === 'black'}
          selected={selected === 'bar' && state.turn === 'black'}
          onClick={() => onSelect('bar')}
        />
        {TOP_POINTS.slice(6).map((p) => renderPoint(p, 'down'))}
        <OffTray player="white" count={board.off.white} highlighted={!!offDestWhite} onClick={() => offDestWhite && onMove(offDestWhite)} />
      </div>
      <div className="board__row board__row--bottom">
        {BOTTOM_POINTS.slice(0, 6).map((p) => renderPoint(p, 'up'))}
        <BarCell
          player="white"
          count={board.bar.white}
          selectable={selectableFroms.includes('bar') && state.turn === 'white'}
          selected={selected === 'bar' && state.turn === 'white'}
          onClick={() => onSelect('bar')}
        />
        {BOTTOM_POINTS.slice(6).map((p) => renderPoint(p, 'up'))}
        <OffTray player="black" count={board.off.black} highlighted={!!offDestBlack} onClick={() => offDestBlack && onMove(offDestBlack)} />
      </div>
    </div>
  )
}
