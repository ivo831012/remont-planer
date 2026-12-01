-- Следене на цените в облака: всеки час проверява проектите, които не са проверявани от ~ден,
-- и записва промените. Приложението ги показва при следващото отваряне на проекта.
-- 1) Supabase → Edge Functions → Deploy a new function → Via Editor → име: check-prices →
--    постави кода от supabase/functions/check-prices/index.ts → Deploy.
--    После в Details на функцията изключи „Verify JWT with legacy secret“ (Enforce JWT verification) → Save.
-- 2) Пусни целия този файл в Supabase → SQL Editor → New query → Run. Може да се пуска повторно.

create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists pgcrypto;

-- Промени в цените, открити от сървъра
create table if not exists public.price_alerts (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  item_id text not null,
  name text,
  url text,
  old_price numeric not null,
  new_price numeric not null,
  applied boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists price_alerts_project_idx on public.price_alerts(project_id, applied);

-- Кога сървърът е проверил всеки проект
create table if not exists public.price_watch_state (
  project_id uuid primary key references public.projects(id) on delete cascade,
  checked_at timestamptz not null default now(),
  ok int not null default 0,
  failed int not null default 0
);

-- Таен ключ, с който заданието по график вика функцията (никой потребител не може да го прочете)
create table if not exists public.price_watch_cfg (id int primary key default 1 check (id = 1), token text not null);
insert into public.price_watch_cfg (id, token) values (1, encode(gen_random_bytes(24), 'hex')) on conflict (id) do nothing;

alter table public.price_alerts enable row level security;
alter table public.price_watch_state enable row level security;
alter table public.price_watch_cfg enable row level security;
revoke all on public.price_watch_cfg from anon, authenticated;
revoke all on public.price_alerts from anon;
revoke all on public.price_watch_state from anon;

drop policy if exists pa_select on public.price_alerts;
drop policy if exists pa_update on public.price_alerts;
create policy pa_select on public.price_alerts for select to authenticated using (can_edit(project_id));
create policy pa_update on public.price_alerts for update to authenticated using (can_edit(project_id)) with check (can_edit(project_id));
revoke insert, delete, update on public.price_alerts from authenticated;
grant select on public.price_alerts to authenticated;
grant update (applied) on public.price_alerts to authenticated;

drop policy if exists pws_select on public.price_watch_state;
create policy pws_select on public.price_watch_state for select to authenticated using (can_edit(project_id));
revoke insert, delete, update on public.price_watch_state from authenticated;
grant select on public.price_watch_state to authenticated;

-- Стари известия (над 60 дни) се трият, за да не расте таблицата
create or replace function public.price_alerts_cleanup() returns void language sql security definer set search_path = public as $$
  delete from price_alerts where created_at < now() - interval '60 days';
$$;
revoke execute on function public.price_alerts_cleanup() from public, anon, authenticated;

-- График: всяка минута 17 на всеки час. Функцията сама избира проектите, които чакат проверка.
do $$ begin perform cron.unschedule('check-prices'); exception when others then null; end $$;
select cron.schedule('check-prices', '17 * * * *', $job$
  select public.price_alerts_cleanup();
  select net.http_post(
    url := 'https://nkrjnieokirmzvxslnua.supabase.co/functions/v1/check-prices',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', (select token from public.price_watch_cfg where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
$job$);

-- Проверка: select * from cron.job_run_details order by start_time desc limit 5;
--           select * from net._http_response order by created desc limit 5;
