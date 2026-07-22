create index if not exists project_leader_transfer_requested_by_idx
  on public.project_leader_transfer_requests (requested_by);

create index if not exists project_leader_transfer_requested_to_idx
  on public.project_leader_transfer_requests (requested_to);
