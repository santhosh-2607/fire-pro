drop policy if exists "service_requests_public_insert" on public.service_requests;
drop policy if exists "service_requests_authenticated_select" on public.service_requests;
drop policy if exists "service_requests_authenticated_insert" on public.service_requests;
drop policy if exists "service_requests_authenticated_update" on public.service_requests;
drop policy if exists "service_requests_authenticated_delete" on public.service_requests;
drop policy if exists "technicians_authenticated_all" on public.technicians;

create policy "service_requests_admin_all"
  on public.service_requests
  for all
  to authenticated
  using (lower(auth.jwt()->>'email') = 'maramsanthosh111@gmail.com')
  with check (lower(auth.jwt()->>'email') = 'maramsanthosh111@gmail.com');

create policy "service_requests_customer_insert"
  on public.service_requests
  for insert
  to authenticated
  with check (
    data->>'customerId' = auth.uid()::text
    and lower(data->>'email') = lower(auth.jwt()->>'email')
    and data->>'status' = 'pending'
    and data->>'technicianId' is null
  );

create policy "service_requests_customer_select"
  on public.service_requests
  for select
  to authenticated
  using (data->>'customerId' = auth.uid()::text);

create policy "service_requests_technician_select"
  on public.service_requests
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.technicians technician
      where technician.id = service_requests.data->>'technicianId'
        and lower(technician.data->>'email') = lower(auth.jwt()->>'email')
    )
  );

create policy "technicians_admin_all"
  on public.technicians
  for all
  to authenticated
  using (lower(auth.jwt()->>'email') = 'maramsanthosh111@gmail.com')
  with check (lower(auth.jwt()->>'email') = 'maramsanthosh111@gmail.com');

create policy "technicians_self_select"
  on public.technicians
  for select
  to authenticated
  using (lower(data->>'email') = lower(auth.jwt()->>'email'));

create or replace function public.update_assigned_request_status(
  request_id text,
  next_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_technician public.technicians%rowtype;
  v_request public.service_requests%rowtype;
  updated_data jsonb;
  v_now timestamptz := now();
begin
  select *
  into v_technician
  from public.technicians
  where lower(data->>'email') = lower(auth.jwt()->>'email')
  limit 1;

  if v_technician.id is null then
    raise exception 'Technician profile not found.';
  end if;

  select *
  into v_request
  from public.service_requests
  where id = request_id
    and data->>'technicianId' = v_technician.id
  for update;

  if v_request.id is null then
    raise exception 'Assigned service request not found.';
  end if;

  if not coalesce(
    (v_request.data->>'status' = 'scheduled' and next_status = 'in_progress')
    or (v_request.data->>'status' = 'in_progress' and next_status = 'completed'),
    false
  ) then
    raise exception 'This status transition is not allowed.';
  end if;

  updated_data := v_request.data || jsonb_build_object(
    'status', next_status,
    'updatedAt', v_now,
    'history', coalesce(v_request.data->'history', '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'status', next_status,
        'at', v_now,
        'by', v_technician.data->>'name',
        'note', 'Updated by assigned technician.'
      )
    )
  );

  if next_status = 'completed' then
    updated_data := updated_data || jsonb_build_object(
      'completedAt', v_now,
      'finalAmount', case
        when v_request.data->>'finalAmount' is null then v_request.data->'quotedAmount'
        else v_request.data->'finalAmount'
      end
    );
  end if;

  update public.service_requests
  set data = updated_data, updated_at = v_now
  where id = v_request.id;

  return updated_data;
end;
$$;

revoke all on function public.update_assigned_request_status(text, text) from public;
grant execute on function public.update_assigned_request_status(text, text) to authenticated;
