export const rooms = {
  hall: {
    title: 'المساحة الكبيرة',
    type: 'قاعة مرنة',
    lead: 'لما العدد يكبر… منكبر المساحة!',
    text: 'اجتماعات، تدريبات، عروض، فعاليات وأكثر. المساحة بتتغيّر حسب احتياجكم.',
  },
  office: {
    title: 'المكتب',
    type: 'الاستقبال والإدارة',
    lead: 'هون بتنظّم كل تفصيلة!',
    text: 'استقبال، تنسيق، ومتابعة… من المكتب بتُدار الزيارات والطلبات وكل تفاصيل اليوم.',
  },
  ghars: {
    title: 'الغرس',
    type: 'غرفة التدريب والورشات',
    lead: 'هون بتبدأ الأفكار!',
    text: 'دورات، ورشات، تدريبات واجتماعات… والمساحة متاحة كمان للإيجار.',
  },
  khabia: {
    title: 'الخابية',
    type: 'المطبخ والمساحة الاجتماعية',
    lead: 'مش كل شيء تعلّم 😌',
    text: 'مكان للقهوة، الاستراحة، الحكي… وحتى شوي لعب بين النشاطات.',
  },
  hasad: {
    title: 'الحصاد',
    type: 'مساحة الطلاب',
    lead: 'هون فيك تركز 🌿',
    text: 'مكان هادي للي بده يركز، يدرس، يشتغل أو ينجز شغله بعيد عن الضجة.',
  },
}
export const info = {
  screen: { title: 'شاشة العرض', text: 'للعروض المرئية والتدريبات في المساحة الكبيرة.' },
  seating: { title: 'زاوية الجلسة', text: 'زاوية للجلوس والحكي بين النشاطات.' },
  board: { title: 'السبورة', text: 'لمشاركة الأفكار وتدوين الملاحظات.' },
  desks: { title: 'مكاتب العمل', text: 'مكاتب للدراسة والعمل بهدوء.' },
  table: { title: 'طاولة الطعام', text: 'هون منتجمّع حول الطاولة وقت الاستراحة.' },
  kitchen: { title: 'المطبخ', text: 'مساحة لتحضير القهوة والشاي.' },
  display: { title: 'شاشة التدريب', text: 'لعرض المواد والشروحات خلال الدورات والورشات.' },
  seats: { title: 'مقاعد التدريب', text: 'مقاعد مع طاولات صغيرة للكتابة وتدوين الملاحظات.' },
}
export const images = {
  hall: 'pano-main-hall.jpg',
  hasad: 'pano-al-hasad.jpg',
  khabia: 'pano-al-khabia.jpg',
  ghars: 'pano-al-ghars.jpg',
}
export type Room = keyof typeof rooms
export type Scene = keyof typeof images
export type Target = Room | keyof typeof info
export const points: Record<Scene, [Target, number, number][]> = {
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
    ['board', 0.64, 0.54],
    ['desks', 0.3, 0.66],
  ],
  khabia: [
    ['hall', 0.995, 0.54],
    ['table', 0.5, 0.67],
    ['kitchen', 0.61, 0.57],
  ],
  ghars: [
    ['hall', 0.004, 0.55],
    ['display', 0.465, 0.5],
    ['board', 0.556, 0.53],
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
    if (id === 'seating') continue
    const diff = yaw - spherical(x, 0.5).yaw
    const distance = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)))
    if (distance < best) {
      room = id === 'screen' ? 'hall' : (id as Room)
      best = distance
    }
  }
  return room
}
