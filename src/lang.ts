import { translations } from './english'
// Every page exists twice: /contact in Arabic and /en/contact in English. Changing
// language loads the other address, so the choice stays fixed while a page is open.
export const english = typeof location !== 'undefined' && /^\/en(\/|$)/.test(location.pathname)
export const base = english ? '/en' : ''
export const direction = english ? 'ltr' : 'rtl'
export const locale = english ? 'en-GB' : 'ar-PS'
// The type refuses Arabic text that has no translation.
export function t(arabic: keyof typeof translations): string {
  return english ? translations[arabic] : arabic
}
// Messages from the server arrive in Arabic.
export function received(message: string) {
  return english && Object.hasOwn(translations, message)
    ? translations[message as keyof typeof translations]
    : message
}
