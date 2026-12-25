import { t } from './lang'
export const rooms = {
  hall: {
    title: t('المساحة الكبيرة'),
    type: t('قاعة مرنة'),
    lead: t('لما العدد يكبر… منكبر المساحة!'),
    text: t('اجتماعات، تدريبات، عروض، فعاليات وأكثر. المساحة بتتغيّر حسب احتياجكم.'),
  },
  office: {
    title: t('المكتب'),
    type: t('مساحة عمل للمجتمعات والشركات'),
    lead: t('هون منبع الابتكار!'),
    text: t(
      'قاعدة بتشتغل منها مجتمعات ومبادرات وشركات. هون بتطوّر مشاريعها، بتتبادل الخبرات، وبتحوّل الفكرة لشي حقيقي.',
    ),
  },
  ghars: {
    title: t('الغرس'),
    type: t('غرفة التدريب والورشات'),
    lead: t('هون بتبدأ الأفكار!'),
    text: t('دورات، ورشات، تدريبات واجتماعات… والمساحة متاحة كمان للإيجار.'),
  },
  khabia: {
    title: t('الخابية'),
    type: t('المطبخ والمساحة الاجتماعية'),
    lead: t('مش كل شيء تعلّم 😌'),
    text: t('مكان للقهوة، الاستراحة، الحكي… وحتى شوي لعب بين النشاطات.'),
  },
  hasad: {
    title: t('الحصاد'),
    type: t('مساحة الطلاب'),
    lead: t('هون فيك تركز 🌿'),
    text: t('مكان هادي للي بده يركز، يدرس، يشتغل أو ينجز شغله بعيد عن الضجة.'),
  },
}
export const info = {
  screen: { title: t('شاشة العرض'), text: t('للعروض المرئية والتدريبات في المساحة الكبيرة.') },
  seating: { title: t('زاوية الجلسة'), text: t('زاوية للجلوس والحكي بين النشاطات.') },
  board: { title: t('السبورة'), text: t('لمشاركة الأفكار وتدوين الملاحظات.') },
  desks: { title: t('مكاتب العمل'), text: t('مكاتب للدراسة والعمل بهدوء.') },
  table: { title: t('طاولة الطعام'), text: t('هون منتجمّع حول الطاولة وقت الاستراحة.') },
  kitchen: { title: t('المطبخ'), text: t('مساحة لتحضير القهوة والشاي.') },
  display: { title: t('شاشة التدريب'), text: t('لعرض المواد والشروحات خلال الدورات والورشات.') },
  seats: { title: t('مقاعد التدريب'), text: t('مقاعد مع طاولات صغيرة للكتابة وتدوين الملاحظات.') },
}
export const images = {
  hall: 'pano-main-hall.jpg',
  hasad: 'pano-al-hasad.jpg',
  khabia: 'pano-al-khabia.jpg',
  ghars: 'pano-al-ghars.jpg',
}
// Sharp versions replace the light image above once they arrive: a medium one while the
// page scrolls past, and the full photograph after the visitor enters a room.
export function sharpImage(id: Scene, maxTexture: number, entered: boolean) {
  const { deviceMemory: memory } = navigator as { deviceMemory?: number }
  const phone = Math.min(screen.width, screen.height) < 600
  let width = phone ? 4096 : 6000
  // Safari does not report memory, so iPhones stay on the medium photograph.
  if (entered) width = phone && (memory ?? 0) < 8 ? 6000 : 8000
  if (maxTexture < 8192 || (memory ?? 8) < 4) width = 4096
  return { width, path: images[id].replace('.jpg', '-' + width + '.webp') }
}
export type Room = keyof typeof rooms
export type Scene = keyof typeof images
export type Target = Room | keyof typeof info
// Label position in the photograph. Where a label sits below writing, the last
// number is the height the guided tour looks at instead.
export const points: Record<Scene, [Target, number, number, number?][]> = {
  hall: [
    ['hasad', 0.39, 0.52],
    ['office', 0.607, 0.52],
    ['ghars', 0.873, 0.52],
    ['khabia', 0.14, 0.53],
    ['screen', 0.5, 0.48],
    ['seating', 0.785, 0.66],
  ],
  hasad: [
    ['hall', 0.484, 0.51],
    ['board', 0.64, 0.592, 0.54],
    ['desks', 0.3, 0.66],
  ],
  khabia: [
    ['hall', 0.995, 0.54],
    ['table', 0.5, 0.67],
    ['kitchen', 0.61, 0.57],
  ],
  ghars: [
    ['hall', 0.004, 0.55],
    ['display', 0.465, 0.558, 0.51],
    ['board', 0.556, 0.592, 0.54],
    ['seats', 0.5, 0.66],
  ],
}
export const turn = Math.PI * 2
export function spherical(x: number, y: number) {
  return { yaw: (x - 0.5) * turn, pitch: (0.5 - y) * Math.PI }
}
export function chapter(yaw: number): Room {
  let best = Infinity,
    room: Room = 'hall'
  for (const [id, x] of points.hall) {
    // The office appears only on its own door and in the model.
    if (id === 'seating' || id === 'office') continue
    const diff = yaw - spherical(x, 0.5).yaw
    const distance = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)))
    if (distance < best) {
      room = id === 'screen' ? 'hall' : (id as Room)
      best = distance
    }
  }
  return room
}
