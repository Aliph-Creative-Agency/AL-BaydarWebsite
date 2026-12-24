-- Optional for deployments of the new server. Run once in the target database.
-- The existing capacity trigger remains in force. No existing records are changed.
begin;
create or replace function public.baydar_book(
  p_workshop uuid, p_name text, p_phone text, p_email text, p_subscribed boolean
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  event public.workshops%rowtype;
  person_id uuid;
  email_key text := lower(trim(p_email));
begin
  select * into event from public.workshops where id=p_workshop for update;
  if not found then raise exception 'BAYDAR_MISSING'; end if;
  if event.completed or (event.day::date + event.duration::time) <= timezone('Asia/Jerusalem',clock_timestamp())
    then raise exception 'BAYDAR_ENDED'; end if;
  insert into public.contacts as c (name,phone,email,subscribed)
    values (p_name,p_phone,email_key,p_subscribed)
    on conflict (email) do update set name=excluded.name,phone=excluded.phone,
      subscribed=c.subscribed or excluded.subscribed
    returning id into person_id;
  if exists (select 1 from public.workshop_bookings where workshop_id=p_workshop and status<>'cancelled'
    and (contact_id=person_id or lower(email)=email_key)) then raise exception 'BAYDAR_DUPLICATE'; end if;
  if (select count(*) from public.workshop_bookings where workshop_id=p_workshop and status<>'cancelled')>=event.capacity
    then raise exception 'Workshop is fully booked'; end if;
  insert into public.workshop_bookings(workshop_id,contact_id,name,phone,email,status)
    values(p_workshop,person_id,p_name,p_phone,email_key,'in_progress');
end;
$$;

create or replace function public.baydar_edit_person(
  p_booking uuid, p_name text, p_phone text, p_email text
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare person_id uuid;
begin
  select contact_id into person_id from public.workshop_bookings where id=p_booking for update;
  if not found then raise exception 'BAYDAR_MISSING'; end if;
  if exists(select 1 from public.contacts where email=p_email and id is distinct from person_id)
    then raise exception 'BAYDAR_EMAIL'; end if;
  update public.contacts set name=p_name,phone=p_phone,email=p_email where id=person_id;
  update public.workshop_bookings set name=p_name,phone=p_phone,email=p_email
    where contact_id=person_id or id=p_booking;
end;
$$;
revoke all on function public.baydar_book(uuid,text,text,text,boolean), public.baydar_edit_person(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.baydar_book(uuid,text,text,text,boolean), public.baydar_edit_person(uuid,text,text,text) to service_role;
commit;
