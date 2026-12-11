-- Orbit DM receipts and reply threads (additive; preserves all existing messages).
alter table public.ctr_direct_messages
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz,
  add column if not exists reply_to_id uuid references public.ctr_direct_messages(id) on delete set null;

create index if not exists ctr_dm_reply_to_idx
  on public.ctr_direct_messages(reply_to_id);
create index if not exists ctr_dm_recipient_unread_idx
  on public.ctr_direct_messages(recipient_id, read_at, created_at);

create or replace function public.ctr_mark_dm_delivered(p_message_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.ctr_direct_messages
     set delivered_at = coalesce(delivered_at, now())
   where id = any(coalesce(p_message_ids, array[]::uuid[]))
     and recipient_id = auth.uid();
end;
$$;

create or replace function public.ctr_mark_dm_read(p_message_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.ctr_direct_messages
     set delivered_at = coalesce(delivered_at, now()),
         read_at = coalesce(read_at, now())
   where id = any(coalesce(p_message_ids, array[]::uuid[]))
     and recipient_id = auth.uid();
end;
$$;

revoke all on function public.ctr_mark_dm_delivered(uuid[]) from public;
revoke all on function public.ctr_mark_dm_read(uuid[]) from public;
grant execute on function public.ctr_mark_dm_delivered(uuid[]) to authenticated;
grant execute on function public.ctr_mark_dm_read(uuid[]) to authenticated;
