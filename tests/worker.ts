// Runs the real Worker in Cloudflare's local runtime against the disposable
// database. Supabase's HTTP API is imitated here, so no live service is used.
import express from 'express'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { fixture } from './fixture'
import type { Filter, Table } from '../server/store'

const KEY = 'local-test-key'
export async function worker(f: Awaited<ReturnType<typeof fixture>>, port = 8799) {
  const supabase = express()
  let hits = 0
  supabase.use((req, res, next) => {
    hits++
    if (req.get('apikey') !== KEY) res.status(401).json({ message: 'wrong key' })
    else next()
  })
  const uploads: number[] = []
  supabase.post('/storage/v1/object/sign/*path', (req, res) => {
    res.json({ signedURL: '/object/sign/' + String(req.params.path) + '?token=test' })
  })
  supabase.post('/storage/v1/object/*path', express.raw({ type: '*/*', limit: '6mb' }), (req, res) => {
    uploads.push(req.body.length)
    res.json({ Id: '1', Key: 'x' })
  })
  supabase.use(express.json())
  supabase.post('/rest/v1/rpc/:name', async (req, res) => {
    const value = await f.store.rpc(req.params.name, req.body)
    res.json(value && typeof value === 'object' ? null : (value ?? null))
  })
  supabase.all('/rest/v1/:table', async (req, res) => {
    const table = req.params.table as Table
    const filter: Filter = {}
    for (const [key, raw] of Object.entries(req.query)) {
      if (['select', 'order', 'offset', 'limit', 'columns'].includes(key)) continue
      const value = String(raw)
      const list = /^in\.\((.*)\)$/.exec(value)
      const text = value.replace(/^eq\./, '')
      filter[key] = list ? list[1].split(',') : /^(true|false)$/.test(text) ? text === 'true' : text
    }
    if (req.method === 'GET') {
      const rows = await f.store.read(table, filter, String(req.query.select || '*'))
      const start = Number(req.query.offset || 0)
      res.json(rows.slice(start, start + Number(req.query.limit || 1000)))
    } else if (req.method === 'DELETE') {
      await f.store.remove(table, filter)
      res.status(204).end()
    } else {
      const ids = await f.store.write(table, req.body, req.method === 'PATCH' ? filter : undefined)
      res.json(ids.map((id) => ({ id })))
    }
  })
  supabase.use(((err, _req, res, _next) => {
    res.status(400).json({ message: err.message, code: err.code })
  }) as express.ErrorRequestHandler)
  const server = supabase.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const state = await mkdtemp(join(tmpdir(), 'baydar-worker-'))
  const url = 'http://127.0.0.1:' + port
  let child: ReturnType<typeof spawn> | undefined
  let log = ''
  async function start() {
    child = spawn(
      process.execPath,
      [
        'node_modules/wrangler/bin/wrangler.js',
        'dev',
        '--port=' + port,
        '--ip=127.0.0.1',
        '--persist-to=' + state,
        '--show-interactive-dev-session=false',
        '--var=SUPABASE_URL:http://127.0.0.1:' + (server.address() as AddressInfo).port,
        '--var=SUPABASE_SERVICE_ROLE_KEY:' + KEY,
      ],
      // Never let Wrangler read .env, which points at the live database.
      {
        env: {
          ...process.env,
          CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
          WRANGLER_SEND_METRICS: 'false',
          CI: '1',
        },
      },
    )
    for (const stream of [child.stdout, child.stderr]) stream?.on('data', (data) => (log += data))
    const before = hits
    for (let i = 0; ; i++) {
      const ok = await fetch(url + '/api/workshops').then(
        (r) => r.ok,
        () => false,
      )
      if (ok) break
      if (i > 80 || child.exitCode !== null) throw Error('Worker did not start\n' + log)
      await new Promise((done) => setTimeout(done, 300))
    }
    if (hits === before) throw Error('Worker is not using the disposable database')
  }
  async function stop() {
    if (!child || child.exitCode !== null) return
    const closed = once(child, 'exit')
    if (process.platform === 'win32')
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill()
    await closed
  }
  return {
    url,
    uploads,
    start,
    stop,
    log: () => log,
    async close() {
      await stop()
      server.close()
      server.closeAllConnections()
      await rm(state, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
}
