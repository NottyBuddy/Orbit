-- Orbit Follow-ups 2.0: additive migration. Safe to run on an existing database.
-- Adds metadata and an append-only activity trail; does not delete or recreate follow-up rows.

alter table public.ctr_followups
  add column if not exists priority text not null default 'medium'
    check (priority in ('high','medium','low'));
alter table public.ctr_followups add column if not exists updated_at timestamptz;
alter table public.ctr_followups add column if not exists reschedule_reason text not null default '';
alter table public.ctr_followups add column if not exists completion_remarks text not null default '';

create table if not exists public.ctr_followup_activity (
  id uuid primary key default gen_random_uuid(),
  followup_id uuid not null references public.ctr_followups(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null check (action in ('created','updated','rescheduled','completed')),
  old_values jsonb,
  new_values jsonb,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ctr_followup_activity_followup_created_idx
  on public.ctr_followup_activity(followup_id, created_at desc);

alter table public.ctr_followup_activity enable row level security;
drop policy if exists "Team can read followup activity" on public.ctr_followup_activity;
create policy "Team can read followup activity"
  on public.ctr_followup_activity for select to authenticated using (true);
revoke all on public.ctr_followup_activity from anon, authenticated;
grant select on public.ctr_followup_activity to authenticated;

create or replace function public.ctr_audit_followup_change()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_action text;
  v_old jsonb;
  v_new jsonb;
  v_reason text := '';
begin
  if tg_op = 'INSERT' then
    v_action := 'created';
    v_new := to_jsonb(new) - 'updated_at';
  else
    v_old := to_jsonb(old) - 'updated_at';
    v_new := to_jsonb(new) - 'updated_at';
    if old.status <> 'completed' and new.status = 'completed' then
      v_action := 'completed';
      v_reason := coalesce(new.completion_remarks, '');
    elsif old.callback_at is distinct from new.callback_at then
      v_action := 'rescheduled';
      v_reason := coalesce(new.reschedule_reason, '');
    else
      v_action := 'updated';
    end if;
  end if;

  insert into public.ctr_followup_activity
    (followup_id, actor_id, actor_email, action, old_values, new_values, reason)
  values
    (new.id, auth.uid(), auth.jwt()->>'email', v_action, v_old, v_new, v_reason);
  return new;
end;
$$;

drop trigger if exists ctr_followup_activity_audit on public.ctr_followups;
create trigger ctr_followup_activity_audit
  after insert or update on public.ctr_followups
  for each row execute function public.ctr_audit_followup_change();

-- Backfill one creation event per existing follow-up, without changing any existing row.
insert into public.ctr_followup_activity
  (followup_id, actor_id, actor_email, action, new_values, created_at)
select f.id, f.user_id, u.email, 'created', to_jsonb(f), f.created_at
from public.ctr_followups f
left join auth.users u on u.id = f.user_id
where not exists (
  select 1 from public.ctr_followup_activity a
  where a.followup_id = f.id and a.action = 'created'
);
