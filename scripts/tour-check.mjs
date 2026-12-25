import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.qa', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1380, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(10000)
    await p.addInitScript(() => localStorage.setItem('baydar-cookies', '1'))
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.log(msg.text().slice(0, 750))
        errors.push(msg.text())
      }
    })
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    const l = (sel) => p.locator(sel)
    const click = async (sel) => l(sel).click()
    const shot = async (name) => {
      await p.waitForTimeout(1250)
      await p.screenshot({ path: '.qa/' + name + (mobile ? '-phone' : '') + '.jpg', quality: 87 })
    }
    await p.goto('http://127.0.0.1:4180/#community')
    if (mobile) {
      // Phones first see one clear button, then two inside the tour.
      assert.equal(await l('.modelButton').count(), 0)
      await click('.entry')
      assert.equal(await l('.pocket button').count(), 2)
      const x = async () => (await l('.door[data-place=screen]').boundingBox()).x
      await p.waitForTimeout(900)
      const before = await x()
      const touch = await p.context().newCDPSession(p)
      const send = (type, at) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at, y: 520 }] : [] })
      await send('touchStart', 150)
      for (let at = 160; at <= 230; at += 10) await send('touchMove', at)
      await send('touchEnd')
      await p.waitForTimeout(500)
      assert.ok(Math.abs((await x()) - before) > 15, 'one finger looks around')
    }
    await l('.modelButton').waitFor()
    assert.equal(await l('.daylight, .sunPath').count(), 0)
    assert.doesNotMatch(await p.title(), /[—–]|--/)
    assert.doesNotMatch(await l('body').innerText(), /[—–]|--/)
    const logo = await l('.brandIcon').getAttribute('src')
    assert.equal(logo, '/media/baydar-square.png')
    assert.equal(await l('link[rel=icon]').getAttribute('href'), logo)
    await shot('plan')
    if (mobile) await click('.modelButton')
    else {
      const b = await l('.modelButton').boundingBox()
      await p.mouse.move(b.x + 20, b.y + 20)
      await p.mouse.down()
      await p.mouse.move(b.x + 20, b.y + 90, { steps: 8 })
      await p.mouse.up()
    }
    await l('.house[data-motion=ready] canvas').waitFor()
    await shot('house')
    await click('[data-pin=office]')
    assert.equal(await l('.roomCard .btn').count(), 0)
    await click('[data-pin=hasad]')
    await click('.house [aria-label="تدوير"]')
    await shot('rotated')
    await click('.roomCard .btn')
    await l('.door[data-place=hall]').waitFor({ state: 'attached' })
    await shot('study')
    if (mobile) {
      await click('.pocket button:first-child')
      assert.equal(await l('.roomList button').count(), 4)
      await shot('rooms')
      await click('.dialogInner > .btn')
    } else {
      assert.doesNotMatch(await l('.roomNav').innerText(), /المكتب/)
      await l('.guideRow select').selectOption('0.75')
      await click('.guideRow button')
    }
    await p.getByText('السبورة', { exact: true }).waitFor()
    await shot('guide')
    await click('.guideCopy button')
    if (mobile) await click('.pocket button:first-child')
    await click(mobile ? '.roomList button:first-child' : '.roomNav .row:last-child button:first-child')
    await click('[data-place=screen]')
    await shot('glass')
    await click('.startShow')
    await shot('projection')
    await click('.showControls [aria-label="الصورة التالية"]')
    await click('.showControls button:last-child')
    await click('.modelButton')
    await l('.house[data-motion=ready] canvas').waitFor()
    await click('[data-pin=ghars]')
    await click('.roomCard .btn')
    await l('.house').waitFor({ state: 'detached' })
    await click('[data-place=seats]')
    await l('.bubble').getByText('مقاعد التدريب').waitFor()
    await shot('training')
    await click('.bubble .circle')
    await click('.modelButton')
    await l('.house[data-motion=ready] canvas').waitFor()
    await click('[data-pin=khabia]')
    await click('.roomCard .btn')
    await l('.house').waitFor({ state: 'detached' })
    await click('[data-place=table]')
    await shot('table')
    const panel = await l('.bubble').boundingBox()
    assert.ok(
      panel.x > p.viewportSize().width * 0.5 ||
        panel.x + panel.width < p.viewportSize().width * 0.5 ||
        panel.y + panel.height < p.viewportSize().height * 0.5,
    )
    await click('.bubble .circle')
    await click('[data-place=kitchen]')
    await l('.bubble').getByText('المطبخ').waitFor()
    await shot('kitchen')
    await click('.bubble .circle')
    await click('.modelButton')
    await l('.house[data-motion=ready] [data-pin=khabia][aria-pressed=true]').waitFor()
    await p.keyboard.press('Escape')
    await l('.house').waitFor({ state: 'detached' })
    await l('[data-place=table]').waitFor()
    await l('.stageHead button').click()
    await l('.entry').waitFor()
    assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    console.log(mobile ? 'mobile passed' : 'desktop passed')
    await p.close()
  }
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
