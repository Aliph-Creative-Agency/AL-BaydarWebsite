import { t, locale } from './lang'
// Optional, and absent until database/english.sql has been run.
type EnglishText = Partial<
  Record<'title_en' | 'category_en' | 'host_en' | 'excerpt_en' | 'description_en', string | null>
>
export type Workshop = EnglishText & {
  id: string
  slug: string
  category: string
  title: string
  excerpt: string
  description: string
  day: string
  time: string
  duration: string
  capacity: number
  host: string
  image_key: string | null
  completed: boolean
  sort_order: number
  image: string
  remaining: number
  reserved: number
}
export type Person = { id: string; name: string; email: string; phone: string; created_at: string }
export type Booking = Person & {
  workshop_id: string
  contact_id: string | null
  status: 'coming' | 'in_progress' | 'cancelled'
}
export type Contact = Person & { subscribed: boolean }
export type Staff = {
  id: string
  username: string
  first_name: string
  last_name: string
  role: 'admin' | 'worker'
  status: 'approved' | 'pending'
}
export type Dashboard = {
  me: Staff
  team: Staff[]
  workshops: Workshop[]
  bookings: Booking[]
  contacts: Contact[]
}
// English visitors read the English text where staff wrote one, and the original elsewhere.
export function inEnglish(w: Workshop): Workshop {
  return {
    ...w,
    title: w.title_en || w.title,
    category: w.category_en || w.category,
    host: w.host_en || w.host,
    excerpt: w.excerpt_en || w.excerpt,
    description: w.description_en || w.description,
  }
}
export const statusLabels = { in_progress: t('قيد المتابعة'), coming: t('قادم'), cancelled: t('ملغى') }
const venue = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jerusalem',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export function expired(w: Pick<Workshop, 'day' | 'duration'>, now = new Date()) {
  return w.day + ' ' + w.duration.slice(0, 5) <= venue.format(now)
}
export function date(day: string) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
export function hour(time: string) {
  return new Date('2000-01-01T' + time.slice(0, 5) + ':00Z').toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}
