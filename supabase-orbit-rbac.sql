-- Orbit role-based access control (RBAC)
-- Safe additive migration. Does not delete or rewrite existing workspace records.
-- Super Admin is fixed to mahesh.s@hrhnext.com. Admins are assigned by Super Admin
-- from existing ctr_team_directory members; account creation/invitations remain in Supabase Auth.

create table if not exists public.ctr_user_roles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'agent' check (role in ('admin','agent')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ctr_user_roles enable row level security;
revoke all on public.ctr_user_roles from anon, authenticated;

create or replace function public.ctr_get_my_role()
returns text
language sql stable security definer
set search_path=public,auth
as $$
 select case
  when not public.ctr_session_is_active() or not public.ctr_is_team_member() then 'agent'
  when lower(coalesce(auth.jwt()->>'email',''))='mahesh.s@hrhnext.com' then 'super_admin'
  when exists(select 1 from public.ctr_user_roles r where r.user_id=auth.uid() and r.role='admin') then 'admin'
  else 'agent'
 end;
$$;
revoke all on function public.ctr_get_my_role() from public,anon;
grant execute on function public.ctr_get_my_role() to authenticated;

create or replace function public.ctr_is_admin()
returns boolean language sql stable security definer set search_path=public,auth
as $$ select public.ctr_get_my_role() in ('super_admin','admin'); $$;
revoke all on function public.ctr_is_admin() from public,anon;
grant execute on function public.ctr_is_admin() to authenticated;

create or replace function public.ctr_is_super_admin()
returns boolean language sql stable security definer set search_path=public,auth
as $$ select public.ctr_get_my_role()='super_admin'; $$;
revoke all on function public.ctr_is_super_admin() from public,anon;
grant execute on function public.ctr_is_super_admin() to authenticated;

create or replace function public.ctr_list_member_roles()
returns table(user_id uuid,email text,display_name text,role text)
language plpgsql stable security definer set search_path=public,auth
as $$
begin
 if not public.ctr_session_is_active() or not public.ctr_is_team_member() or not public.ctr_is_super_admin() then raise exception 'Only an active Super Admin can manage workspace roles'; end if;
 return query
 select d.user_id,d.email,d.display_name,
  case when lower(coalesce(d.email,''))='mahesh.s@hrhnext.com' then 'super_admin'
       when r.role='admin' then 'admin' else 'agent' end
 from public.ctr_team_directory d
 left join public.ctr_user_roles r on r.user_id=d.user_id
 order by lower(coalesce(d.display_name,d.email));
end;
$$;
revoke all on function public.ctr_list_member_roles() from public,anon;
grant execute on function public.ctr_list_member_roles() to authenticated;

create or replace function public.ctr_set_member_role(p_user_id uuid,p_role text)
returns text
language plpgsql security definer set search_path=public,auth
as $$
begin
 if not public.ctr_session_is_active() or not public.ctr_is_team_member() or not public.ctr_is_super_admin() then raise exception 'Only an active Super Admin can assign roles'; end if;
 if p_role is null or p_role not in ('admin','agent') then raise exception 'Allowed roles are Admin and Agent'; end if;
 if p_user_id is null or p_user_id=auth.uid() then raise exception 'You cannot change your own Super Admin role'; end if;
 if not exists(select 1 from public.ctr_team_directory d where d.user_id=p_user_id) then
  raise exception 'Select an existing workspace member';
 end if;
 if exists(select 1 from auth.users u where u.id=p_user_id and lower(coalesce(u.email,''))='mahesh.s@hrhnext.com') then
  raise exception 'The Super Admin role cannot be changed';
 end if;
 insert into public.ctr_user_roles(user_id,role,updated_at)
 values(p_user_id,p_role,now())
 on conflict(user_id) do update set role=excluded.role,updated_at=now();
 return p_role;
end;
$$;
revoke all on function public.ctr_set_member_role(uuid,text) from public,anon;
grant execute on function public.ctr_set_member_role(uuid,text) to authenticated;

-- Admin permissions: dashboard and moderation access; Agent remains excluded.
drop policy if exists "Users and admin update group notes" on public.ctr_group_notes;
create policy "Users and admin update group notes" on public.ctr_group_notes for update to authenticated
 using((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar())
 with check((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar());
drop policy if exists "Owners and admin delete group notes" on public.ctr_group_notes;
create policy "Owners and admin delete group notes" on public.ctr_group_notes for delete to authenticated
 using((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar());

drop policy if exists "Owners and CTR admin can read personal notes" on public.ctr_personal_notes;
create policy "Owners and CTR admin can read personal notes" on public.ctr_personal_notes for select to authenticated
 using((auth.uid()=user_id or public.ctr_is_admin()) and public.ctr_has_avatar());
drop policy if exists "Users update own personal notes" on public.ctr_personal_notes;
create policy "Users update own personal notes" on public.ctr_personal_notes for update to authenticated
 using((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar())
 with check((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar());
drop policy if exists "Users delete own personal notes" on public.ctr_personal_notes;
create policy "Users delete own personal notes" on public.ctr_personal_notes for delete to authenticated
 using((auth.uid()=user_id or public.ctr_is_super_admin()) and public.ctr_has_avatar());

drop policy if exists "Participants and admin can read direct messages" on public.ctr_direct_messages;
create policy "Participants and admin can read direct messages" on public.ctr_direct_messages for select to authenticated
 using((auth.uid()=sender_id or auth.uid()=recipient_id or public.ctr_is_admin()) and public.ctr_has_avatar());
drop policy if exists "Users delete own direct messages" on public.ctr_direct_messages;
create policy "Users delete own direct messages" on public.ctr_direct_messages for delete to authenticated
 using((auth.uid()=sender_id or public.ctr_is_super_admin()) and public.ctr_has_avatar());

drop policy if exists "Admin can read moderation log" on public.ctr_moderation_log;
create policy "Admin can read moderation log" on public.ctr_moderation_log for select to authenticated
 using(public.ctr_is_admin() and public.ctr_has_avatar());

-- Keep the Super Admin identity protected even if a role row is accidentally added.
