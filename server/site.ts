import express from 'express'
import { readFile } from 'node:fs/promises'
import { createApi } from './api'
import { page, security } from './pages'
import type { Store } from './store'
export async function website(db: Store, production = true) {
  const app = express()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set(security)
    next()
  })
  app.use('/api', createApi(db))
  const vite = production
    ? null
    : await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'custom' })
  if (vite) app.use(vite.middlewares)
  else
    app.use(
      express.static('dist', {
        index: false,
        redirect: false,
        setHeaders: (res, file) => {
          if (file.includes('assets'))
            res.setHeader('Cache-Control', 'public,max-age=31536000,immutable')
        },
      }),
    )
  app.get('/{*path}', async (req, res) => {
    let html = await readFile(production ? 'dist/index.html' : 'index.html', 'utf8')
    if (vite) html = await vite.transformIndexHtml(req.originalUrl, html)
    const { status, headers, html: body } = page(req.path, html)
    res.status(status).set(headers).type('html').send(body)
  })
  return app
}
