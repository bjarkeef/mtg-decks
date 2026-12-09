// Takes README screenshots of the built site and records any console errors.
// Run by .github/workflows/screenshots.yml against `vite preview`.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const BASE = process.env.BASE_URL || 'http://localhost:4173/'
const OUT = 'docs/screenshots'
const report = { errors: [], pages: {} }

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' })
const page = await ctx.newPage()
page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
page.on('pageerror', e => report.errors.push(String(e)))

async function settle(ms = 1500) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.evaluate(() => document.querySelectorAll('.rv').forEach(e => e.classList.add('in')))
  await page.waitForTimeout(ms)
}
async function waitImages() {
  await page.waitForFunction(() => [...document.images].filter(i => i.getBoundingClientRect().top < innerHeight).every(i => i.complete), null, { timeout: 30000 }).catch(() => {})
}

await page.goto(BASE + '#/')
await page.waitForFunction(() => !document.body.innerText.includes('pricing…'), null, { timeout: 90000 }).catch(() => {})
await settle(); await waitImages()
report.pages.home = await page.evaluate(() => ({ tiles: document.querySelectorAll('.deck-tile').length, imgs: document.querySelectorAll('.deck-tile img').length, text: document.querySelector('.deck-grid')?.innerText.slice(0, 600) }))
await page.screenshot({ path: `${OUT}/home.png` })

await page.goto(BASE + '#/deck/thranduil')
await page.waitForSelector('#loading', { state: 'detached', timeout: 90000 }).catch(() => {})
await settle(2000); await waitImages()
report.pages.deck = await page.evaluate(() => ({ cards: document.querySelectorAll('.card').length, imgs: document.querySelectorAll('.card img').length, stats: document.querySelector('#stats')?.innerText }))
await page.screenshot({ path: `${OUT}/deck-hero.png` })
await page.evaluate(() => window.scrollTo(0, document.querySelector('#toolbar').offsetTop - 40))
await page.waitForTimeout(800); await waitImages()
await page.screenshot({ path: `${OUT}/deck-cards.png` })

await page.locator('.card').nth(5).click()
await page.waitForTimeout(1200); await waitImages()
report.pages.viewer = await page.evaluate(() => document.querySelector('dialog.viewer .v-info')?.innerText.slice(0, 400))
await page.screenshot({ path: `${OUT}/card-viewer.png` })
await page.keyboard.press('Escape')

await page.goto(BASE + '#/deck/phenax')
await page.waitForSelector('#loading', { state: 'detached', timeout: 90000 }).catch(() => {})
await page.locator('.seg[data-k=view] button[data-v=list]').click()
await settle(); await page.evaluate(() => window.scrollTo(0, document.querySelector('#toolbar').offsetTop - 40))
await page.waitForTimeout(600)
await page.screenshot({ path: `${OUT}/list-view.png` })
await page.locator('.seg[data-k=view] button[data-v=grid]').click()

const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' })
m.on('pageerror', e => report.errors.push('mobile: ' + e))
await m.goto(BASE + '#/deck/walls')
await m.waitForSelector('#loading', { state: 'detached', timeout: 90000 }).catch(() => {})
await m.waitForTimeout(2500)
await m.screenshot({ path: `${OUT}/mobile.png` })

writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
await browser.close()
