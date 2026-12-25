import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { expired, type Staff, type Workshop, type Booking } from '../src/model'
import type { Fields, Store } from './store'
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
const str = (min: number, max: number) => z.string().trim().min(min).max(max)
const id = z.uuid(),
  ids = z.array(id).min(1).max(1000)
const person = z.object({
  name: str(2, 100),
  phone: str(7, 30),
  email: str(3, 255).toLowerCase().pipe(z.email()),
})
// A booking is stored only with agreement, so its creation time also dates the agreement.
const booking = person.extend({
  workshop_id: id,
  subscribed: z.boolean().default(false),
  agreed: z.literal(true),
})
const leaving = person.pick({ email: true })
const username = str(3, 40).regex(/^[A-Za-z0-9._-]+$/)
const password = z
  .string()
  .min(8)
  .refine((s) => Buffer.byteLength(s) <= 72, 'password')
export const login = z.object({ username: str(1, 100), password: z.string().min(1).max(200) })
export const registration = z
  .object({ first_name: str(1, 50), last_name: str(1, 50), username, password, confirm: z.string() })
  .refine((v) => v.password === v.confirm)
export const passwordChange = z
  .object({ current: z.string().min(1).max(200), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm)
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const text = (max: number) => str(0, max).optional()
const englishText = z.object({
  title_en: text(200),
  category_en: text(100),
  host_en: text(150),
  excerpt_en: text(600),
  description_en: text(20000),
})
const workshop = englishText.extend({
  id: id.optional(),
  title: str(1, 200),
  slug: z
    .string()
    .trim()
    .max(240)
    .regex(/^[\p{L}\p{M}\d_.-]*$/u)
    .refine((s) => s !== '.' && s !== '..')
    .optional(),
  category: str(1, 100),
  host: str(1, 150),
  description: str(1, 20000),
  excerpt: str(1, 600),
  day: z.iso.date(),
  time: clock,
  duration: clock,
  capacity: z.number().int().min(0).max(100000),
  image_key: z
    .string()
    .regex(/^(coffee|photography|calligraphy|uploads\/[\da-f-]{36}\.(jpg|jpeg|webp|png))$/i)
    .nullable(),
})
const management = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), workshop }),
  z.object({ action: z.literal('complete'), id, completed: z.boolean() }),
  z.object({
    action: z.literal('delete'),
    table: z.enum(['workshops', 'contacts', 'workshop_bookings']),
    ids,
  }),
  z.object({ action: z.literal('subscribe'), id, subscribed: z.boolean() }),
  z.object({ action: z.literal('status'), id, status: z.enum(['coming', 'cancelled', 'in_progress']) }),
  z.object({ action: z.literal('edit'), id, person }),
  z.object({ action: z.enum(['approve', 'reject', 'remove']), id }),
])
export const denied = () => new Failure('لا تملك صلاحية لهذا الإجراء.', 403)
const missing = () => new Failure('لم نعد نجد هذا السجل. حدّث الصفحة.', 404)
const full = () => new Failure('اكتمل عدد المقاعد في هذه الورشة.', 409)
const duplicate = () => new Failure('يوجد حجز مسبق بهذا البريد لنفس الورشة.', 409)
export function service(db: Store) {
  // One write queue per server. Postgres also locks the workshop on capacity changes.
  let tail = Promise.resolve()
  function enqueue<T>(op: () => Promise<T>) {
    const job = tail.then(op)
    tail = job.then(
      () => {},
      () => {},
    )
    return job
  }
  async function decorate(w: Workshop, reserved: number) {
    const key = w.image_key || ''
    let image =
      '/media/workshop-' + (['photography', 'calligraphy'].includes(key) ? key : 'coffee') + '.jpg'
    if (/^uploads\/[\w.-]+$/.test(key)) image = await db.sign(key).catch(() => image)
    return {
      ...w,
      completed: w.completed || expired(w),
      image,
      reserved,
      remaining: Math.max(0, w.capacity - reserved),
    }
  }
  const order = (a: Workshop, b: Workshop) => a.sort_order - b.sort_order || a.day.localeCompare(b.day)
  function count(rows: Booking[], wid: string) {
    return rows.filter((b) => b.workshop_id === wid && b.status !== 'cancelled').length
  }
  async function list(slug?: string) {
    const all = await db.read('workshops', slug ? { slug } : {})
    const visible = all.filter((w) => slug || (!w.completed && !expired(w))).sort(order)
    if (!visible.length) return []
    const seats = await db.read('workshop_bookings', {}, 'workshop_id,status')
    return Promise.all(visible.map((w) => decorate(w, count(seats, w.id))))
  }
  async function available(wid: string, email: string, contact_id?: string, exclude?: string) {
    const [[w], rows] = await Promise.all([
      db.read('workshops', { id: wid }),
      db.read('workshop_bookings', { workshop_id: wid }, 'id,workshop_id,status,email,contact_id'),
    ])
    if (!w) throw missing()
    if (!exclude && (w.completed || expired(w)))
      throw new Failure('انتهت هذه الورشة ولم يعد الحجز متاحاً.', 409)
    const active = rows.filter((b) => b.id !== exclude && b.status !== 'cancelled')
    if (
      active.some((b) => b.email.toLowerCase() === email || (contact_id && b.contact_id === contact_id))
    )
      throw duplicate()
    if (active.length >= w.capacity) throw full()
  }
  async function book(input: unknown) {
    const { subscribed, workshop_id, agreed: _, ...values } = booking.parse(input)
    if (db.atomic) {
      await db.rpc('baydar_book', {
        p_workshop: workshop_id,
        p_name: values.name,
        p_phone: values.phone,
        p_email: values.email,
        p_subscribed: subscribed,
      })
      return
    }
    const [existing] = await db.read('contacts', { email: values.email })
    await available(workshop_id, values.email, existing?.id)
    const contact_id = existing?.id ?? randomUUID()
    if (!existing) await db.write('contacts', { id: contact_id, ...values, subscribed })
    try {
      await db.write('workshop_bookings', { ...values, contact_id, workshop_id, status: 'in_progress' })
    } catch (error) {
      if (!existing && !(await db.read('workshop_bookings', { contact_id }, 'id')).length)
        await db.remove('contacts', { id: contact_id })
      throw error
    }
    if (existing)
      await db.write(
        'contacts',
        { name: values.name, phone: values.phone, ...(subscribed ? { subscribed: true } : {}) },
        { id: contact_id },
      )
  }
  async function unsubscribe(input: unknown) {
    await db.write('contacts', { subscribed: false }, leaving.parse(input))
  }
  async function dashboard(me: Staff) {
    const [all, bookings, contacts, team] = await Promise.all([
      db.read('workshops'),
      db.read('workshop_bookings'),
      db.read('contacts'),
      me.role === 'admin' ? db.read('admin_users', { role: 'worker' }) : [],
    ])
    const past = all.filter((w) => !w.completed && expired(w)).map((w) => w.id)
    if (past.length) await db.write('workshops', { completed: true }, { id: past })
    const workshops = await Promise.all(all.sort(order).map((w) => decorate(w, count(bookings, w.id))))
    const newest = (a: { created_at: string }, b: { created_at: string }) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    return { workshops, bookings: bookings.sort(newest), contacts: contacts.sort(newest), me, team }
  }
  async function manage(me: Staff, input: unknown) {
    const cmd = management.parse(input)
    switch (cmd.action) {
      case 'save': {
        const { id, slug, ...values } = cmd.workshop
        const [current] = id ? await db.read('workshops', { id }) : []
        // Empty boxes are stored only over existing text, so saving also works in a
        // database that does not have the English columns yet.
        const fields: Fields = {}
        for (const [key, value] of Object.entries(values))
          if (!(key in englishText.shape)) fields[key] = value as string | number | null
          else if (value) fields[key] = value
          else if (value === '' && current?.[key as keyof typeof current]) fields[key] = null
        if (values.time >= values.duration)
          throw new Failure('وقت الانتهاء يجب أن يكون بعد وقت البداية.')
        const path =
          slug ||
          values.title.toLowerCase().replace(/[^\p{L}\p{M}0-9]+/gu, '-') + '-' + randomUUID().slice(0, 7)
        if (id) {
          const rows = await db.read('workshop_bookings', { workshop_id: id }, 'workshop_id,status')
          if (values.capacity < count(rows, id)) throw new Failure('السعة أقل من عدد الحجوزات الحالية.')
          await db.write('workshops', { ...fields, slug: path }, { id })
        } else {
          const rows = await db.read('workshops', {}, 'sort_order')
          await db.write('workshops', {
            ...fields,
            slug: path,
            completed: expired(values),
            sort_order: Math.max(0, ...rows.map((r) => r.sort_order)) + 1,
          })
        }
        break
      }
      case 'complete': {
        const [w] = await db.read('workshops', { id: cmd.id })
        if (!w) throw missing()
        if (!cmd.completed && expired(w))
          throw new Failure('عدّل موعد الورشة إلى تاريخ قادم قبل إعادة تفعيلها.')
        await db.write('workshops', { completed: cmd.completed }, { id: cmd.id })
        break
      }
      case 'delete':
        for (let i = 0; i < cmd.ids.length; i += 100)
          await db.remove(cmd.table, { id: cmd.ids.slice(i, i + 100) })
        break
      case 'subscribe':
        await db.write('contacts', { subscribed: cmd.subscribed }, { id: cmd.id })
        break
      case 'status': {
        const [b] = await db.read('workshop_bookings', { id: cmd.id })
        if (!b) throw missing()
        if (b.status === 'cancelled' && cmd.status !== 'cancelled')
          await available(b.workshop_id, b.email, b.contact_id || undefined, b.id)
        await db.write('workshop_bookings', { status: cmd.status }, { id: cmd.id })
        break
      }
      case 'edit': {
        if (db.atomic) {
          await db.rpc('baydar_edit_person', {
            p_booking: cmd.id,
            p_name: cmd.person.name,
            p_phone: cmd.person.phone,
            p_email: cmd.person.email,
          })
          break
        }
        const [b] = await db.read('workshop_bookings', { id: cmd.id })
        if (!b) throw missing()
        const [other] = await db.read('contacts', { email: cmd.person.email })
        if (other && other.id !== b.contact_id)
          throw new Failure('هذا البريد مستخدم لجهة اتصال أخرى.', 409)
        if (b.contact_id) await db.write('contacts', cmd.person, { id: b.contact_id })
        await db.write(
          'workshop_bookings',
          cmd.person,
          b.contact_id ? { contact_id: b.contact_id } : { id: b.id },
        )
        break
      }
      case 'approve':
      case 'reject':
      case 'remove': {
        if (me.role !== 'admin') throw denied()
        const target = {
          id: cmd.id,
          role: 'worker',
          status: cmd.action === 'remove' ? 'approved' : 'pending',
        }
        if (cmd.action === 'approve') await db.write('admin_users', { status: 'approved' }, target)
        else await db.remove('admin_users', target)
        break
      }
    }
  }
  return { list, enqueue, book, unsubscribe, dashboard, manage }
}
