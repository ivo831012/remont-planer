-- Коментари: собственикът и хората с право да коментират могат да пишат.
-- Пусни го в Supabase → SQL Editor → New query → Run. Безопасно е да се пусне повече от веднъж.
drop policy if exists c_select on public.comments;
drop policy if exists c_insert on public.comments;
create policy c_select on public.comments for select to authenticated
  using (exists(select 1 from public.projects p where p.id = project_id and p.owner = auth.uid()) or public.can_access(project_id));
create policy c_insert on public.comments for insert to authenticated
  with check (user_id = auth.uid() and (exists(select 1 from public.projects p where p.id = project_id and p.owner = auth.uid()) or public.can_comment(project_id)));
alter table public.comments alter column user_id set default auth.uid();
grant select, insert, delete on public.comments to authenticated;
-- проверка: трябва да върне 3 реда с authenticated
select grantee, privilege_type from information_schema.role_table_grants where table_name = 'comments' and grantee in ('authenticated', 'anon');
