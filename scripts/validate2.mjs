import { chromium } from 'playwright'

const BASE_URL = process.env.BASE_URL || 'http://localhost:5183'
const SHOT_DIR = process.env.SHOT_DIR || '/tmp/backgammon-shots'

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const consoleErrors = []
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  page.on('pageerror', (e) => consoleErrors.push(String(e)))

  await page.goto(BASE_URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('.board')

  // Roll once and screenshot with dice + highlighted destinations visible.
  await page.locator('button.btn', { hasText: 'Roll dice' }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOT_DIR}/03-rolled.png` })

  const selectable = page.locator('.point--selectable, .bar-cell.point--selectable')
  if ((await selectable.count()) > 0) {
    await selectable.first().click()
    await page.waitForTimeout(150)
    await page.screenshot({ path: `${SHOT_DIR}/04-selected-with-destinations.png` })
  }

  // Force a bar-entry scenario: keep playing human turns until White has a bar checker,
  // or bail after a generous number of rounds.
  let sawBarSelectable = false
  for (let i = 0; i < 40 && !sawBarSelectable; i++) {
    const msg = await page.locator('.status-panel__message').innerText()
    const rollBtn = page.locator('button.btn', { hasText: 'Roll dice' })
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click()
      await page.waitForTimeout(250)
    }
    const barSelectable = page.locator('.bar-cell.point--selectable')
    if ((await barSelectable.count()) > 0) {
      sawBarSelectable = true
      await page.screenshot({ path: `${SHOT_DIR}/05-bar-entry-required.png` })
      const onlyBar = await page.locator('.point--selectable').count()
      console.log('bar-entry forced: selectable count (should be 1, just the bar):', onlyBar)
      break
    }
    const sel = page.locator('.point--selectable, .bar-cell.point--selectable')
    const c = await sel.count()
    if (c > 0) {
      await sel.first().click()
      await page.waitForTimeout(120)
      const dest = page.locator('.point--highlighted')
      if ((await dest.count()) > 0) {
        await dest.first().click()
        await page.waitForTimeout(150)
      }
    }
    await page.waitForTimeout(1500)
    void msg
  }
  console.log('sawBarSelectable:', sawBarSelectable)
  console.log('errors:', consoleErrors)
  await browser.close()
  if (consoleErrors.length) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
