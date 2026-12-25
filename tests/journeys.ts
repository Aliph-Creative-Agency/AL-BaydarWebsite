import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { chromium, type Page } from 'playwright-core'
import { fixture, visitor, sample } from './fixture'
import { worker as cloudflare } from './worker'
import Excel from 'exceljs'
mkdirSync('.qa', { recursive: true })
const f = await fixture(false, true)
// With --cloudflare, the same visits run against the Worker in its local runtime.
const edge = process.argv.includes('--cloudflare') ? await cloudflare(f, 8798) : null
await edge?.start()
const site = edge?.url || f.url
const browser = await chromium.launch({ channel: 'chrome' })
const workerPass = randomUUID()
const newPass = randomUUID()
const errors: string[] = []
const pages = await Promise.all([
  browser.newPage(),
  browser.newPage(),
  browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true }),
])
for (const page of pages) {
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
}
const [owner, worker, guest] = pages
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function fill(p: Page, obj: Record<string, string | number>) {
  for (const [k, val] of Object.entries(obj))
    await p.locator('form [name="' + k + '"]').fill(String(val))
}
async function login(p: Page, username: string, password: string) {
  await fill(p, { username, password })
  await button(p, 'تسجيل الدخول').click()
}
try {
  await Promise.all([owner.goto(site + '/admin'), worker.goto(site + '/admin')])
  await button(worker, 'عامل جديد؟ إنشاء حساب').click()
  await fill(worker, {
    username: 'worker.1',
    first_name: 'عضو',
    last_name: 'للتجربة',
    password: workerPass,
    confirm: workerPass,
  })
  await button(worker, 'إرسال الطلب').click()
  await worker.getByText(/تم إرسال الطلب/).waitFor()
  await login(worker, 'worker.1', workerPass)
  await worker.locator('.error').waitFor()
  await login(owner, 'owner', f.secret)
  await button(owner, 'الطلبات (1)').click()
  await button(owner, 'موافقة').click()
  await button(owner, 'الطلبات (0)').waitFor()
  await login(worker, 'worker.1', workerPass)
  await worker.locator('.adminTop').waitFor()
  assert.equal(await button(worker, 'الفريق').count(), 0)
  const [staff] = await f.store.read('admin_users', { role: 'worker' })
  assert.equal(staff.status, 'approved')
  for (const action of ['approve', 'remove', 'reject']) {
    const response = await worker.request.post(site + '/api/manage', {
      headers: { 'X-Baydar': '1' },
      data: { action, id: staff.id },
    })
    assert.equal(response.status(), 403)
  }
  await button(worker, 'كلمة المرور').click()
  await fill(worker, { current: workerPass, password: newPass, confirm: newPass })
  await button(worker, 'حفظ التغييرات').click()
  await worker.getByText('تم الحفظ').waitFor()
  await button(worker, 'خروج').click()
  await login(worker, 'worker.1', newPass)
  await button(worker, 'إضافة ورشة').click()
  const { image_key, ...fields } = sample
  await fill(worker, fields)
  await worker.locator('.englishText summary').click()
  await fill(worker, { title_en: 'The art of calligraphy', description_en: 'Try writing with a reed pen.' })
  await worker.locator('.englishText').screenshot({ path: '.qa/english-form.png' })
  await worker.locator('select[name=image_key]').selectOption(image_key)
  await button(worker, 'حفظ التغييرات').click()
  await worker.getByText(sample.title).first().waitFor()
  console.log(
    'Approved worker, restricted staff controls, session renewal, password change, workshop creation passed',
  )
  await guest.goto(site + '/en/workshops')
  await guest.getByRole('heading', { name: 'The art of calligraphy' }).waitFor()
  // An empty English box falls back to the original.
  await guest.getByText(sample.excerpt).waitFor()
  await guest.locator('.card').click()
  await guest.getByText('Try writing with a reed pen.').waitFor()
  await guest.screenshot({ path: '.qa/english-detail.png' })
  await guest.goto(site + '/workshops')
  await guest.getByRole('heading', { name: sample.title }).waitFor()
  await button(guest, 'موافق').click()
  await guest.locator('.card').click()
  await guest.locator('.detail').waitFor()
  await guest.screenshot({ path: '.qa/detail.jpg', fullPage: true })
  const book = async () => {
    await fill(guest, { name: visitor.name, phone: visitor.phone, email: visitor.email })
    await guest.locator('[name=subscribed]').check()
    await guest.locator('[name=agreed]').check()
    await button(guest, 'تأكيد الحجز').click()
  }
  await button(guest, 'تأكيد الحجز').click()
  await guest.getByRole('dialog', { name: 'تعذّر الحجز' }).getByText(/الاسم الكامل.*الموافقة على الشروط/).waitFor()
  await guest.locator('.outcome.no').waitFor()
  await button(guest, 'حسناً').click()
  await book()
  await guest.getByRole('dialog', { name: 'تم الحجز' }).waitFor()
  await guest.locator('.outcome.yes').waitFor()
  await guest.waitForTimeout(1300)
  await guest.screenshot({ path: '.qa/booked.jpg' })
  await button(guest, 'حسناً').click()
  await guest
    .locator('.form')
    .getByText(/المتبقي 1/)
    .waitFor()
  await book()
  await guest.getByRole('dialog', { name: 'تعذّر الحجز' }).waitFor()
  await guest.waitForTimeout(1500)
  await guest.screenshot({ path: '.qa/not-booked.jpg' })
  assert.equal((await f.store.read('workshop_bookings')).length, 1)
  assert.equal((await f.store.read('contacts'))[0].subscribed, true)
  await guest.goto(site + '/unsubscribe')
  assert.equal(await guest.locator('.cookies').count(), 0)
  await fill(guest, { email: visitor.email })
  await button(guest, 'إلغاء الاشتراك').click()
  await guest.getByRole('status').waitFor()
  assert.equal((await f.store.read('contacts'))[0].subscribed, false)
  await worker.reload()
  await worker.locator('select[aria-label="حالة الحجز"]').selectOption('coming')
  await worker.getByText('تم التحديث').waitFor()
  assert.equal((await f.store.read('workshop_bookings'))[0].status, 'coming')
  await worker.screenshot({ path: '.qa/dashboard.jpg', fullPage: true })
  const download = worker.waitForEvent('download')
  await button(worker, 'Excel').first().click()
  const file = await download
  const workbook = new Excel.Workbook()
  await workbook.xlsx.readFile(await file.path())
  assert.equal(workbook.worksheets[0].views[0].rightToLeft, true)
  assert.equal(workbook.worksheets[0].getCell('A2').value, sample.title)
  console.log('Arabic slug, booking, duplicate error, subscription, status and RTL Excel passed')
  await button(owner, 'الفريق').click()
  await button(owner, 'إزالة').click()
  await owner.getByText('تم التحديث').waitFor()
  const denied = await worker.request.post(site + '/api/dashboard', {
    headers: { 'X-Baydar': '1' },
    data: {},
  })
  assert.equal(denied.status(), 401)
  assert.deepEqual(errors, [])
  console.log('Removal invalidates worker session')
} catch (error) {
  for (const [i, page] of pages.entries()) await page.screenshot({ path: '.qa/failure' + i + '.jpg' })
  console.log(errors)
  throw error
} finally {
  await browser.close()
  await edge?.close()
  await f.close()
}
