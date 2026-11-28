-- Собственикът вижда и редактира проекта си директно (нужно при създаване на нов проект).
drop policy if exists p_select on public.projects;
drop policy if exists p_update on public.projects;
create policy p_select on public.projects for select to authenticated using (owner = auth.uid() or can_read_full(id));
create policy p_update on public.projects for update to authenticated using (owner = auth.uid() or can_edit(id)) with check (owner = auth.uid() or can_edit(id));
