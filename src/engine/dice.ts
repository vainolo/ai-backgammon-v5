export type RandomFn = () => number

export function rollDie(random: RandomFn = Math.random): number {
  return Math.floor(random() * 6) + 1
}

export function rollDice(random: RandomFn = Math.random): [number, number] {
  return [rollDie(random), rollDie(random)]
}

/** Expands a roll into the pips it grants: four copies for doubles, else the two values. */
export function expandDice(values: [number, number]): number[] {
  return values[0] === values[1] ? [values[0], values[0], values[0], values[0]] : [...values]
}
