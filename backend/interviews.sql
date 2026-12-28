-- Optional signed-in interviews. Run once in the Supabase SQL editor.
begin;
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  jd_text text not null,
  interviewer_persona text not null default 'technical_manager',
  status text not null default 'active' check (status in ('active','completed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  average_score numeric check (average_score between 0 and 100),
  review jsonb
);
alter table public.interviews add column if not exists review jsonb;
create index if not exists interviews_owner on public.interviews(user_id, started_at);
create table if not exists public.interview_turns (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  turn_order integer not null check (turn_order between 1 and 15),
  speaker text not null check (speaker in ('interviewer','candidate')),
  message text not null,
  audio_url text,
  created_at timestamptz not null default now()
);
create unique index if not exists interview_order on public.interview_turns(interview_id, turn_order);
alter table public.interviews enable row level security;
alter table public.interview_turns enable row level security;
revoke all on public.interviews, public.interview_turns from public, anon, authenticated;
grant select, insert, update on public.interviews, public.interview_turns to service_role;

-- Commit each candidate/interviewer pair together. Reject stale concurrent replies.
create or replace function public.save_interview_turns(
  p_id uuid, p_owner text, p_expected integer, p_jd text,
  p_turns jsonb, p_review jsonb, p_score numeric
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_expected = 0 then
    insert into public.interviews(id,user_id,jd_text) values (p_id,p_owner,p_jd);
  end if;
  perform 1 from public.interviews where id=p_id and user_id=p_owner and status='active' for update;
  if not found or (select count(*) from public.interview_turns where interview_id=p_id) <> p_expected
    or jsonb_array_length(p_turns) <> (case when p_expected=0 then 1 else 2 end) then
    raise exception 'Stale interview' using errcode='HF409';
  end if;
  insert into public.interview_turns(interview_id,turn_order,speaker,message,created_at)
    select p_id, p_expected+idx, turn->>'speaker', turn->>'message', (turn->>'created_at')::timestamptz
    from jsonb_array_elements(p_turns) with ordinality as t(turn,idx);
  if p_review is not null then
    update public.interviews set status='completed', ended_at=now(), average_score=p_score, review=p_review
      where id=p_id and user_id=p_owner;
  end if;
end;
$$;
revoke all on function public.save_interview_turns(uuid,text,integer,text,jsonb,jsonb,numeric)
  from public, anon, authenticated;
grant execute on function public.save_interview_turns(uuid,text,integer,text,jsonb,jsonb,numeric) to service_role;
commit;
