import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.qa', { recursive: true })
const url = 'http://127.0.0.1:4180'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      reducedMotion: mobile ? 'reduce' : 'no-preference',
      isMobile: mobile,
      hasTouch: mobile,
    })
    page.setDefaultTimeout(10000)
    await page.addInitScript(() => localStorage.setItem('baydar-cookies', '1'))
    page.on('pageerror', (e) => console.log('page error', e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log('error', msg.text().slice(0, 140))
    })
    const shot = async (label) => {
      await page.waitForTimeout(500)
      await page.screenshot({ path: '.qa/' + label + (mobile ? '-mobile' : '') + '.jpg', quality: 88 })
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    }
    await page.goto(url)
    await page.waitForSelector('.hero')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1450)
    await shot('hero')
    await page.getByLabel('إيقاف تبديل الصور').click()
    await page.locator('.shown[src*="community"]').waitFor()
    await page.getByLabel('الصورة السابقة').click()
    await page.getByText('تعرّف علينا').click()
    await page.waitForTimeout(850)
    await shot('about')
    await page.locator('.video button').first().click()
    assert.equal(await page.locator('video').evaluate((v) => v.muted), false)
    await page.locator('.video button').first().click()
    const jump = async (f) => {
      await page.evaluate((progress) => {
        const t = document.querySelector('.track')
        scrollTo({ top: t.offsetTop + (t.offsetHeight - innerHeight) * progress, behavior: 'instant' })
      }, f)
      await page.waitForTimeout(480)
    }
    await jump(0)
    await page.waitForTimeout(1800)
    await shot('tour')
    if (!mobile) {
      for (const f of [0, 0.096, 0.32, 0.56, 0.775, 0.94]) {
        await jump(f)
        console.log(f, await page.locator('.sceneCopy h3').allTextContents())
      }
    }
    await page.locator('.entry').click()
    await shot('explore')
    await page.locator('.door').filter({ hasText: 'شاشة العرض' }).click()
    await page.locator('.bubble').waitFor()
    await page.locator('.bubble button.circle').click()
    if (!mobile) {
      await page.locator('.door').filter({ hasText: 'المكتب' }).click()
      await page.locator('.bubble').waitFor()
      await page.locator('.bubble button.circle').click()
      await page.locator('.door').filter({ hasText: 'الحصاد' }).click()
      await page.locator('.door').filter({ hasText: 'المساحة الكبيرة' }).waitFor()
      await page.locator('.door').filter({ hasText: 'المساحة الكبيرة' }).click()
      await page.locator('.door').filter({ hasText: 'شاشة العرض' }).waitFor()
      const before = await page.evaluate(() => window.scrollY)
      await page.mouse.move(660, 380)
      await page.mouse.wheel(0, 120)
      await page.waitForTimeout(450)
      assert.ok((await page.evaluate(() => window.scrollY)) > before)
      await jump(0.94)
    }
    for (const room of ['الغرس', 'الخابية', 'الحصاد', 'المساحة الكبيرة']) {
      await page.locator('.roomNav').getByText(room).click()
      await page.waitForTimeout(900)
      console.log(room, await page.locator('.door').allTextContents())
    }
    await page.getByText('خروج من الاستكشاف').click()
    await page
      .locator('.entry')
      .waitFor()
      .catch(async (error) => {
        await shot('exit-failure')
        console.log(
          await page
            .locator('.track')
            .evaluate((t) => ({
              text: t.innerText,
              progress: -t.getBoundingClientRect().top / (t.offsetHeight - innerHeight),
            })),
        )
        throw error
      })
    await page.goto(url + '/workshops')
    await page.locator('.empty').waitFor()
    await shot('workshops')
    await page.goto(url + '/contact')
    await shot('contact')
    const response = await page.goto(url + '/admin')
    assert.match(response.headers()['x-robots-tag'], /noindex/)
    await page.locator('.login').waitFor()
    await shot('login')
    await page.goto(url + '/')
    await page.locator('footer').scrollIntoViewIfNeeded()
    await shot('footer')
    await page.close()
  }
} finally {
  await browser.close()
}
