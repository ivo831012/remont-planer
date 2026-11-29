-- Линк само за разглеждане, без акаунт. Пусни в Supabase → SQL Editor → New query → Run (може и повторно).
-- Който има линка, вижда само ТОЗИ проект и не може да променя нищо: няма достъп до таблиците,
-- а само до една функция, която връща копие на проекта по дългия случаен код в линка.
-- Никога не връща: снимки, касови бележки, телефони и плащания на майстори.
-- Собственикът може да спре линка по всяко време.

create extension if not exists pgcrypto;

create table if not exists public.view_links (
  token text primary key default encode(gen_random_bytes(24), 'hex'),
  project_id uuid not null references public.projects(id) on delete cascade,
  hide_prices boolean not null default false,
  revoked boolean not null default false,
  views int not null default 0,
  last_view_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists view_links_project_idx on public.view_links(project_id);

alter table public.view_links enable row level security;
drop policy if exists vl_all on public.view_links;
create policy vl_all on public.view_links for all to authenticated using (is_owner(project_id)) with check (is_owner(project_id));

create or replace function public.get_public_view(tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l view_links; d jsonb; nm text;
begin
  if tok is null or length(tok) < 32 then raise exception 'Линкът не е валиден.'; end if;
  select * into l from view_links where token = tok and not revoked;
  if not found then raise exception 'Линкът не е валиден или е спрян.'; end if;
  select data, name into d, nm from projects where id = l.project_id;
  if d is null then raise exception 'Проектът вече не съществува.'; end if;
  update view_links set views = views + 1, last_view_at = now() where token = tok;

  -- винаги се махат лични неща
  d := d - 'receipts';
  d := jsonb_set(d, '{rooms}', coalesce((
    select jsonb_agg(r - 'photos') from jsonb_array_elements(coalesce(d->'rooms','[]'::jsonb)) r), '[]'::jsonb));
  d := jsonb_set(d, '{contractors}', coalesce((
    select jsonb_agg(c - 'phone' - 'payments' - 'note') from jsonb_array_elements(coalesce(d->'contractors','[]'::jsonb)) c), '[]'::jsonb));

  if l.hide_prices then
    d := d - 'budget' - 'kwhPrice';
    d := jsonb_set(d, '{items}', coalesce((
      select jsonb_agg((it - 'price' - 'priceHistory' - 'url') || jsonb_build_object('variants',
        coalesce((select jsonb_agg(v - 'price' - 'url') from jsonb_array_elements(coalesce(it->'variants','[]'::jsonb)) v), '[]'::jsonb)))
      from jsonb_array_elements(coalesce(d->'items','[]'::jsonb)) it), '[]'::jsonb));
    d := jsonb_set(d, '{contractors}', coalesce((
      select jsonb_agg(c - 'price') from jsonb_array_elements(coalesce(d->'contractors','[]'::jsonb)) c), '[]'::jsonb));
    d := d || jsonb_build_object('pricesHidden', true);
  end if;
  return jsonb_build_object('name', nm, 'hide', l.hide_prices, 'doc', d);
end $$;

revoke all on function public.get_public_view(text) from public;
grant execute on function public.get_public_view(text) to anon, authenticated;
grant select, insert, update, delete on public.view_links to authenticated;
