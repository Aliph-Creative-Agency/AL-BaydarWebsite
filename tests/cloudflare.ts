import assert from 'node:assert/strict'
import { fixture, sample, visitor } from './fixture'
import { worker } from './worker'
const f = await fixture()
const w = await worker(f)
let cookie = ''
async function post(path: string, data: unknown, status = 200, headers: Record<string, string> = {}) {
  const raw = data instanceof Buffer
  const res = await fetch(w.url + '/api/' + path, {
    method: 'POST',
    headers: { cookie, 'X-Baydar': '1', 'Content-Type': 'application/json', ...headers },
    body: raw ? new Uint8Array(data) : JSON.stringify(data),
  })
  const body = await res.json()
  assert.equal(res.status, status, path + ' ' + JSON.stringify(body))
  const set = res.headers.get('set-cookie')
  if (set) cookie = set.split(';')[0]
  return { body, set }
}
const session = async () =>
  (await (await fetch(w.url + '/api/session', { headers: { cookie } })).json()).active
try {
  await w.start()
  for (const [path, status, title] of [
    ['/', 200, 'البيدر، بيتٌ للمعرفة والحِرفة'],
    ['/workshops/anything', 200, 'تفاصيل الورشة'],
    ['/nothing', 404, 'الصفحة غير موجودة'],
  ] as const) {
    const res = await fetch(w.url + path)
    assert.equal(res.status, status, path)
    assert.equal(res.headers.get('x-frame-options'), 'DENY')
    assert.ok((await res.text()).includes('<title>' + title), path)
  }
  // Missing files must not come back as a page.
  assert.equal((await fetch(w.url + '/assets/missing.js')).status, 404)
  assert.match((await fetch(w.url + '/admin')).headers.get('x-robots-tag')!, /noindex/)
  const shell = await (await fetch(w.url + '/')).text()
  const script = await fetch(w.url + /src="(\/assets\/[^"]+\.js)"/.exec(shell)![1])
  assert.match(script.headers.get('cache-control')!, /immutable/)
  assert.equal(script.headers.get('x-content-type-options'), 'nosniff')
  await script.arrayBuffer()
  const media = await fetch(w.url + '/media/pano-al-ghars.jpg')
  assert.equal(media.headers.get('content-type'), 'image/jpeg')
  await media.arrayBuffer()
  assert.equal((await fetch(w.url + '/api/book', { method: 'POST' })).status, 403)
  await post('login', { username: 'x', password: 'x' }, 403, { origin: 'https://example.com' })
  await post('login', { username: 'owner', password: f.secret }, 200, { origin: w.url })
  await post('manage', { action: 'save', workshop: { ...sample, slug: 'one' } })
  const [{ id }] = (await post('dashboard', {})).body.workshops
  // Simultaneous requests must neither overbook nor duplicate.
  const statuses = await Promise.all(
    ['a', 'a', 'b', 'c', 'd'].map((name) =>
      fetch(w.url + '/api/book', {
        method: 'POST',
        headers: { 'X-Baydar': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...visitor, email: name + '@example.com', workshop_id: id }),
      }).then((r) => r.status),
    ),
  )
  assert.deepEqual(statuses.sort(), [201, 201, 409, 409, 409])
  const png = Buffer.alloc(900_000)
  png.write('89504e470d0a1a0a', 'hex')
  await post('upload', png, 200, { 'Content-Type': 'image/png' })
  assert.deepEqual(w.uploads, [png.length])
  console.log('Pages, headers, origin checks, simultaneous booking and upload passed')
  // One successful login above, so 19 more reach the limit of 20.
  for (let i = 0; i < 19; i++) await post('login', { username: 'owner', password: 'wrong' }, 401)
  await post('login', { username: 'owner', password: 'wrong' }, 429)
  assert.equal(await session(), true)
  await w.stop()
  await w.start()
  assert.equal(await session(), true)
  await post('login', { username: 'owner', password: 'wrong' }, 429)
  await post('logout', {})
  console.log('Sessions and rate limits survive a restart')
} catch (error) {
  console.log(w.log().slice(-3000))
  throw error
} finally {
  await w.close()
  await f.close()
}
