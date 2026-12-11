-- SURYONIC ENERGY | Calculator Leads
-- Run once in Supabase SQL Editor before enabling Admin lead capture.
create table if not exists public.calculator_leads (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 mobile text not null,
 email text,
 city text,
 calculator_mode text not null check (calculator_mode in ('quick','advanced')),
 monthly_units numeric not null check (monthly_units > 0 and monthly_units <= 750),
 monthly_bill numeric,
 tariff_per_unit numeric,
 state text,
 roof_area_sqft numeric,
 roof_type text,
 system_type text,
 roof_direction text,
 shading text,
 connection_phase text,
 backup_required boolean not null default false,
 recommended_kw numeric not null,
 estimated_generation_min numeric,
 estimated_generation_max numeric,
 estimated_price numeric,
 estimated_central_subsidy numeric not null default 0,
 estimated_bihar_subsidy numeric not null default 0,
 estimated_total_subsidy numeric not null default 0,
 estimated_net_cost numeric,
 estimated_monthly_savings numeric,
 estimated_payback_years numeric,
 status text not null default 'new' check (status in ('new','contacted','site_visit','quoted','converted','closed')),
 created_at timestamptz not null default now()
);
create index if not exists calculator_leads_created_at_idx on public.calculator_leads(created_at desc);
create index if not exists calculator_leads_status_idx on public.calculator_leads(status);
alter table public.calculator_leads enable row level security;
drop policy if exists "Public can submit calculator leads" on public.calculator_leads;
create policy "Public can submit calculator leads" on public.calculator_leads
 for insert to anon, authenticated
 with check (
  length(trim(name)) between 2 and 100
  and length(regexp_replace(mobile,'[^0-9]','','g')) between 10 and 13
  and calculator_mode in ('quick','advanced')
  and monthly_units > 0 and monthly_units <= 750
 );
drop policy if exists "Suryonic admins can read calculator leads" on public.calculator_leads;
create policy "Suryonic admins can read calculator leads" on public.calculator_leads
 for select to authenticated using (public.is_suryonic_admin());
drop policy if exists "Suryonic admins can update calculator leads" on public.calculator_leads;
create policy "Suryonic admins can update calculator leads" on public.calculator_leads
 for update to authenticated using (public.is_suryonic_admin()) with check (public.is_suryonic_admin());
grant insert on public.calculator_leads to anon, authenticated;
grant select, update on public.calculator_leads to authenticated;
