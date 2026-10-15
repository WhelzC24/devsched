alter table public.project_activity
  add column if not exists offline_mutation_id text
  generated always as (metadata ->> 'offline_mutation_id') stored;

create unique index if not exists project_activity_offline_mutation_id_key
  on public.project_activity (offline_mutation_id);
