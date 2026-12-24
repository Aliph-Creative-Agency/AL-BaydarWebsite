import type { Store as LimitStore } from 'express-rate-limit'
export type Session = { id: string; until: number }
// Everything the API must remember between requests, apart from the database.
export interface State {
  session(key: string): Session | undefined
  open(key: string, session: Session): void
  close(key: string): void
  closeAll(staff: string): void
  // Undefined uses express-rate-limit's own in-memory counters.
  limits?(name: string): LimitStore
}
export function memoryState(): State {
  const sessions = new Map<string, Session>()
  return {
    session: (key) => sessions.get(key),
    open(key, session) {
      for (const [sid, item] of sessions) if (item.until <= Date.now()) sessions.delete(sid)
      sessions.set(key, session)
    },
    close: (key) => void sessions.delete(key),
    closeAll(staff) {
      for (const [key, item] of sessions) if (item.id === staff) sessions.delete(key)
    },
  }
}
export interface Sql {
  exec<T extends Record<string, unknown>>(query: string, ...values: unknown[]): { toArray(): T[] }
}
// Durable Object storage. It survives the object being unloaded while idle and new deployments.
export function sqlState(sql: Sql): State {
  sql.exec('create table if not exists sessions(key text primary key, id text, until integer)')
  sql.exec('create table if not exists limits(key text primary key, hits integer, reset integer)')
  return {
    session: (key) => sql.exec<Session>('select id, until from sessions where key = ?', key).toArray()[0],
    open(key, { id, until }) {
      sql.exec('delete from sessions where until <= ?', Date.now())
      sql.exec('insert or replace into sessions values(?, ?, ?)', key, id, until)
    },
    close: (key) => void sql.exec('delete from sessions where key = ?', key),
    closeAll: (staff) => void sql.exec('delete from sessions where id = ?', staff),
    limits(name) {
      let window = 60_000
      const row = (key: string) => name + ':' + key
      return {
        init: (options) => void (window = options.windowMs),
        increment(key) {
          const now = Date.now()
          sql.exec('delete from limits where reset <= ?', now)
          const [{ hits, reset }] = sql
            .exec<{ hits: number; reset: number }>(
              'insert into limits values(?, 1, ?) on conflict(key) do update set hits = hits + 1 returning hits, reset',
              row(key),
              now + window,
            )
            .toArray()
          return { totalHits: hits, resetTime: new Date(reset) }
        },
        decrement: (key) =>
          void sql.exec('update limits set hits = max(0, hits - 1) where key = ?', row(key)),
        resetKey: (key) => void sql.exec('delete from limits where key = ?', row(key)),
      }
    },
  }
}
