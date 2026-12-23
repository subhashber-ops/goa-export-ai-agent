-- GOA Export AI Agents: additive migration. Existing website tables are not modified.
create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  agent_type text not null check (agent_type in ('buyer_research','lead_qualification','offer_draft','negotiation_assist')),
  status text not null default 'queued' check (status in ('queued','completed','failed','pending_approval','approved','rejected')),
  input_data jsonb not null default '{}'::jsonb,
  output_data jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.agent_approvals (
  id uuid primary key default gen_random_uuid(),
  agent_run_id uuid not null references public.agent_runs(id) on delete cascade,
  action_type text not null check (action_type in ('send_email','send_whatsapp','place_call','issue_quote','accept_offer','create_payment','other')),
  action_payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected','executed','failed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  execution_result jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.agent_sources (
  id uuid primary key default gen_random_uuid(),
  agent_run_id uuid not null references public.agent_runs(id) on delete cascade,
  source_url text not null,
  source_title text,
  retrieved_at timestamptz not null default now(),
  notes text
);

alter table public.agent_runs enable row level security;
alter table public.agent_approvals enable row level security;
alter table public.agent_sources enable row level security;

drop policy if exists "admins manage agent runs" on public.agent_runs;
create policy "admins manage agent runs" on public.agent_runs
  for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());

drop policy if exists "admins manage agent approvals" on public.agent_approvals;
create policy "admins manage agent approvals" on public.agent_approvals
  for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());

drop policy if exists "admins manage agent sources" on public.agent_sources;
create policy "admins manage agent sources" on public.agent_sources
  for all to authenticated using (public.is_goa_admin()) with check (public.is_goa_admin());

-- Do not add anon policies. Agents and their audit trail are admin-only.
