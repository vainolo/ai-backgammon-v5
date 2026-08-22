const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
}

function Die({ value, spent }: { value: number; spent: boolean }) {
  return (
    <div className={`die${spent ? ' die--spent' : ''}`}>
      <div className="die__grid">
        {PIPS[value].map(([r, c], i) => (
          <span key={i} className="die__pip" style={{ gridRow: r + 1, gridColumn: c + 1 }} />
        ))}
      </div>
    </div>
  )
}

export function Dice({ values, remaining }: { values: [number, number]; remaining: number[] }) {
  const dieValues = values[0] === values[1] ? [values[0], values[0], values[0], values[0]] : values
  const remainingCopy = [...remaining]
  return (
    <div className="dice">
      {dieValues.map((v, i) => {
        const idx = remainingCopy.indexOf(v)
        const spent = idx === -1
        if (!spent) remainingCopy.splice(idx, 1)
        return <Die key={i} value={v} spent={spent} />
      })}
    </div>
  )
}
