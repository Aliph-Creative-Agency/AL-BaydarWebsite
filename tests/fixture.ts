// Disposable PostgreSQL. Never imports a local environment or connects to Supabase.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { randomUUID } from 'node:crypto'
import type { Store, Table, Filter, Tables } from '../server/store'
import { staffFields } from '../server/store'
import { website } from '../server/site'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'

export async function fixture(atomic = false, bilingual = atomic) {
  const db = new PGlite({ extensions: { pgcrypto } })
  const secret = randomUUID()
  await db.exec(`create extension pgcrypto;
 create table workshops(id uuid primary key default gen_random_uuid(), slug text unique,title text,category text,day text,time text,duration text,capacity int,host text,description text,excerpt text,image_key text,completed boolean default false,sort_order int);
 create table contacts(id uuid primary key default gen_random_uuid(),email text unique,name text,phone text,subscribed boolean default false,created_at timestamptz default now());
 create table workshop_bookings(id uuid primary key default gen_random_uuid(),contact_id uuid references contacts(id) on delete cascade,workshop_id uuid references workshops(id) on delete cascade,email text,name text,phone text,status text default 'in_progress',created_at timestamptz default now());
 create table admin_users(id uuid primary key default gen_random_uuid(),username text unique,first_name text,last_name text,role text default 'worker',status text default 'pending',password_hash text);`)
  await db.query(
    "insert into admin_users(username,role,status,password_hash) values ('owner','admin','approved',crypt($1,gen_salt('bf')))",
    [secret],
  )
  function condition(filter: Filter, params: unknown[]) {
    const terms = Object.entries(filter).map(
      ([k, v]) => k + (Array.isArray(v) ? ' = ANY($' + params.push(v) + ')' : '=$' + params.push(v)),
    )
    return terms.length ? ' where ' + terms.join(' and ') : ''
  }
  if (bilingual) await db.exec(await readFile('database/english.sql', 'utf8'))
  if (atomic) {
    await db.exec('create role anon;create role authenticated;create role service_role;')
    await db.exec(await readFile('database/atomic.sql', 'utf8'))
  }
  const store: Store = {
    atomic,
    async read<K extends Table>(
      t: K,
      filter: Filter = {},
      fields = t === 'admin_users' ? staffFields : '*',
    ) {
      const params: unknown[] = []
      return (
        await db.query<Tables[K]>('select ' + fields + ' from ' + t + condition(filter, params), params)
      ).rows
    },
    async write(t, fields, filter) {
      const keys = Object.keys(fields),
        params: unknown[] = Object.values(fields)
      const sql = filter
        ? 'update ' +
          t +
          ' set ' +
          keys.map((k, i) => k + '=$' + (i + 1)).join(',') +
          condition(filter, params)
        : 'insert into ' +
          t +
          ' (' +
          keys.join(',') +
          ') values (' +
          keys.map((_, i) => '$' + (i + 1)).join(',') +
          ')'
      return (await db.query<{ id: string }>(sql + ' returning id', params)).rows.map((r) => r.id)
    },
    async remove(t, filter) {
      const params: unknown[] = []
      await db.query('delete from ' + t + condition(filter, params), params)
    },
    async rpc(name, p) {
      switch (name) {
        case 'baydar_book':
          return db.query('select baydar_book($1,$2,$3,$4,$5)', [
            p.p_workshop,
            p.p_name,
            p.p_phone,
            p.p_email,
            p.p_subscribed,
          ])
        case 'baydar_edit_person':
          return db.query('select baydar_edit_person($1,$2,$3,$4)', [
            p.p_booking,
            p.p_name,
            p.p_phone,
            p.p_email,
          ])
        case 'register_worker':
          return db.query(
            "insert into admin_users(first_name,last_name,username,password_hash) values($1,$2,$3,crypt($4,gen_salt('bf')))",
            [p._first_name, p._last_name, p._username, p._password],
          )
        case 'get_staff_role':
          return (
            await db.query<{ role: string }>(
              "select role from admin_users where username=$1 and password_hash=crypt($2,password_hash) and status='approved'",
              [p._username, p._password],
            )
          ).rows[0]?.role
        case 'change_staff_password':
          return !!(
            await db.query(
              "update admin_users set password_hash=crypt($3,gen_salt('bf')) where username=$1 and password_hash=crypt($2,password_hash) and status='approved' returning id",
              [p._username, p._old_password, p._new_password],
            )
          ).rows.length
        default:
          throw Error(name)
      }
    },
    async upload() {},
    async sign() {
      return '/media/workshop-coffee.jpg'
    },
  }
  const app = await website(store)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('no local port')
  const url = 'http://127.0.0.1:' + address.port
  return {
    db,
    store,
    url,
    secret,
    async close() {
      server.close()
      server.closeAllConnections()
      await db.close()
    },
  }
}
export const sample = {
  title: 'فن الخط العربي',
  category: 'خط عربي',
  capacity: 2,
  host: 'فريق البيدر',
  day: '2099-07-02',
  time: '14:00',
  duration: '16:00',
  image_key: 'calligraphy',
  description: 'تجربة الخط العربي والتدريب على كتابة الحروف بالقلم.',
  excerpt: 'تجربة الخط العربي بالقلم.',
  slug: 'خط',
}
export const visitor = {
  name: 'زائر للتجربة',
  phone: '0000000000',
  email: 'visitor@example.com',
  agreed: true,
  subscribed: true,
}
