import express from 'express'
import { DurableObject } from 'cloudflare:workers'
import { handleAsNodeRequest } from 'cloudflare:node'
import { createApi } from './api'
import { page, security } from './pages'
import { sqlState, type Sql } from './state'
import { supabaseStore } from './store'

type Fetcher = { fetch(request: Request | URL): Promise<Response> }
type Env = { ASSETS: Fetcher; API: { getByName(name: string): Fetcher } }

let nextPort = 8080
// Workers run as many short-lived copies. A single named object keeps the one
// ordered write queue the API relies on, and stores sessions and rate limits.
export class Api extends DurableObject<Env> {
  private port = nextPort++
  constructor(ctx: { storage: { sql: Sql } }, env: Env) {
    super(ctx, env)
    const app = express()
    app.disable('x-powered-by')
    // The only hop in front of Express is the Worker below, which sets these headers itself.
    app.set('trust proxy', 1)
    app.use((_req, res, next) => {
      res.set(security)
      next()
    })
    app.use('/api', createApi(supabaseStore(), sqlState(ctx.storage.sql)))
    app.listen(this.port)
  }
  fetch(request: Request) {
    return handleAsNodeRequest(this.port, request)
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    if (/^\/api(\/|$)/.test(url.pathname)) {
      const headers = new Headers(request.headers)
      headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '127.0.0.1')
      headers.set('X-Forwarded-Proto', url.protocol.slice(0, -1))
      return env.API.getByName('api').fetch(new Request(request, { headers }))
    }
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD', ...security } })
    const shell = await env.ASSETS.fetch(new URL('/index.html', url))
    if (!shell.ok) return new Response('Site unavailable', { status: 503, headers: security })
    const { html, status, headers } = page(url.pathname, await shell.text())
    return new Response(request.method === 'HEAD' ? null : html, {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        ...security,
        ...headers,
      },
    })
  },
}
