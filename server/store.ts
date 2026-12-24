import { createClient } from '@supabase/supabase-js'
import type { Workshop, Staff, Booking, Contact } from '../src/model'
export type Tables = {
  workshops: Workshop
  admin_users: Staff
  workshop_bookings: Booking
  contacts: Contact
}
export type Table = keyof Tables
export type Filter = Record<string, string | string[] | boolean>
export type Fields = Record<string, string | number | boolean | null>
export const staffFields = 'id,username,first_name,last_name,status,role'
export interface Store {
  atomic?: boolean
  read<K extends Table>(table: K, filter?: Filter, fields?: string): Promise<Tables[K][]>
  write(table: Table, fields: Fields, filter?: Filter): Promise<string[]>
  remove(table: Table, filter: Filter): Promise<void>
  rpc(name: string, params: Fields): Promise<unknown>
  sign(path: string): Promise<string>
  upload(path: string, file: Buffer, type: string): Promise<void>
}
export function supabaseStore(): Store {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const bucket = db.storage.from('workshop-images')
  // Column and table names come exclusively from the service, never from request keys.
  function where<Q extends { filter: (field: string, op: string, value: unknown) => unknown }>(
    query: Q,
    filter: Filter,
  ) {
    for (const [key, value] of Object.entries(filter))
      query = (
        Array.isArray(value)
          ? query.filter(key, 'in', '(' + value.join(',') + ')')
          : query.filter(key, 'eq', value)
      ) as Q
    return query
  }
  return {
    atomic: process.env.BAYDAR_ATOMIC === '1',
    async read<K extends Table>(
      table: K,
      filter: Filter = {},
      fields = table === 'admin_users' ? staffFields : '*',
    ) {
      const rows: Tables[K][] = []
      for (let start = 0; ; start += 500) {
        const { data, error } = await where(db.from(table).select(fields), filter)
          .order('id')
          .range(start, start + 499)
        if (error) throw error
        rows.push(...(data as unknown as Tables[K][]))
        if (data.length < 500) return rows
      }
    },
    async write(table, fields, filter) {
      const query = filter ? where(db.from(table).update(fields), filter) : db.from(table).insert(fields)
      const { data, error } = await query.select('id')
      if (error) throw error
      return data.map((row) => row.id as string)
    },
    async remove(table, filter) {
      const { error } = await where(db.from(table).delete(), filter)
      if (error) throw error
    },
    async rpc(name, params) {
      const { data, error } = await db.rpc(name, params)
      if (error) throw error
      return data
    },
    async sign(path) {
      const { data, error } = await bucket.createSignedUrl(path, 3600)
      if (error) throw error
      return data.signedUrl
    },
    async upload(path, file, contentType) {
      const { error } = await bucket.upload(path, file, { contentType })
      if (error) throw error
    },
  }
}
