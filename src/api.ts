import { useEffect, useState } from 'react'
import { inEnglish, type Workshop } from './model'
import { t, received, english } from './lang'
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export async function api<T = void>(path: string, data?: unknown): Promise<T> {
  const upload = data instanceof File
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      'X-Baydar': '1',
      ...(data === undefined ? {} : { 'Content-Type': upload ? data.type : 'application/json' }),
    },
    body: upload ? data : JSON.stringify(data),
  }).catch(() => {
    throw new ApiError(t('تعذّر الاتصال. تحقّق من الإنترنت وحاول مجددًا.'), 0)
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json)
    throw new ApiError(
      json?.error ? received(json.error) : t('تعذّر تحميل البيانات، حاول مرّة أخرى.'),
      res.status,
    )
  return json
}
export function useWorkshops(slug?: string) {
  const [version, reload] = useState(0)
  const [state, set] = useState<{ path?: string; rows?: Workshop[]; error?: string }>({})
  const path = 'workshops' + (slug ? '?slug=' + encodeURIComponent(slug) : '')
  useEffect(() => {
    let active = true,
      seq = 0
    function load() {
      const request = ++seq
      api<Workshop[]>(path).then(
        (rows) => {
          if (active && request === seq) set({ path, rows: english ? rows.map(inEnglish) : rows })
        },
        (e) => {
          if (active && request === seq) set({ path, error: e.message })
        },
      )
    }
    load()
    const interval = setInterval(() => {
      if (!document.hidden) load()
    }, 60000)
    window.addEventListener('focus', load)
    return () => {
      active = false
      clearInterval(interval)
      window.removeEventListener('focus', load)
    }
  }, [path, version])
  return {
    ...(state.path === path ? state : {}),
    retry: () => {
      set({})
      reload((v) => v + 1)
    },
  }
}
