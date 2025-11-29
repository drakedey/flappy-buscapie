-- Create the table
create table public.leaderboard (
  id uuid default gen_random_uuid() primary key,
  username text not null unique, -- Enforces unique usernames
  score int not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS (Good practice, even if you only use Node backend)
alter table public.leaderboard enable row level security;

-- Index for fast ranking and sorting
create index leaderboard_score_idx on public.leaderboard (score desc);