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
  '/admin': ['إدارة البيدر', 'دخول فريق البيدر'],
}
export const security = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}
export function page(path: string, html: string) {
  const key = path.replace(/\/$/, '') || '/'
  const admin = key.toLowerCase() === '/admin'
  const detail = /^\/workshops\/[^/]+$/.test(key)
  const known = Object.hasOwn(pages, key)
  const [title, description] = known
    ? pages[key]
    : detail
      ? ['تفاصيل الورشة والحجز في البيدر', 'الموعد ومقدّم الورشة وتفاصيل الحجز في البيدر.']
      : ['الصفحة غير موجودة في البيدر', 'العودة إلى البيدر']
  return {
    status: known || detail ? 200 : 404,
    headers: (admin ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}) as Record<string, string>,
    html: html
      .replace(
        '<title>البيدر</title>',
        '<title>' +
          title +
          '</title>' +
          (admin ? '<meta name="robots" content="noindex, nofollow">' : ''),
      )
      .replace('بيتٌ للمعرفة والحِرفة في القدس', description),
  }
}
