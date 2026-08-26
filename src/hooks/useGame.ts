import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { chooseBestSequence } from '../ai/computerPlayer'
import { createGame, endTurn, nextMoveOptions, playMove, rollForTurn } from '../engine/game'
import type { GameState, Move, Player } from '../engine/types'

export const HUMAN: Player = 'white'
export const COMPUTER: Player = 'black'

const COMPUTER_MOVE_DELAY_MS = 550
const COMPUTER_ROLL_DELAY_MS = 650

export interface UseGame {
  state: GameState
  selected: Move['from'] | null
  selectableFroms: Set<Move['from']>
  destinationsForSelected: Move[]
  roll: () => void
  select: (from: Move['from']) => void
  move: (destination: Move) => void
  newGame: () => void
  thinking: boolean
}

export function useGame(): UseGame {
  const [state, setState] = useState<GameState>(() => createGame())
  const [selected, setSelected] = useState<Move['from'] | null>(null)
  const [thinking, setThinking] = useState(false)
  const computerPlan = useRef<{ sequences: Move[][]; chosen: Move[] } | null>(null)

  const roll = useCallback(() => {
    setState((s) => (s.turn !== HUMAN || s.dice || s.winner ? s : rollForTurn(s)))
  }, [])

  const select = useCallback(
    (from: Move['from']) => {
      if (state.turn !== HUMAN) return
      const options = nextMoveOptions(state)
      if (options.some((m) => m.from === from)) {
        setSelected((cur) => (cur === from ? null : from))
      }
    },
    [state],
  )

  const move = useCallback((destination: Move) => {
    setState((s) => (s.turn === HUMAN ? playMove(s, destination) : s))
    setSelected(null)
  }, [])

  const newGame = useCallback(() => {
    computerPlan.current = null
    setThinking(false)
    setSelected(null)
    setState(createGame())
  }, [])

  // Computer's turn: roll automatically, then play the heuristic-best sequence.
  // The sequence is chosen once per roll and cached (keyed by the roll's
  // legalFullSequences identity) so re-renders mid-turn don't pick a different
  // sequence than the one already partially played. Each invocation owns and
  // cancels its own timeout, so a re-run before it fires can't leave a stale
  // callback armed against a since-moved-on board.
  useEffect(() => {
    if (state.winner) return
    if (state.turn !== COMPUTER) {
      computerPlan.current = null
      return
    }

    if (!state.dice) {
      const id = setTimeout(() => {
        setState((s) => (s.dice || s.winner || s.turn !== COMPUTER ? s : rollForTurn(s)))
      }, COMPUTER_ROLL_DELAY_MS)
      return () => clearTimeout(id)
    }

    if (state.awaitingMove) {
      if (computerPlan.current?.sequences !== state.legalFullSequences) {
        const chosen = chooseBestSequence(state.board, state.turn, state.legalFullSequences, {
          randomness: 6,
        })
        computerPlan.current = { sequences: state.legalFullSequences, chosen: chosen ?? [] }
      }
      setThinking(true)
      const { chosen } = computerPlan.current

      if (chosen.length === 0) {
        const id = setTimeout(() => {
          setState((s) => (s.turn === COMPUTER ? endTurn(s) : s))
        }, COMPUTER_MOVE_DELAY_MS)
        return () => clearTimeout(id)
      }

      const nextMove = chosen[state.movesPlayedThisTurn.length]
      if (!nextMove) return

      const id = setTimeout(() => {
        setThinking(false)
        setState((s) => (s.turn === COMPUTER && s.dice ? playMove(s, nextMove) : s))
      }, COMPUTER_MOVE_DELAY_MS)
      return () => clearTimeout(id)
    }
  }, [state])

  const options = useMemo(() => (state.turn === HUMAN ? nextMoveOptions(state) : []), [state])
  const selectableFroms = useMemo(() => new Set(options.map((m) => m.from)), [options])
  const destinationsForSelected = useMemo(
    () => (selected === null ? [] : options.filter((m) => m.from === selected)),
    [options, selected],
  )

  return {
    state,
    selected,
    selectableFroms,
    destinationsForSelected,
    roll,
    select,
    move,
    newGame,
    thinking,
  }
}
