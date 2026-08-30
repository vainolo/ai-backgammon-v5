import { chromium } from 'playwright'

const BASE_URL = process.env.BASE_URL || 'http://localhost:5184'

function now() {
  return Date.now()
}

async function boardSnapshot(page) {
  return page.locator('.board').innerHTML()
}

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))

  await page.goto(BASE_URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('.board')

  // Play human turns (if any) as fast as possible until it's the computer's turn,
  // so we can observe its pacing.
  for (let i = 0; i < 20; i++) {
    const msg = await page.locator('.status-panel__message').innerText()
    if (msg.startsWith("Computer")) break
    const rollBtn = page.locator('button.btn', { hasText: 'Roll dice' })
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click()
    }
    const selectable = page.locator('.point--selectable, .bar-cell.point--selectable')
    if ((await selectable.count()) > 0) {
      await selectable.first().click()
      await page.waitForTimeout(80)
      const dest = page.locator('.point--highlighted')
      if ((await dest.count()) > 0) await dest.first().click()
    }
    await page.waitForTimeout(100)
  }

  console.log('status before computer turn:', await page.locator('.status-panel__message').innerText())

  // Poll tightly (every 50ms) tracking: when dice first appear, when the board
  // first changes after that (first move), and subsequent board changes (later moves).
  const t0 = now()
  let diceAppearedAt = null
  let priorBoard = await boardSnapshot(page)
  const priorDiceCount = await page.locator('.dice .die').count()
  let lastBoard = priorBoard
  const moveTimestamps = []
  let sawTurnEnd = false
  let turnEndAt = null

  for (let i = 0; i < 200; i++) {
    await page.waitForTimeout(50)
    const diceCount = await page.locator('.dice .die').count()
    if (diceAppearedAt === null && diceCount > 0 && priorDiceCount === 0) {
      diceAppearedAt = now()
      console.log(`[+${diceAppearedAt - t0}ms] dice appeared`)
    }
    const board = await boardSnapshot(page)
    if (board !== lastBoard) {
      const t = now()
      moveTimestamps.push(t)
      console.log(`[+${t - t0}ms] board changed (move #${moveTimestamps.length})`)
      lastBoard = board
    }
    const msg = await page.locator('.status-panel__message').innerText()
    if (diceAppearedAt !== null && !sawTurnEnd && (msg.startsWith('Your turn') || msg === "Computer's turn…")) {
      // Turn handed back / passed - but only count it once we've seen at least one move,
      // to distinguish "computer finished its sequence" from initial "Computer's turn..." state.
      if (moveTimestamps.length > 0) {
        sawTurnEnd = true
        turnEndAt = now()
        console.log(`[+${turnEndAt - t0}ms] turn ended, message: "${msg}"`)
      }
    }
    if (sawTurnEnd) break
  }

  if (diceAppearedAt && moveTimestamps.length > 0) {
    console.log('delay from dice-appear to first move (ms):', moveTimestamps[0] - diceAppearedAt)
    for (let i = 1; i < moveTimestamps.length; i++) {
      console.log(`delay between move #${i} and #${i + 1} (ms):`, moveTimestamps[i] - moveTimestamps[i - 1])
    }
  } else {
    console.log('WARNING: did not observe dice appearing + a move within the polling window')
  }

  // Now check dice persistence: after the computer's turn ends, dice should
  // still be visible (not disappeared) right up until the human clicks Roll.
  const diceVisibleAfterTurn = (await page.locator('.dice .die').count()) > 0
  console.log('dice still visible immediately after computer turn ended:', diceVisibleAfterTurn)
  const rollBtnVisible = await page
    .locator('button.btn', { hasText: 'Roll dice' })
    .isVisible()
    .catch(() => false)
  console.log('Roll dice button visible (human turn, ready to roll):', rollBtnVisible)

  await page.waitForTimeout(500)
  const diceStillVisibleLater = (await page.locator('.dice .die').count()) > 0
  console.log('dice still visible 500ms later (still waiting for human to roll):', diceStillVisibleLater)

  if (rollBtnVisible) {
    await page.locator('button.btn', { hasText: 'Roll dice' }).click()
    await page.waitForTimeout(150)
    const diceAfterHumanRoll = (await page.locator('.dice .die').count()) > 0
    console.log('dice visible after human clicked Roll (should now show human roll):', diceAfterHumanRoll)
  }

  console.log('errors:', errors)
  await browser.close()
  if (errors.length) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
