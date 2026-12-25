-- Optional English text for workshops. Run once in the Supabase SQL editor.
-- Only adds empty columns. No existing records are changed, and running it twice is safe.
alter table public.workshops
  add column if not exists title_en text,
  add column if not exists category_en text,
  add column if not exists host_en text,
  add column if not exists excerpt_en text,
  add column if not exists description_en text;
notify pgrst, 'reload schema';
