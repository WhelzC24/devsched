-- Create profiles table (idempotent)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text default 'student' check (role in ('student', 'instructor', 'admin')),
  avatar_url text,
  bio text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Add missing columns if they don't exist
alter table profiles add column if not exists email text;
alter table profiles add column if not exists preferences jsonb default '{}';

-- Create or replace the function to update updated_at
create or replace function set_profiles_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Drop and recreate trigger to ensure it's fresh
drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at before update on profiles for each row execute function set_profiles_updated_at();

-- Enable RLS
alter table profiles enable row level security;

-- Drop existing policies to avoid conflicts
drop policy if exists "profiles are viewable by everyone" on profiles;
drop policy if exists "users can update their own profile" on profiles;
drop policy if exists "users can insert their own profile" on profiles;

-- RLS Policies
create policy "profiles are viewable by everyone"
on profiles for select
using (true);

create policy "users can update their own profile"
on profiles for update
using (auth.uid() = id);

create policy "users can insert their own profile"
on profiles for insert
with check (auth.uid() = id);

-- Grant access
grant all privileges on profiles to authenticated;
grant select on profiles to anon;
