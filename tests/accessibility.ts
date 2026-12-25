// Automated WCAG 2 A and AA checks on every public page and the main states of the home page.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium, type Page } from 'playwright-core'
import type { AxeResults } from 'axe-core'
import { fixture, sample } from './fixture'
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const f = await fixture()
await f.store.write('workshops', { ...sample, slug: 'a' })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
let found = 0
async function audit(page: Page, name: string) {
  await page.evaluate(axe)
  const { violations } = await page.evaluate(() =>
    (window as unknown as { axe: { run(o: object): Promise<AxeResults> } }).axe.run({
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'],
    }),
  )
  for (const v of violations) {
    found++
    console.log(name, v.impact, v.id, v.help)
    for (const n of v.nodes.slice(0, 4))
      console.log(
        '   ',
        n.target.join(' '),
        '|',
        (n.any[0]?.message || n.failureSummary || '').slice(0, 170),
      )
  }
}
// English pages may show Arabic only in the language button and in text written by staff.
async function onlyEnglish(page: Page, name: string) {
  const left = await page.evaluate(() => {
    const root = document.body.cloneNode(true) as HTMLElement
    root
      .querySelectorAll('.language, .topics, .card, .roomCard a, script, style')
      .forEach((el) => el.remove())
    const names = [...root.querySelectorAll('[aria-label], [alt], [title]')].flatMap((el) =>
      ['aria-label', 'alt', 'title'].map((key) => el.getAttribute(key) || ''),
    )
    return [root.textContent || '', ...names, document.title].join('\n').match(/[\u0600-\u06ff][\u0600-\u06ff ]*/g)
  })
  assert.equal(left, null, name + ' still has Arabic: ' + left)
}
const arabic = [
  '/workshops',
  '/workshops/a',
  '/contact',
  '/privacy',
  '/terms',
  '/accessibility',
  '/unsubscribe',
  '/admin',
]
const paths = [...arabic, ...arabic.map((path) => '/en' + path)]
async function open(phone: boolean, path: string) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1380, height: 800 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(20000)
  await page.goto(f.url + path)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  return page
}
try {
  for (const phone of [false, true])
    await Promise.all([
      ...paths.map(async (path) => {
        const page = await open(phone, path)
        await audit(page, (phone ? 'phone ' : 'desktop ') + path)
        assert.ok(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
          path + ' overflows',
        )
        if (path.startsWith('/en') && !path.includes('workshops')) await onlyEnglish(page, path)
        await page.close()
      }),
      ...['', '/en'].map(async (base) => {
        const page = await open(phone, base || '/')
        const label = (phone ? 'phone ' : 'desktop ') + base + ' '
        await audit(page, label + 'home')
        await page.locator('.cookies button').click()
        await page.goto(f.url + base + '/#community')
        if (phone) await page.locator('.entry').click()
        await page.locator('.modelButton').click()
        await page.locator('.house[data-motion=ready]').waitFor()
        await audit(page, label + 'model')
        if (base) await onlyEnglish(page, 'model')
        await page.locator('[data-pin=ghars]').click()
        await page.locator('.roomCard .btn').click()
        await page.locator('.house').waitFor({ state: 'detached' })
        await page.waitForTimeout(600)
        await audit(page, label + 'room')
        if (base) await onlyEnglish(page, 'room')
        if (phone) {
          await page.locator('.pocket button').first().click()
          await audit(page, label + 'room list')
        }
        await page.close()
      }),
    ])
  const page = await open(false, '/')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement?.className), 'skip')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'content')
  await page.goto(f.url + '/contact')
  await page.locator('.language').click()
  await page.waitForURL('**/en/contact')
  await page.locator('nav a[href="/en/workshops"]').first().click()
  await page.waitForURL('**/en/workshops')
  await page.locator('.language').click()
  await page.waitForURL((url) => url.pathname === '/workshops')
  assert.equal(found, 0, found + ' accessibility problems')
  console.log('Accessibility checks passed')
} finally {
  await browser.close()
  await f.close()
}
