import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture, sample, visitor } from './fixture'
import { expired } from '../src/model'
import { translations } from '../src/english'
import { page } from '../server/pages'
import { readFile } from 'node:fs/promises'
import { turn, chapter, points, spherical } from '../src/places'
test('circular chapters and normalized door coordinates', () => {
  assert.equal(chapter(0), 'hall')
  assert.equal(chapter(turn), 'hall')
  for (const [id, x, y] of points.hall.slice(0, 4))
    if (id !== 'office') assert.equal(chapter(spherical(x, y).yaw + turn), id)
  assert.deepEqual(points.hasad[0], ['hall', 0.484, 0.51])
  assert.deepEqual(points.khabia[0], ['hall', 0.995, 0.54])
  assert.deepEqual(points.ghars[0], ['hall', 0.004, 0.55])
})
test('English pages and server messages', async () => {
  const html = await readFile('index.html', 'utf8')
  for (const path of ['/en', '/en/', '/en/contact', '/en/workshops/any', '/en/privacy']) {
    const result = page(path, html)
    assert.equal(result.status, 200, path)
    assert.match(result.html, /<html lang="en" dir="ltr">/)
    assert.doesNotMatch(result.html, /[\u0600-\u06ff]/)
  }
  assert.equal(page('/en/nothing', html).status, 404)
  assert.equal(page('/english', html).status, 404)
  assert.match(page('/contact', html).html, /<html lang="ar" dir="rtl">/)
  assert.ok(page('/en/admin', html).headers['X-Robots-Tag'])
  for (const file of ['server/service.ts', 'server/api.ts'])
    for (const [, message] of (await readFile(file, 'utf8')).matchAll(
      /'([^'\n]*[\u0600-\u06ff][^'\n]*)'/g,
    ))
      assert.ok(Object.hasOwn(translations, message), message)
})
test('Jerusalem including daylight saving and cutoff minute', () => {
  assert.ok(expired({ day: '2026-07-14', duration: '14:00' }, new Date('2026-07-14T11:00Z')))
  assert.ok(!expired({ day: '2026-12-14', duration: '14:00' }, new Date('2026-12-14T11:59Z')))
})
for (const atomic of [false, true])
  test(
    'booking, capacity, contacts, permissions and management against isolated Postgres, atomic=' +
      atomic,
    async () => {
      const f = await fixture(atomic)
      try {
        let cookie = ''
        const post = async (path: string, data: unknown, expected = 200) => {
          const response = await fetch(f.url + '/api/' + path, {
            method: 'POST',
            headers: { cookie, 'x-baydar': '1', 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
          const result = await response.json()
          assert.equal(response.status, expected, path + ' ' + (result.error || ''))
          if (response.headers.has('set-cookie'))
            cookie = response.headers.get('set-cookie')!.split(';')[0]
          return result
        }
        const manage = (data: unknown, status = 200) => post('manage', data, status)
        assert.equal((await fetch(f.url + '/api/book', { method: 'POST' })).status, 403)
        await post('dashboard', {}, 401)
        await post('login', { username: 'owner', password: f.secret })
        await manage({ action: 'save', workshop: { ...sample, time: '17:00' } }, 400)
        for (const slug of ['one', 'two', 'three'])
          await manage({ action: 'save', workshop: { ...sample, slug } })
        const [a, b, c] = (await post('dashboard', {})).workshops
        const english = { ...sample, id: a.id, slug: 'one', title_en: 'Calligraphy', host_en: '' }
        // Without the optional columns only the English text is refused.
        await manage({ action: 'save', workshop: english }, atomic ? 200 : 409)
        const saved = async () => (await f.store.read('workshops', { id: a.id }))[0].title_en
        assert.equal(await saved(), atomic ? 'Calligraphy' : undefined)
        await manage({ action: 'save', workshop: { ...english, title_en: '' } })
        assert.equal(await saved(), atomic ? null : undefined)
        const book = (id: string, email: string, status = 201, subscribed = false) =>
          post('book', { ...visitor, workshop_id: id, email, subscribed }, status)
        await book(a.id, 'bad', 400)
        await post('book', { ...visitor, workshop_id: a.id, agreed: false }, 400)
        await book(a.id, 'VISITOR@example.com', 201, true)
        await book(a.id, visitor.email, 409)
        await book(b.id, visitor.email)
        let state = await post('dashboard', {})
        assert.equal(state.contacts.length, 1)
        assert.equal(state.contacts[0].subscribed, true)
        await post('unsubscribe', { email: 'bad' }, 400)
        await post('unsubscribe', { email: 'unknown@example.com' })
        await post('unsubscribe', { email: ' VISITOR@example.com' })
        assert.equal((await f.store.read('contacts'))[0].subscribed, false)
        const edit = {
          action: 'edit',
          id: state.bookings[0].id,
          person: { ...visitor, name: 'اسم جديد' },
        }
        await manage(edit)
        state = await post('dashboard', {})
        assert.ok(state.bookings.every((v: { name: string }) => v.name === 'اسم جديد'))
        const cancel = { action: 'status', id: state.bookings[0].id, status: 'cancelled' }
        await manage(cancel)
        await book(b.id, visitor.email)
        await manage({ ...cancel, status: 'coming' }, 409)
        await Promise.all(
          ['a', 'b', 'c'].map((x) =>
            fetch(f.url + '/api/book', {
              method: 'POST',
              headers: { 'X-Baydar': '1', 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...visitor, email: x + '@example.com', workshop_id: c.id }),
            }),
          ),
        ).then((rs) => assert.deepEqual(rs.map((r) => r.status).sort(), [201, 201, 409]))
        await manage(
          {
            ...edit,
            person: {
              ...visitor,
              email: (await f.store.read('contacts')).find((row) => row.email !== visitor.email)!.email,
            },
          },
          409,
        )
        await manage({ action: 'complete', id: a.id, completed: true })
        await book(a.id, 'b@example.com', 409)
        await manage({ action: 'complete', id: a.id, completed: false })
        await f.store.write('workshops', { day: '2020-01-01' }, { id: b.id })
        await book(b.id, 'b@example.com', 409)
        await post('dashboard', {})
        assert.equal((await f.store.read('workshops', { id: b.id }))[0].completed, true)
        const rows = await (await fetch(f.url + '/api/workshops')).json()
        assert.equal(rows.length, 2)
        assert.equal(rows[1].remaining, 0)
        assert.equal((await (await fetch(f.url + '/api/workshops?slug=two')).json())[0].completed, true)
        await manage({ action: 'delete', table: 'contacts', ids: [state.contacts[0].id] })
        assert.equal((await f.store.read('workshop_bookings')).length, 2)
        await manage({ action: 'delete', table: 'workshops', ids: [a.id, b.id, c.id] })
        assert.equal((await f.store.read('workshop_bookings')).length, 0)
      } finally {
        await f.close()
      }
    },
  )
