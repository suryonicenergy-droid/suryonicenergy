-- SURYONIC ENERGY Website Analytics
-- Run this entire file once in Supabase SQL Editor.
-- Stores anonymous page-view events only; no names, phone numbers, IP addresses or form contents.
create table if not exists public.website_analytics (
  id bigint generated always as identity primary key,
  visitor_id text not null,
  session_id text not null,
  page_path text not null,
  page_title text,
  referrer text,
  event_type text not null default 'page_view' check (event_type = 'page_view'),
  created_at timestamptz not null default now()
);
create index if not exists website_analytics_created_at_idx on public.website_analytics(created_at desc);
create index if not exists website_analytics_visitor_idx on public.website_analytics(visitor_id, created_at desc);
create index if not exists website_analytics_session_idx on public.website_analytics(session_id, created_at desc);
alter table public.website_analytics enable row level security;
drop policy if exists "Public can record anonymous website page views" on public.website_analytics;
create policy "Public can record anonymous website page views"
on public.website_analytics for insert to anon, authenticated
with check (
  event_type = 'page_view'
  and length(visitor_id) between 16 and 80
  and length(session_id) between 16 and 80
  and length(page_path) between 1 and 300
  and (page_title is null or length(page_title) <= 200)
  and (referrer is null or length(referrer) <= 500)
);
drop policy if exists "Suryonic admins can read website analytics" on public.website_analytics;
create policy "Suryonic admins can read website analytics"
on public.website_analytics for select to authenticated
using (public.is_suryonic_admin());
grant insert on public.website_analytics to anon, authenticated;
grant select on public.website_analytics to authenticated;
grant usage, select on sequence public.website_analytics_id_seq to anon, authenticated;
