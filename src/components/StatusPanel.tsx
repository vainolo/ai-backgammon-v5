import { pipCount } from '../engine/board'
import type { GameState } from '../engine/types'
import { COMPUTER, HUMAN } from '../hooks/useGame'
import { Dice } from './Dice'

interface StatusPanelProps {
  state: GameState
  displayDice: GameState['dice']
  thinking: boolean
  onRoll: () => void
  onNewGame: () => void
}

export function StatusPanel({ state, displayDice, thinking, onRoll, onNewGame }: StatusPanelProps) {
  const humanPip = pipCount(state.board, HUMAN)
  const computerPip = pipCount(state.board, COMPUTER)

  let message: string
  if (state.winner) {
    message = state.winner === HUMAN ? 'You win!' : 'Computer wins.'
  } else if (state.turn === HUMAN && !state.dice) {
    message = 'Your turn — roll the dice.'
  } else if (state.turn === HUMAN && state.dice) {
    message = 'Your turn — move a checker.'
  } else if (thinking) {
    message = 'Computer is thinking…'
  } else {
    message = "Computer's turn…"
  }

  return (
    <div className="status-panel">
      <div className="status-panel__row">
        <span className={`badge badge--${HUMAN}`}>You (White) · pips {humanPip}</span>
        <span className={`badge badge--${COMPUTER}`}>Computer (Black) · pips {computerPip}</span>
      </div>
      <p className="status-panel__message">{message}</p>
      {displayDice && <Dice values={displayDice.values} remaining={displayDice.remaining} />}
      <div className="status-panel__actions">
        {!state.dice && !state.winner && state.turn === HUMAN && (
          <button type="button" className="btn" onClick={onRoll}>
            Roll dice
          </button>
        )}
        <button type="button" className="btn btn--secondary" onClick={onNewGame}>
          New game
        </button>
      </div>
    </div>
  )
}
