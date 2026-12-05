-- Orbit chat enhancements: pinned conversations, starred messages and reactions.
-- Additive only: preserves all existing chat messages and conversation records.
create table if not exists public.ctr_dm_chat_pins (
 user_id uuid not null references auth.users(id) on delete cascade,
 peer_id uuid not null references auth.users(id) on delete cascade,
 pinned_at timestamptz not null default now(),
 primary key(user_id,peer_id),
 check(user_id <> peer_id)
);
create table if not exists public.ctr_dm_message_stars (
 user_id uuid not null references auth.users(id) on delete cascade,
 message_id uuid not null references public.ctr_direct_messages(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,message_id)
);
create table if not exists public.ctr_dm_message_reactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 message_id uuid not null references public.ctr_direct_messages(id) on delete cascade,
 emoji text not null check(emoji in ('👍','❤️','😂')),
 created_at timestamptz not null default now(),
 unique(user_id,message_id,emoji)
);
alter table public.ctr_dm_chat_pins enable row level security;
alter table public.ctr_dm_message_stars enable row level security;
alter table public.ctr_dm_message_reactions enable row level security;
drop policy if exists "Users manage own DM pins" on public.ctr_dm_chat_pins;
create policy "Users manage own DM pins" on public.ctr_dm_chat_pins for all to authenticated
 using(auth.uid()=user_id and public.ctr_has_avatar())
 with check(auth.uid()=user_id and public.ctr_has_avatar());
drop policy if exists "Users manage own DM stars" on public.ctr_dm_message_stars;
create policy "Users manage own DM stars" on public.ctr_dm_message_stars for all to authenticated
 using(auth.uid()=user_id and public.ctr_has_avatar())
 with check(auth.uid()=user_id and public.ctr_has_avatar());
drop policy if exists "Team reads DM reactions" on public.ctr_dm_message_reactions;
create policy "Team reads DM reactions" on public.ctr_dm_message_reactions for select to authenticated
 using(public.ctr_has_avatar());
drop policy if exists "Users manage own DM reactions" on public.ctr_dm_message_reactions;
create policy "Users manage own DM reactions" on public.ctr_dm_message_reactions for all to authenticated
 using(auth.uid()=user_id and public.ctr_has_avatar())
 with check(auth.uid()=user_id and public.ctr_has_avatar());
grant select,insert,update,delete on public.ctr_dm_chat_pins,public.ctr_dm_message_stars,public.ctr_dm_message_reactions to authenticated;
