export type Workshop = {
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
export const statusLabels = { in_progress: 'قيد المتابعة', coming: 'قادم', cancelled: 'ملغى' }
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
  return new Date(day + 'T12:00:00Z').toLocaleDateString('ar-PS', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
export function hour(time: string) {
  return new Date('2000-01-01T' + time.slice(0, 5) + ':00Z').toLocaleTimeString('ar-PS', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}
