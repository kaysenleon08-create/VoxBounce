-- LeadLoop: profiles + leads with RLS
-- Run via Supabase SQL editor or `supabase db push`

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null default '',
  industry text not null default '',
  phone_number text not null default '',
  custom_questions jsonb not null default '[]'::jsonb,
  stripe_customer_id text,
  subscription_status text,
  plan_type text,
  current_period_end timestamptz,
  google_sheet_id text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- leads
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.profiles (id) on delete cascade,
  customer_phone text not null,
  customer_name text,
  status text not null default 'New'
    check (status in ('New', 'Qualifying', 'Qualified', 'Booked', 'FollowUp', 'Lost')),
  urgency text
    check (urgency is null or urgency in ('Emergency', 'Soon', 'Flexible')),
  issue_clean text,
  address text,
  availability text,
  notes text,
  custom_answers jsonb not null default '{}'::jsonb,
  chat_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists leads_business_id_created_at_idx
  on public.leads (business_id, created_at desc);

alter table public.leads enable row level security;

create policy "leads_select_own"
  on public.leads for select
  using (auth.uid() = business_id);

create policy "leads_insert_own"
  on public.leads for insert
  with check (auth.uid() = business_id);

create policy "leads_update_own"
  on public.leads for update
  using (auth.uid() = business_id);

create policy "leads_delete_own"
  on public.leads for delete
  using (auth.uid() = business_id);
