import { chromium } from 'playwright'

const BASE_URL = process.env.BASE_URL || 'http://localhost:5183'
const SHOT_DIR = process.env.SHOT_DIR || '/tmp/backgammon-shots'

async function launch() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const errors = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
  page.on('pageerror', (err) => errors.push(String(err)))
  await page.goto(BASE_URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('.board')
  return { browser, page, errors }
}

/** Roll (if it's our turn), then click a selectable checker and a highlighted destination a few times. */
async function playOneRound(page) {
  const rollBtn = page.locator('button.btn', { hasText: 'Roll dice' })
  if (await rollBtn.isVisible().catch(() => false)) {
    await rollBtn.click()
    await page.waitForTimeout(300)
  }
  for (let move = 0; move < 4; move++) {
    const selectable = page.locator('.point--selectable, .bar-cell.point--selectable')
    if ((await selectable.count()) === 0) break
    await selectable.first().click()
    await page.waitForTimeout(150)
    const dest = page.locator('.point--highlighted')
    if ((await dest.count()) === 0) break
    await dest.first().click()
    await page.waitForTimeout(200)
  }
}

/** Scenario 1: initial render sanity, then several rounds of play, checking for JS errors throughout. */
async function scenarioPlayThroughRounds() {
  const { browser, page, errors } = await launch()

  await page.screenshot({ path: `${SHOT_DIR}/01-initial.png` })
  const whiteCheckers = await page.locator('.checker--white').count()
  const blackCheckers = await page.locator('.checker--black').count()
  console.log('initial checkers on board (capped display, expect <=15 each):', { whiteCheckers, blackCheckers })
  console.log('initial status message:', await page.locator('.status-panel__message').innerText())

  for (let round = 0; round < 6; round++) {
    console.log(`round ${round} status:`, await page.locator('.status-panel__message').innerText())
    await playOneRound(page)
    await page.waitForTimeout(2500) // let the computer respond if it's now its turn
  }

  await page.screenshot({ path: `${SHOT_DIR}/02-after-play.png` })
  console.log('checkers after play:', {
    finalWhite: await page.locator('.checker--white').count(),
    finalBlack: await page.locator('.checker--black').count(),
  })

  await browser.close()
  return errors
}

/** Scenario 2: dice/selection UI, and the "must enter from the bar" rule holds in the live UI. */
async function scenarioDiceAndBarEntry() {
  const { browser, page, errors } = await launch()

  await page.locator('button.btn', { hasText: 'Roll dice' }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOT_DIR}/03-rolled.png` })

  const selectable = page.locator('.point--selectable, .bar-cell.point--selectable')
  if ((await selectable.count()) > 0) {
    await selectable.first().click()
    await page.waitForTimeout(150)
    await page.screenshot({ path: `${SHOT_DIR}/04-selected-with-destinations.png` })
  }

  let sawBarSelectable = false
  for (let i = 0; i < 40 && !sawBarSelectable; i++) {
    const rollBtn = page.locator('button.btn', { hasText: 'Roll dice' })
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click()
      await page.waitForTimeout(250)
    }
    const barSelectable = page.locator('.bar-cell.point--selectable')
    if ((await barSelectable.count()) > 0) {
      sawBarSelectable = true
      await page.screenshot({ path: `${SHOT_DIR}/05-bar-entry-required.png` })
      const onlySelectable = await page.locator('.point--selectable').count()
      console.log('bar-entry forced: selectable count (should be 1, just the bar):', onlySelectable)
      break
    }
    await playOneRound(page)
    await page.waitForTimeout(1500)
  }
  console.log('sawBarSelectable:', sawBarSelectable)

  await browser.close()
  return errors
}

async function main() {
  const scenario = process.argv[2] || 'all'
  const errors = []

  if (scenario === 'all' || scenario === 'rounds') {
    errors.push(...(await scenarioPlayThroughRounds()))
  }
  if (scenario === 'all' || scenario === 'bar') {
    errors.push(...(await scenarioDiceAndBarEntry()))
  }

  console.log('errors:', errors)
  if (errors.length > 0) {
    console.error('VALIDATION FAILED: console/page errors detected')
    process.exit(1)
  }
  console.log('VALIDATION OK')
}

main().catch((err) => {
  console.error('VALIDATION SCRIPT THREW:', err)
  process.exit(1)
})
