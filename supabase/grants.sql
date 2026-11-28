-- Права за влезлите потребители (новите Supabase проекти не ги дават сами).
-- Кой какво вижда пак се решава от правилата (RLS) в schema.sql.
grant usage on schema public to authenticated;
grant select, insert, delete on public.projects to authenticated;
grant update (name, data) on public.projects to authenticated;
grant select, delete on public.project_members to authenticated;
grant update (role, hide_prices) on public.project_members to authenticated;
grant select, insert, update, delete on public.share_links to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant execute on function public.list_my_projects() to authenticated;
grant execute on function public.accept_share(text) to authenticated;
grant execute on function public.leave_project(uuid) to authenticated;
grant execute on function public.get_project_view(uuid) to authenticated;
grant execute on function public.is_owner(uuid), public.member_role(uuid), public.can_read_full(uuid),
  public.can_access(uuid), public.can_edit(uuid), public.can_comment(uuid) to authenticated;
