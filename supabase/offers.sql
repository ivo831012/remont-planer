-- Оферти от майстори по линк. Пусни в Supabase → SQL Editor → New query → Run (може и повторно).
-- Майсторът НЕ влиза в акаунт и НЕ вижда проекта: вижда само текста на заявката и праща оферта
-- през две функции. Таблиците са затворени за външни; офертите виждат само собственикът и редакторите.

create extension if not exists pgcrypto;

create table if not exists public.offer_requests (
  token text primary key default encode(gen_random_bytes(16), 'hex'),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 6000),
  revoked boolean not null default false,
  expires_at timestamptz not null default now() + interval '60 days',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists offer_requests_project_idx on public.offer_requests(project_id);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  token text not null references public.offer_requests(token) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  phone text not null default '' check (length(phone) <= 40),
  trade text not null default '' check (length(trade) <= 80),
  price numeric not null check (price >= 0 and price <= 10000000),
  days int check (days is null or (days >= 0 and days <= 3650)),
  start_date date,
  note text not null default '' check (length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists offers_token_idx on public.offers(token);

alter table public.offer_requests enable row level security;
alter table public.offers enable row level security;

drop policy if exists or_all on public.offer_requests;
create policy or_all on public.offer_requests for all to authenticated using (can_edit(project_id)) with check (can_edit(project_id));
drop policy if exists of_select on public.offers;
drop policy if exists of_delete on public.offers;
create policy of_select on public.offers for select to authenticated using (can_edit(project_id));
create policy of_delete on public.offers for delete to authenticated using (can_edit(project_id));
-- няма insert правило: офертите влизат само през submit_offer

-- Майсторът чете само заглавието и описанието на една заявка (по дългия случаен код в линка).
create or replace function public.get_offer_request(tok text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', r.title, 'body', r.body, 'expires_at', r.expires_at)
  from offer_requests r where r.token = tok and not r.revoked and r.expires_at > now();
$$;

-- Майсторът праща оферта. Проверки: валиден линк, дължини, най-много 30 оферти на заявка и 3 от един телефон.
create or replace function public.submit_offer(tok text, p_name text, p_phone text, p_trade text, p_price numeric, p_days int, p_start date, p_note text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r offer_requests; n int;
begin
  select * into r from offer_requests where token = tok and not revoked and expires_at > now();
  if not found then raise exception 'Линкът не е валиден или е изтекъл.'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Напиши име.'; end if;
  if p_price is null or p_price < 0 or p_price > 10000000 then raise exception 'Невалидна цена.'; end if;
  select count(*) into n from offers where token = tok;
  if n >= 30 then raise exception 'Към тази заявка вече има много оферти.'; end if;
  select count(*) into n from offers where token = tok and phone <> '' and phone = trim(coalesce(p_phone, ''));
  if n >= 3 then raise exception 'От този телефон вече има няколко оферти.'; end if;
  insert into offers (token, project_id, name, phone, trade, price, days, start_date, note)
  values (tok, r.project_id, left(trim(p_name), 80), left(trim(coalesce(p_phone, '')), 40), left(trim(coalesce(p_trade, '')), 80), p_price,
          case when p_days between 0 and 3650 then p_days end, p_start, left(coalesce(p_note, ''), 2000));
  return true;
end $$;

revoke all on function public.get_offer_request(text) from public;
revoke all on function public.submit_offer(text, text, text, text, numeric, int, date, text) from public;
grant execute on function public.get_offer_request(text) to anon, authenticated;
grant execute on function public.submit_offer(text, text, text, text, numeric, int, date, text) to anon, authenticated;
grant select, insert, update, delete on public.offer_requests to authenticated;
grant select, delete on public.offers to authenticated;
