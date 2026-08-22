import { chromium } from 'playwright'

const BASE_URL = process.env.BASE_URL || 'http://localhost:5183'
const SHOT_DIR = process.env.SHOT_DIR || '/tmp/backgammon-shots'

const consoleErrors = []
const pageErrors = []

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(String(err)))

  await page.goto(BASE_URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('.board')
  await page.screenshot({ path: `${SHOT_DIR}/01-initial.png` })

  // Sanity: 15 checkers per side on the board initially (2+5+3+5 each)
  const whiteCheckers = await page.locator('.checker--white').count()
  const blackCheckers = await page.locator('.checker--black').count()
  console.log('initial checkers on board (capped display, expect <=15 each):', { whiteCheckers, blackCheckers })

  const message = await page.locator('.status-panel__message').innerText()
  console.log('initial status message:', message)

  // Play several rounds: if it's our turn, roll then make the first legal move repeatedly.
  for (let round = 0; round < 6; round++) {
    const msg = await page.locator('.status-panel__message').innerText()
    console.log(`round ${round} status:`, msg)

    const rollBtn = page.locator('button.btn', { hasText: 'Roll dice' })
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click()
      await page.waitForTimeout(300)
    }

    // Try to click a selectable checker, then a highlighted destination, a few times.
    for (let move = 0; move < 4; move++) {
      const selectable = page.locator('.point--selectable, .bar-cell.point--selectable')
      const count = await selectable.count()
      if (count === 0) break
      await selectable.first().click()
      await page.waitForTimeout(150)
      const dest = page.locator('.point--highlighted')
      const destCount = await dest.count()
      if (destCount === 0) break
      await dest.first().click()
      await page.waitForTimeout(200)
    }

    // Let the computer respond if it's now its turn.
    await page.waitForTimeout(2500)
  }

  await page.screenshot({ path: `${SHOT_DIR}/02-after-play.png` })

  const finalWhite = await page.locator('.checker--white').count()
  const finalBlack = await page.locator('.checker--black').count()
  console.log('checkers after play:', { finalWhite, finalBlack })

  console.log('console errors:', consoleErrors)
  console.log('page errors:', pageErrors)

  await browser.close()

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    console.error('VALIDATION FAILED: console/page errors detected')
    process.exit(1)
  }
  console.log('VALIDATION OK')
}

main().catch((err) => {
  console.error('VALIDATION SCRIPT THREW:', err)
  process.exit(1)
})
