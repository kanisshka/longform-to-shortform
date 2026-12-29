/*
  The first tables: who signed in, their long videos, the shorts made from them, and the minutes they have used.

  Run it once, in Supabase: SQL Editor, New query, paste the whole file, Run. It is all or nothing: if one line fails, nothing is
  changed. Later changes go in a new file beside this one; this one is not edited once it has been run.

  Who may do what:
    a signed-in person, from the browser   reads their own rows, nothing else
    someone not signed in                  nothing
    the app's server (secret key)          reads and writes everything; it checks whose rows they are

  Not kept here: the long video itself, the working files, the transcript and the face data.
*/

-- One row for each person. Made by itself at their first sign-in (see handle_new_user below).
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  name        text,
  picture_url text,
  plan        text not null default 'free', -- which plan; what each one allows is in the app (src/features/plans/planLimits.js)
  created_at  timestamptz not null default now()
);

-- One row for each long video. id is the same id as its folder on the machine that processes it.
create table public.videos (
  id               uuid primary key,
  owner_id         uuid not null references public.profiles (id) on delete cascade,
  title            text not null,             -- its own name or title; the app shortens it for the screen
  source_url       text,                      -- the pasted link; empty for an uploaded file
  duration_seconds double precision check (duration_seconds >= 0),
  cover_path       text,                      -- the one picture of the long video, in storage
  looks            jsonb,                     -- caption style, hook style and their places, as picked at "Create shorts"
  state            text not null default 'added' check (state in ('added', 'processing', 'ready', 'failed', 'expired')),
  error_message    text,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz,               -- empty: it is kept
  deleted_at       timestamptz,               -- deleted by its owner, and can still be brought back
  unique (id, owner_id)                       -- so that a short can never belong to someone else than its video
);
create index videos_owner on public.videos (owner_id, created_at desc);

-- One row for each short. rank is its number inside its video.
create table public.shorts (
  video_id       uuid not null,
  rank           integer not null check (rank >= 1),
  owner_id       uuid not null,
  title          text not null,
  reason         text,                        -- why this moment was picked
  start_seconds  double precision not null check (start_seconds >= 0),
  end_seconds    double precision not null check (end_seconds > start_seconds),
  length_seconds double precision check (length_seconds > 0), -- the real length, after long pauses are cut out
  score          integer check (score between 0 and 100),
  score_details  jsonb,
  insight        jsonb,                       -- the "Why this short" page
  hooks          jsonb,                       -- the written hook lines
  chosen_hook    integer not null default 0,
  looks          jsonb,                       -- this short's own caption style, hook style and places
  caption_words  jsonb,                       -- caption words corrected by hand
  video_path     text,                        -- the finished short, in storage
  cover_path     text,
  made_at        timestamptz,                 -- when the finished video was last made, so browsers do not show an old copy
  state          text not null default 'waiting' check (state in ('waiting', 'making', 'ready', 'failed')),
  error_message  text,
  favorited_at   timestamptz,                 -- the heart; empty when it is off
  created_at     timestamptz not null default now(),
  primary key (video_id, rank),
  foreign key (video_id, owner_id) references public.videos (id, owner_id) on delete cascade
);
create index shorts_owner on public.shorts (owner_id, favorited_at desc);

-- Minutes of video used. A row is written as 'held' before the work starts, so two videos started at once cannot both slip
-- under a limit; then it becomes 'used', or 'released' if the work failed. It stays when its video is deleted.
create table public.usage (
  id         bigint generated always as identity primary key,
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  video_id   uuid not null unique,            -- no link to videos on purpose; unique, so a video is never counted twice
  minutes    numeric(10, 2) not null check (minutes >= 0),
  state      text not null default 'held' check (state in ('held', 'used', 'released')),
  created_at timestamptz not null default now()
);
create index usage_owner on public.usage (owner_id, created_at desc);

-- A profile for every new sign-in. If this fails, nobody can sign up: keep it this small.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name, picture_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated; -- only the trigger below runs it

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Who may touch the tables at all. New Supabase projects give nothing by themselves, so each right is written here.
revoke all on public.profiles, public.videos, public.shorts, public.usage from anon, authenticated;
grant select on public.profiles, public.videos, public.shorts, public.usage to authenticated;
grant select, insert, update, delete on public.profiles, public.videos, public.shorts, public.usage to service_role;

-- And which rows: with row level security on, a signed-in person sees only their own.
alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.shorts enable row level security;
alter table public.usage enable row level security;

create policy "read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "read own videos" on public.videos for select to authenticated using ((select auth.uid()) = owner_id);
create policy "read own shorts" on public.shorts for select to authenticated using ((select auth.uid()) = owner_id);
create policy "read own usage" on public.usage for select to authenticated using ((select auth.uid()) = owner_id);
