export type RandomFn = () => number

export function rollDie(random: RandomFn = Math.random): number {
  return Math.floor(random() * 6) + 1
}

export function rollDice(random: RandomFn = Math.random): [number, number] {
  return [rollDie(random), rollDie(random)]
}
