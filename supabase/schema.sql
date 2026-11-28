-- Планер за ремонти: база данни и правила за достъп.
-- Пусни целия файл веднъж в Supabase → SQL Editor → New query → Run.
-- Може да се пуска повторно без да губиш данни.

create extension if not exists pgcrypto;

-- ===== Таблици =====
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Проект',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists projects_owner_idx on public.projects(owner);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer','commenter','editor')),
  hide_prices boolean not null default false,
  email text,
  name text,
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id),
  -- който редактира, вижда цените (иначе би ги изтрил при запис)
  constraint editor_sees_prices check (not (hide_prices and role = 'editor'))
);
create index if not exists members_user_idx on public.project_members(user_id);

create table if not exists public.share_links (
  token text primary key default replace(replace(encode(gen_random_bytes(18), 'base64'), '/', '_'), '+', '-'),
  project_id uuid not null references public.projects(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer','commenter','editor')),
  hide_prices boolean not null default false,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint link_editor_sees_prices check (not (hide_prices and role = 'editor'))
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  item_id text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists comments_project_idx on public.comments(project_id);

-- ===== Помощни функции (security definer, за да няма зацикляне в правилата) =====
create or replace function public.is_owner(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from projects where id = pid and owner = auth.uid());
$$;

create or replace function public.member_role(pid uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from project_members where project_id = pid and user_id = auth.uid();
$$;

create or replace function public.can_read_full(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_owner(pid) or exists(select 1 from project_members where project_id = pid and user_id = auth.uid() and not hide_prices);
$$;

create or replace function public.can_access(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_owner(pid) or exists(select 1 from project_members where project_id = pid and user_id = auth.uid());
$$;

create or replace function public.can_edit(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_owner(pid) or coalesce(member_role(pid) = 'editor', false);
$$;

create or replace function public.can_comment(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_owner(pid) or coalesce(member_role(pid) in ('editor','commenter'), false);
$$;

-- ===== Правила за достъп (RLS) =====
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.share_links enable row level security;
alter table public.comments enable row level security;

drop policy if exists p_select on public.projects;
drop policy if exists p_insert on public.projects;
drop policy if exists p_update on public.projects;
drop policy if exists p_delete on public.projects;
create policy p_select on public.projects for select to authenticated using (owner = auth.uid() or can_read_full(id));
create policy p_insert on public.projects for insert to authenticated with check (owner = auth.uid());
create policy p_update on public.projects for update to authenticated using (owner = auth.uid() or can_edit(id)) with check (owner = auth.uid() or can_edit(id));
create policy p_delete on public.projects for delete to authenticated using (owner = auth.uid());

-- собственикът не може да се сменя; ограничение на размера
revoke update on public.projects from authenticated;
grant update (name, data) on public.projects to authenticated;

create or replace function public.projects_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  if octet_length(new.data::text) > 5000000 then raise exception 'Проектът е твърде голям'; end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then new.owner := old.owner; new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before insert or update on public.projects for each row execute function projects_touch();

drop policy if exists m_select on public.project_members;
drop policy if exists m_update on public.project_members;
drop policy if exists m_delete on public.project_members;
create policy m_select on public.project_members for select to authenticated using (user_id = auth.uid() or is_owner(project_id));
create policy m_update on public.project_members for update to authenticated using (is_owner(project_id)) with check (is_owner(project_id));
create policy m_delete on public.project_members for delete to authenticated using (is_owner(project_id) or user_id = auth.uid());
-- няма insert правило: членове се добавят само през accept_share()
revoke update on public.project_members from authenticated;
grant update (role, hide_prices) on public.project_members to authenticated;

drop policy if exists l_all on public.share_links;
create policy l_all on public.share_links for all to authenticated using (is_owner(project_id)) with check (is_owner(project_id));

drop policy if exists c_select on public.comments;
drop policy if exists c_insert on public.comments;
drop policy if exists c_delete on public.comments;
create policy c_select on public.comments for select to authenticated
  using (exists(select 1 from public.projects p where p.id = project_id and p.owner = auth.uid()) or can_access(project_id));
create policy c_insert on public.comments for insert to authenticated
  with check (user_id = auth.uid() and (exists(select 1 from public.projects p where p.id = project_id and p.owner = auth.uid()) or can_comment(project_id)));
create policy c_delete on public.comments for delete to authenticated using (user_id = auth.uid() or is_owner(project_id));

-- ===== Функции, които приложението вика =====
create or replace function public.list_my_projects()
returns table(id uuid, name text, role text, hide_prices boolean, updated_at timestamptz, owner_email text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, 'owner'::text, false, p.updated_at, null::text
    from projects p where p.owner = auth.uid()
  union all
  select p.id, p.name, m.role, m.hide_prices, p.updated_at, (select u.email from auth.users u where u.id = p.owner)::text
    from project_members m join projects p on p.id = m.project_id where m.user_id = auth.uid()
  order by 5 desc;
$$;

create or replace function public.accept_share(tok text) returns uuid
language plpgsql security definer set search_path = public as $$
declare l share_links; uemail text; uname text;
begin
  if auth.uid() is null then raise exception 'Влез в акаунта си'; end if;
  select * into l from share_links where token = tok and not revoked;
  if not found then raise exception 'Линкът е невалиден или е спрян от собственика'; end if;
  if exists(select 1 from projects where id = l.project_id and owner = auth.uid()) then return l.project_id; end if;
  select email, coalesce(raw_user_meta_data->>'name', '') into uemail, uname from auth.users where id = auth.uid();
  insert into project_members(project_id, user_id, role, hide_prices, email, name)
    values (l.project_id, auth.uid(), l.role, l.hide_prices, uemail, uname)
    on conflict (project_id, user_id) do nothing;
  return l.project_id;
end $$;

create or replace function public.leave_project(pid uuid) returns void
language sql security definer set search_path = public as $$
  delete from project_members where project_id = pid and user_id = auth.uid();
$$;

-- Изглед без цени за хора, на които собственикът е скрил цените
create or replace function public.get_project_view(pid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb;
begin
  if not can_access(pid) then raise exception 'Нямаш достъп до този проект'; end if;
  select data into d from projects where id = pid;
  if can_read_full(pid) then return d; end if;
  d := d - 'budget' - 'kwhPrice';
  d := jsonb_set(d, '{items}', coalesce((
    select jsonb_agg((it - 'price' - 'priceHistory' - 'url') || jsonb_build_object('variants',
      coalesce((select jsonb_agg(v - 'price' - 'url') from jsonb_array_elements(coalesce(it->'variants','[]'::jsonb)) v), '[]'::jsonb)))
    from jsonb_array_elements(coalesce(d->'items','[]'::jsonb)) it), '[]'::jsonb));
  d := jsonb_set(d, '{contractors}', coalesce((
    select jsonb_agg(c - 'price' - 'payments') from jsonb_array_elements(coalesce(d->'contractors','[]'::jsonb)) c), '[]'::jsonb));
  return d || jsonb_build_object('pricesHidden', true);
end $$;

revoke execute on function public.list_my_projects() from anon;
revoke execute on function public.accept_share(text) from anon;
revoke execute on function public.leave_project(uuid) from anon;
revoke execute on function public.get_project_view(uuid) from anon;

-- ===== Синхронизация в реално време =====
do $$ begin
  begin alter publication supabase_realtime add table public.projects; exception when others then null; end;
  begin alter publication supabase_realtime add table public.comments; exception when others then null; end;
end $$;

-- ===== Снимки =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists ph_select on storage.objects;
drop policy if exists ph_insert on storage.objects;
drop policy if exists ph_delete on storage.objects;
create policy ph_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.can_access(((storage.foldername(name))[1])::uuid));
create policy ph_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.can_edit(((storage.foldername(name))[1])::uuid));
create policy ph_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.can_edit(((storage.foldername(name))[1])::uuid));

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
