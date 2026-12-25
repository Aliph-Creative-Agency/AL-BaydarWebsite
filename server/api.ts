import express, { type Request, type Response, type ErrorRequestHandler } from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { service, Failure, denied, registration, passwordChange, login } from './service'
import { memoryState, type State } from './state'
import type { Store } from './store'
import type { Staff } from '../src/model'

export function createApi(db: Store, state: State = memoryState()) {
  const router = express.Router(),
    ops = service(db)
  function token(req: Request) {
    return /(?:^|;\s*)baydar=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1] || ''
  }
  function issue(req: Request, res: Response, id: string) {
    state.close(token(req))
    const key = randomBytes(32).toString('hex')
    state.open(key, { id, until: Date.now() + 8 * 3600_000 })
    res.cookie('baydar', key, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure || process.env.NODE_ENV === 'production',
      path: '/api',
    })
  }
  async function staff(req: Request): Promise<Staff> {
    const session = state.session(token(req))
    if (session && session.until > Date.now()) {
      const [me] = await db.read('admin_users', { id: session.id, status: 'approved' })
      if (me) return me
    }
    throw new Failure('سجّل الدخول للمتابعة.', 401)
  }
  const throttle = (name: string, limit: number) =>
    rateLimit({
      limit,
      store: state.limits?.(name),
      windowMs: 10 * 60_000,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'محاولات كثيرة، جرّب بعد عشر دقائق.' },
    })
  router.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (
        req.method !== 'GET' &&
        (req.get('X-Baydar') !== '1' ||
          (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin') ||
          (req.get('origin') &&
            req.get('origin') !== (process.env.SITE_ORIGIN || req.protocol + '://' + req.get('host'))))
      )
        return next(denied())
      next()
    },
    express.json({ limit: '128kb' }),
  )
  router.get('/workshops', async (req, res) => {
    res.json(await ops.list(z.string().min(1).max(240).optional().parse(req.query.slug)))
  })
  router.post('/book', throttle('book', 25), async (req, res) => {
    await ops.enqueue(() => ops.book(req.body))
    res.status(201).json({ ok: true })
  })
  // The answer never reveals whether an address is known.
  router.post('/unsubscribe', throttle('unsubscribe', 15), async (req, res) => {
    await ops.enqueue(() => ops.unsubscribe(req.body))
    res.json({ ok: true })
  })
  router.post('/register', throttle('register', 6), async (req, res) => {
    const { first_name, last_name, username, password } = registration.parse(req.body)
    await db.rpc('register_worker', {
      _first_name: first_name,
      _last_name: last_name,
      _username: username,
      _password: password,
    })
    res.status(201).json({ ok: true })
  })
  router.post('/login', throttle('login', 20), async (req, res) => {
    const { username, password } = login.parse(req.body)
    const role = await db.rpc('get_staff_role', { _username: username, _password: password })
    if (role !== 'admin' && role !== 'worker')
      throw new Failure('بيانات الدخول غير صحيحة أو الحساب بانتظار الموافقة.', 401)
    const [me] = await db.read('admin_users', { username, status: 'approved', role })
    if (!me) throw denied()
    issue(req, res, me.id)
    res.json({ ok: true })
  })
  router.post('/logout', (req, res) => {
    state.close(token(req))
    res.clearCookie('baydar', { path: '/api' })
    res.json({ ok: true })
  })
  router.post('/password', throttle('password', 12), async (req, res) => {
    const me = await staff(req)
    const { current, password } = passwordChange.parse(req.body)
    const ok = await db.rpc('change_staff_password', {
      _username: me.username,
      _old_password: current,
      _new_password: password,
    })
    if (!ok) throw new Failure('كلمة المرور الحالية غير صحيحة.')
    state.closeAll(me.id)
    issue(req, res, me.id)
    res.json({ ok: true })
  })
  router.get('/session', (req, res) => {
    res.json({ active: (state.session(token(req))?.until || 0) > Date.now() })
  })
  router.post('/dashboard', async (req, res) => {
    res.json(await ops.enqueue(async () => ops.dashboard(await staff(req))))
  })
  router.post('/manage', async (req, res) => {
    await ops.enqueue(async () => ops.manage(await staff(req), req.body))
    res.json({ ok: true })
  })
  router.post(
    '/upload',
    async (req, res, next) => {
      await staff(req)
      next()
    },
    express.raw({ limit: 5 * 1024 * 1024, type: ['image/jpeg', 'image/png', 'image/webp'] }),
    async (req, res) => {
      const b = req.body
      if (!Buffer.isBuffer(b)) throw new Failure('اختر ملف JPEG أو PNG أو WebP.')
      const ext =
        b.subarray(0, 3).toString('hex') === 'ffd8ff'
          ? 'jpg'
          : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
            ? 'png'
            : b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
              ? 'webp'
              : null
      if (!ext || !req.is('image/' + (ext === 'jpg' ? 'jpeg' : ext)))
        throw new Failure('صيغة الصورة غير صالحة.')
      const path = 'uploads/' + randomUUID() + '.' + ext
      await db.upload(path, b, req.get('content-type')!)
      res.json({ path })
    },
  )
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Failure) {
      res.status(err.status).json({ error: err.message })
      return
    }
    if (err instanceof z.ZodError || err.status === 400) {
      res.status(400).json({ error: 'تحقّق من الحقول المطلوبة وصحّة البيانات.' })
      return
    }
    if (err.status === 413) {
      res.status(413).json({ error: 'حجم الملف أكبر من المسموح.' })
      return
    }
    const messages: Record<string, string> = {
      BAYDAR_DUPLICATE: 'يوجد حجز مسبق بهذا البريد لنفس الورشة.',
      BAYDAR_ENDED: 'انتهت هذه الورشة ولم يعد الحجز متاحاً.',
      BAYDAR_EMAIL: 'هذا البريد مستخدم لجهة اتصال أخرى.',
      BAYDAR_MISSING: 'لم نعد نجد هذا السجل. حدّث الصفحة.',
    }
    if (Object.hasOwn(messages, err.message)) {
      res.status(409).json({ error: messages[err.message] })
      return
    }
    if (/fully booked|capacity/i.test(err.message)) {
      res.status(409).json({ error: 'اكتمل عدد المقاعد في هذه الورشة.' })
      return
    }
    // Postgres and the Supabase API each report an unknown column in their own way.
    if (['42703', 'PGRST204'].includes(err.code) && /_en\b/.test(err.message)) {
      res
        .status(409)
        .json({ error: 'النص الإنجليزي يحتاج إلى تحديث قاعدة البيانات أولاً. احفظ الورشة من دونه.' })
      return
    }
    if (err.code === '23505' || /USERNAME_TAKEN/i.test(err.message)) {
      res.status(409).json({ error: 'هذه القيمة مستخدمة مسبقاً. اختر اسماً أو رابطاً مختلفاً.' })
      return
    }
    console.error('Database request failed', err.code || err.name)
    res.status(503).json({ error: 'تعذّر إتمام الطلب. حاول مرّة أخرى بعد قليل.' })
  }
  router.use(errors)
  return router
}
