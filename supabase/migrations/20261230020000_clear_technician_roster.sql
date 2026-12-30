do $$
declare
  v_now timestamptz := now();
begin
  update public.service_requests as service_request
  set data = case
      when service_request.data->>'status' in ('scheduled', 'in_progress') then
        service_request.data || jsonb_build_object(
          'technicianId', null,
          'status', 'pending',
          'scheduledFor', null,
          'updatedAt', v_now,
          'history', coalesce(service_request.data->'history', '[]'::jsonb) || jsonb_build_array(
            jsonb_build_object(
              'status', 'pending',
              'at', v_now,
              'by', 'Admin',
              'note', 'Technician roster cleared; request returned to the unassigned queue.'
            )
          )
        )
      else
        service_request.data || jsonb_build_object(
          'technicianId', null,
          'updatedAt', v_now
        )
    end,
    updated_at = v_now
  where service_request.data->>'technicianId' is not null;

  delete from public.technicians;
end;
$$;

create unique index if not exists technicians_email_lower_idx
  on public.technicians (lower(data->>'email'))
  where data->>'email' is not null;
