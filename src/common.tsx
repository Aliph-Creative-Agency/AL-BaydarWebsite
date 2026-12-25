import { useEffect, useRef, type ReactNode } from 'react'
import { MapPin, X } from 'lucide-react'
import { useRouterState } from '@tanstack/react-router'
import { t, english } from './lang'
export const maps = 'https://www.google.com/maps/search/?api=1&query=Mount+of+Olives+Jerusalem'
export const group = 'https://chat.whatsapp.com/IDQWaDgvgoo7E7T11h5wy0'
export const instagram = 'https://www.instagram.com/al.baydr/'
export const external = { target: '_blank', rel: 'noopener noreferrer' }
export function Location() {
  return (
    <a className="inline location" href={maps} {...external}>
      <MapPin size={19} />
      {t('القدس، جبل الزيتون')}
    </a>
  )
}
export function Mark() {
  return <img className="mark" src="/media/albaydar-wordmark-clean.png" alt={t('البيدر')} />
}
export function Dialog({
  title,
  close,
  children,
  side = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  side?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={side ? 'drawer' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogInner">
        <div className="split">
          <h2>{title}</h2>
          <button className="circle" aria-label={t('إغلاق')} type="button" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function LanguageSwitch() {
  const { pathname, searchStr, hash } = useRouterState({ select: (s) => s.location })
  const path = english ? pathname : '/en' + (pathname === '/' ? '' : pathname)
  return (
    <a
      className="language"
      lang={english ? 'ar' : 'en'}
      href={path + searchStr + (hash && '#' + hash)}
    >
      <span>{english ? t('العربية') : 'English'}</span>
      <span aria-hidden="true">{english ? t('ع') : 'EN'}</span>
    </a>
  )
}
export function Wheat() {
  return (
    <svg className="wheat" viewBox="0 0 72 104" fill="currentColor" aria-hidden="true">
      <path d="M8 102Q39 80 53 26Q42 83 11 104Z" />
      <path d="M51 33Q48 20 64 2Q64 20 51 33M48 44Q33 37 39 12Q51 30 48 44M50 43Q54 31 71 24Q66 41 50 43M42 59Q26 49 29 28Q44 43 42 59M44 59Q51 44 70 43Q61 58 44 59M34 75Q19 65 17 44Q34 56 34 75M36 74Q46 61 63 61Q55 75 36 74M23 88Q7 81 5 60Q20 72 23 88M26 88Q40 77 56 78Q42 91 26 88" />
    </svg>
  )
}
