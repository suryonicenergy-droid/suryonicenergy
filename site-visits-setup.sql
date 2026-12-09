-- SURYONIC ENERGY Site Visit Management
-- Run once in Supabase SQL Editor.
create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  customer_enquiry_id uuid not null references public.customer_enquiries(id) on delete cascade,
  visit_date date not null default current_date,
  visit_status text not null default 'scheduled'
    check (visit_status in ('scheduled','completed','rescheduled','cancelled')),
  roof_type text,
  roof_area_sqft numeric(10,2) check (roof_area_sqft is null or roof_area_sqft >= 0),
  roof_direction text,
  shadow_status text,
  structure_notes text,
  site_address text,
  map_location text,
  photo_urls text,
  estimated_capacity_kw numeric(8,2) check (estimated_capacity_kw is null or estimated_capacity_kw >= 0),
  visit_report text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists site_visits_customer_idx on public.site_visits(customer_enquiry_id);
create index if not exists site_visits_date_idx on public.site_visits(visit_date desc);

alter table public.site_visits enable row level security;

drop policy if exists "Suryonic admins manage site visits" on public.site_visits;
create policy "Suryonic admins manage site visits"
on public.site_visits
for all
to authenticated
using (public.is_suryonic_admin())
with check (public.is_suryonic_admin());

create or replace function public.set_site_visits_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists site_visits_updated_at on public.site_visits;
create trigger site_visits_updated_at
before update on public.site_visits
for each row execute function public.set_site_visits_updated_at();

grant select, insert, update, delete on public.site_visits to authenticated;
