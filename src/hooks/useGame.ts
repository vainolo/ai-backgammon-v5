import { useCallback, useEffect, useRef, useState } from 'react'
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
  selectableFroms: Move['from'][]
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
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([])
  const computerPlan = useRef<{ sequences: Move[][]; chosen: Move[] } | null>(null)

  useEffect(() => {
    return () => {
      timeouts.current.forEach(clearTimeout)
    }
  }, [])

  const schedule = useCallback((fn: () => void, delay: number) => {
    const id = setTimeout(fn, delay)
    timeouts.current.push(id)
  }, [])

  const roll = useCallback(() => {
    setState((s) => (s.dice || s.winner ? s : rollForTurn(s)))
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
    timeouts.current.forEach(clearTimeout)
    timeouts.current = []
    computerPlan.current = null
    setThinking(false)
    setSelected(null)
    setState(createGame())
  }, [])

  // Computer's turn: roll automatically, then play the heuristic-best sequence.
  // The sequence is chosen once per roll and cached (keyed by the roll's
  // legalFullSequences identity) so re-renders mid-turn don't pick a different
  // sequence than the one already partially played.
  useEffect(() => {
    if (state.winner) return
    if (state.turn !== COMPUTER) {
      computerPlan.current = null
      return
    }

    if (!state.dice) {
      schedule(() => setState((s) => (s.dice || s.winner || s.turn !== COMPUTER ? s : rollForTurn(s))), COMPUTER_ROLL_DELAY_MS)
      return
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
        schedule(() => setState((s) => (s.turn === COMPUTER ? endTurn(s) : s)), COMPUTER_MOVE_DELAY_MS)
        return
      }
      const already = state.movesPlayedThisTurn.length
      const nextMove = chosen[already]
      if (!nextMove) return
      schedule(() => {
        setThinking(false)
        setState((s) => (s.turn === COMPUTER && s.dice ? playMove(s, nextMove) : s))
      }, COMPUTER_MOVE_DELAY_MS)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, schedule])

  const options = state.turn === HUMAN ? nextMoveOptions(state) : []
  const selectableFroms = Array.from(new Set(options.map((m) => m.from)))
  const destinationsForSelected = selected === null ? [] : options.filter((m) => m.from === selected)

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
