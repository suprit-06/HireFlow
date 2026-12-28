-- Run in the Supabase SQL editor. The backend uses a server-only service role key;
-- clients must never receive that key. Keep the resumes bucket private.
create extension if not exists pgcrypto;
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_url text not null,
  raw_text text not null,
  created_at timestamptz not null default now()
);
create index if not exists resumes_user_id_idx on public.resumes(user_id);
create table if not exists public.screenings (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  jd_text text not null,
  overall_score numeric not null check (overall_score between 0 and 100),
  strengths jsonb not null,
  weaknesses jsonb not null,
  missing_keywords jsonb not null,
  ai_feedback text not null,
  created_at timestamptz not null default now()
);
create index if not exists screenings_resume_id_idx on public.screenings(resume_id);
alter table public.resumes enable row level security;
alter table public.screenings enable row level security;
revoke all on public.resumes, public.screenings from public, anon, authenticated;
grant select, insert on public.resumes, public.screenings to service_role;
insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false)
on conflict (id) do update set public = false;
