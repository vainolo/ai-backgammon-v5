import { Board } from './components/Board'
import { StatusPanel } from './components/StatusPanel'
import { useGame } from './hooks/useGame'

export default function App() {
  const {
    state,
    selected,
    selectableFroms,
    destinationsForSelected,
    displayDice,
    roll,
    select,
    move,
    newGame,
    thinking,
  } = useGame()

  return (
    <div className="app">
      <header className="app__header">
        <h1>Backgammon</h1>
        <p className="app__subtitle">You play White against a local, rule-based computer opponent.</p>
      </header>
      <StatusPanel state={state} displayDice={displayDice} thinking={thinking} onRoll={roll} onNewGame={newGame} />
      <Board
        state={state}
        selected={selected}
        selectableFroms={selectableFroms}
        destinationsForSelected={destinationsForSelected}
        onSelect={select}
        onMove={move}
      />
    </div>
  )
}
