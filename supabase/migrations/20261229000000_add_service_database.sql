create table if not exists public.service_requests (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.technicians (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_requests enable row level security;
alter table public.technicians enable row level security;

drop policy if exists "service_requests_public_insert" on public.service_requests;
create policy "service_requests_public_insert"
  on public.service_requests
  for insert
  to anon
  with check (true);

drop policy if exists "service_requests_authenticated_select" on public.service_requests;
create policy "service_requests_authenticated_select"
  on public.service_requests
  for select
  to authenticated
  using (true);

drop policy if exists "service_requests_authenticated_insert" on public.service_requests;
create policy "service_requests_authenticated_insert"
  on public.service_requests
  for insert
  to authenticated
  with check (true);

drop policy if exists "service_requests_authenticated_update" on public.service_requests;
create policy "service_requests_authenticated_update"
  on public.service_requests
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "service_requests_authenticated_delete" on public.service_requests;
create policy "service_requests_authenticated_delete"
  on public.service_requests
  for delete
  to authenticated
  using (true);

drop policy if exists "technicians_authenticated_all" on public.technicians;
create policy "technicians_authenticated_all"
  on public.technicians
  for all
  to authenticated
  using (true)
  with check (true);
