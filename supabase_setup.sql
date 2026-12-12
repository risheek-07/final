-- Run this once in Supabase -> SQL Editor if you want live public feed mirroring
create table if not exists public.public_reports (
  tracking_code text primary key,
  category text,
  severity text,
  status text,
  departments text[],
  location text,
  area text,
  street text,
  pincode text,
  latitude double precision,
  longitude double precision,
  image_urls text[],
  ai_summary text,
  updated_at timestamptz default now()
);

alter table public.public_reports enable row level security;

create policy "Allow public read access"
on public.public_reports
for select
to anon, authenticated
using (true);
