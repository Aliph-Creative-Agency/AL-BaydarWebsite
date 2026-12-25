// Page metadata shared by the Node server and the Cloudflare Worker.
const pages: Record<string, [string, string]> = {
  '/': [
    'البيدر، بيتٌ للمعرفة والحِرفة',
    'مساحة مجتمعية إبداعية للشباب والشابات في القدس، جبل الزيتون. تعرّف على حكايتنا ومساحاتنا وورش العمل.',
  ],
  '/contact': [
    'تواصل مع البيدر',
    'موقع البيدر في جبل الزيتون، الهاتف والبريد الإلكتروني وروابط التواصل.',
  ],
  '/workshops': [
    'ورش العمل في البيدر',
    'تعرّف على الورش القادمة في البيدر والمقاعد المتبقية واحجز مقعدك.',
  ],
  '/privacy': ['سياسة الخصوصية في البيدر', 'ما المعلومات التي نجمعها ولماذا، وما هي حقوقك.'],
  '/terms': ['شروط الاستخدام والحجز في البيدر', 'شروط استخدام الموقع وحجز الورش.'],
  '/accessibility': ['إتاحة موقع البيدر', 'ملاءمة الموقع للأشخاص ذوي الإعاقة وطرق التواصل.'],
  '/unsubscribe': ['إلغاء الاشتراك في أخبار البيدر', 'إيقاف تلقّي أخبار البيدر.'],
  '/admin': ['إدارة البيدر', 'دخول فريق البيدر'],
}
const englishPages: Record<string, [string, string]> = {
  '/': [
    'Al Baydar, a home for knowledge and craft',
    'A creative community space for young people on the Mount of Olives, Jerusalem. Discover our story, our spaces and our workshops.',
  ],
  '/contact': [
    'Contact Al Baydar',
    'Find Al Baydar on the Mount of Olives, and reach us by phone, email or social media.',
  ],
  '/workshops': [
    'Workshops at Al Baydar',
    'See the upcoming workshops at Al Baydar and the places left, and book yours.',
  ],
  '/privacy': [
    'Privacy policy | Al Baydar',
    'What information we collect and why, and what your rights are.',
  ],
  '/terms': [
    'Terms of use and booking | Al Baydar',
    'The terms for using the website and booking workshops.',
  ],
  '/accessibility': [
    'Accessibility | Al Baydar',
    'How the website is adapted for people with disabilities, and how to contact us.',
  ],
  '/unsubscribe': ['Unsubscribe from Al Baydar news', 'Stop receiving news from Al Baydar.'],
  '/admin': ['Al Baydar staff dashboard', 'Sign in for the Al Baydar team'],
}
const site = 'https://baydr.org'
export const security = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}
// Tells search engines that both addresses are one page in two languages.
function alternates(key: string) {
  const tail = key === '/' ? '' : key
  return `<link rel="alternate" hreflang="ar" href="${site}${key}"><link rel="alternate" hreflang="en" href="${site}/en${tail}">`
}
export function page(path: string, html: string) {
  // English pages live under /en, for example /en/contact.
  const english = /^\/en(\/|$)/.test(path)
  const key = (english ? path.slice(3) : path).replace(/\/$/, '') || '/'
  const admin = key.toLowerCase() === '/admin'
  const detail = /^\/workshops\/[^/]+$/.test(key)
  const known = Object.hasOwn(pages, key)
  const [title, description] = known
    ? (english ? englishPages : pages)[key]
    : english
      ? detail
        ? [
            'Workshop details and booking at Al Baydar',
            'The date, host and booking details of this workshop.',
          ]
        : ['Page not found | Al Baydar', 'Back to Al Baydar']
      : detail
        ? ['تفاصيل الورشة والحجز في البيدر', 'الموعد ومقدّم الورشة وتفاصيل الحجز في البيدر.']
        : ['الصفحة غير موجودة في البيدر', 'العودة إلى البيدر']
  return {
    status: known || detail ? 200 : 404,
    headers: (admin ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}) as Record<string, string>,
    html: html
      .replace('<html lang="ar" dir="rtl">', english ? '<html lang="en" dir="ltr">' : '$&')
      .replace(
        '<title>البيدر</title>',
        '<title>' +
          title +
          '</title>' +
          (admin ? '<meta name="robots" content="noindex, nofollow">' : known ? alternates(key) : ''),
      )
      .replace('بيتٌ للمعرفة والحِرفة في القدس', description),
  }
}
