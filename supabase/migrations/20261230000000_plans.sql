/*
  The plans: what each one costs and allows. The app reads this table, so a price or a limit is changed here (Table Editor,
  "plans"), not in the code. The pricing page follows within a minute; a video already being made keeps what it started with.

  Run it once, in Supabase: SQL Editor, New query, paste the whole file, Run. It is all or nothing, like the first file. This one
  is not edited once it has been run either; a later change to the tables goes in a new file.

  The same numbers are kept in src/features/plans/planRules.js, for the pricing page when this table cannot be reached; a test
  checks that the two agree when either file is changed.
*/

create table public.plans (
  id                text primary key,
  name              text not null,
  price_usd         numeric(8, 2) not null default 0 check (price_usd >= 0),
  minutes_per_month integer check (minutes_per_month > 0),        -- minutes of long video each month; empty: no limit
  videos_ever       integer check (videos_ever > 0),              -- long videos in total, ever; empty: no limit
  max_video_minutes integer not null check (max_video_minutes > 0),
  shorts_per_video  integer not null check (shorts_per_video between 1 and 50), -- the most one video can give
  shorts_text       text not null default '',                     -- what the pricing page says about the number of shorts
  keep_hours        integer not null check (keep_hours > 0),      -- how long a video and its shorts are kept
  watermark         boolean not null default false,               -- our logo on the shorts
  on_sale           boolean not null default false,               -- false: the button says "Coming soon"
  listed            boolean not null default true,                -- false: not shown on the pricing page
  position          integer not null default 0                    -- the order on the pricing page
);

insert into public.plans (id, name, price_usd, minutes_per_month, videos_ever, max_video_minutes, shorts_per_video, shorts_text, keep_hours, watermark, on_sale, listed, position) values
  ('free',    'Free trial', 0,  null, 1,    20,  5,  'Up to 5 shorts',                24, true,  true,  true,  0),
  ('starter', 'Starter',    12, 80,   null, 30,  10, 'Up to 10 shorts per video',     72, false, false, true,  1),
  ('creator', 'Creator',    29, 200,  null, 60,  20, '15+ shorts possible per video', 72, false, false, true,  2),
  ('studio',  'Studio',     59, 420,  null, 120, 20, '15+ shorts possible per video', 72, false, false, true,  3),
  ('team',    'Team',       0,  null, null, 120, 20, '',                              72, false, false, false, 4);

-- The accounts that exist today are our own: no limits for them, so that testing is not blocked. New sign-ups get the trial.
update public.profiles set plan = 'team' where plan = 'free';

-- A profile can only name a plan that exists.
alter table public.profiles add constraint profiles_plan_fkey foreign key (plan) references public.plans (id);

-- The plan a video's minutes were used under, so the trial's minutes are not taken from a paid month.
alter table public.usage add column plan text not null default 'free';

-- Prices are public: anyone may read them. Only the app's server changes anything.
revoke all on public.plans from anon, authenticated;
grant select on public.plans to anon, authenticated;
grant select, insert, update, delete on public.plans to service_role;
alter table public.plans enable row level security;
create policy "anyone reads the plans" on public.plans for select to anon, authenticated using (true);
