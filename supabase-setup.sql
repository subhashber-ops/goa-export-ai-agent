-- GOA EXPORT ENTERPRISES: run in Supabase SQL Editor.
-- First create your admin user in Supabase Authentication > Users.
-- Then replace YOUR_AUTH_USER_UUID below with that user's UUID and run the INSERT.
create extension if not exists pgcrypto;
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.buyers (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text,
  email text,
  country text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  product text not null,
  quantity text not null,
  destination text not null,
  details text,
  status text not null default 'New' check (status in ('New','Contacted','Qualified','Closed')),
  created_at timestamptz not null default now()
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.buyers(id),
  product text not null,
  quantity text,
  order_status text not null default 'Pending',
  payment_status text not null default 'Pending',
  created_at timestamptz not null default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id),
  amount numeric(14,2),
  currency text default 'USD',
  payment_status text not null default 'Pending',
  reference text,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
alter table public.buyers enable row level security;
alter table public.enquiries enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
create or replace function public.is_goa_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admin_users where user_id = auth.uid()); $$;
revoke all on function public.is_goa_admin() from public;
grant execute on function public.is_goa_admin() to authenticated;
drop policy if exists "admins can read own admin row" on public.admin_users;
create policy "admins can read own admin row" on public.admin_users for select to authenticated using (user_id = auth.uid());
drop policy if exists "public can submit enquiries" on public.enquiries;
create policy "public can submit enquiries" on public.enquiries for insert to anon, authenticated with check (status = 'New');
drop policy if exists "admins manage enquiries" on public.enquiries;
create policy "admins manage enquiries" on public.enquiries for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());
drop policy if exists "admins manage buyers" on public.buyers;
create policy "admins manage buyers" on public.buyers for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());
drop policy if exists "admins manage orders" on public.orders;
create policy "admins manage orders" on public.orders for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());
drop policy if exists "admins manage payments" on public.payments;
create policy "admins manage payments" on public.payments for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());
-- After creating the Auth user, run separately:
-- insert into public.admin_users(user_id) values ('YOUR_AUTH_USER_UUID');
