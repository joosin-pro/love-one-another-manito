-- Roster archive: saved participant lists (name, label, encrypted code) that can be reloaded later.
create table public.rosters (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  members jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.rosters enable row level security;
alter table public.rosters force row level security;
revoke all on public.rosters from anon, authenticated, public;
