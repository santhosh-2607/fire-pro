drop policy if exists "service_requests_public_insert" on public.service_requests;
drop policy if exists "service_requests_authenticated_guest_insert" on public.service_requests;
drop policy if exists "service_requests_guest_insert" on public.service_requests;

create policy "service_requests_guest_insert"
  on public.service_requests
  for insert
  to anon, authenticated
  with check (
    data->>'customerId' is null
    and data->>'status' = 'pending'
    and data->>'technicianId' is null
  );

grant insert on public.service_requests to anon;
grant select, insert, update, delete on public.service_requests to authenticated;
grant select, insert, update, delete on public.technicians to authenticated;
