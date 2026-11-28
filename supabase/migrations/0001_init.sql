-- FitDay schema. Every table is private to its owner through row-level security.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  settings jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text,
  title text not null check (char_length(title) between 1 and 120),
  message text not null default '' check (char_length(message) <= 300),
  category text not null check (category in ('wake','meal','water','gym','cardio','walk','sleep','custom')),
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  days smallint[] not null default '{1,2,3,4,5,6,7}' check (days <@ array[1,2,3,4,5,6,7]::smallint[]),
  enabled boolean not null default true,
  interval_min integer check (interval_min is null or interval_min between 30 and 480),
  end_time text check (end_time is null or end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  unique (user_id, key),
  unique (id, user_id)
);

create table public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reminder_id uuid not null,
  date date not null,
  slot text not null,
  status text not null check (status in ('done','snoozed','skipped')),
  snoozed_until timestamptz,
  unique (user_id, reminder_id, date, slot),
  foreign key (reminder_id, user_id) references public.reminders(id, user_id) on delete cascade
);

create table public.workout_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  name text not null,
  kind text not null check (kind in ('strength','recovery','rest')),
  exercises jsonb not null default '[]',
  cardio_min integer not null default 0 check (cardio_min between 0 and 180),
  cardio_note text not null default '',
  unique (user_id, weekday)
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  weekday smallint not null check (weekday between 1 and 7),
  name text not null,
  started_at timestamptz,
  finished_at timestamptz,
  duration_sec integer not null default 0 check (duration_sec >= 0),
  entries jsonb not null default '[]',
  cardio_done boolean not null default false,
  cardio_min integer not null default 0,
  completed boolean not null default false,
  notes text not null default '',
  unique (user_id, date)
);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot text not null,
  name text not null,
  items jsonb not null default '[]',
  alternatives jsonb not null default '[]',
  sort integer not null default 0,
  unique (user_id, slot),
  unique (id, user_id)
);

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  meal_id uuid not null,
  date date not null,
  completed boolean not null default false,
  items jsonb not null default '[]',
  notes text not null default '',
  protein_g numeric(6,1) not null default 0,
  kcal integer not null default 0,
  unique (user_id, date, meal_id),
  foreign key (meal_id, user_id) references public.meals(id, user_id) on delete cascade
);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  amount_ml integer not null check (amount_ml between 1 and 2000),
  logged_at timestamptz not null default now()
);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  steps integer check (steps is null or steps between 0 and 100000),
  sleep_hours numeric(4,1) check (sleep_hours is null or sleep_hours between 0 and 24),
  workout_done boolean not null default false,
  cardio_done boolean not null default false,
  protein_focus boolean not null default false,
  unique (user_id, date)
);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  weight_kg numeric(5,1) check (weight_kg is null or weight_kg between 20 and 400),
  waist_cm numeric(5,1) check (waist_cm is null or waist_cm between 30 and 300),
  chest_cm numeric(5,1),
  hips_cm numeric(5,1),
  arm_cm numeric(5,1),
  thigh_cm numeric(5,1),
  notes text not null default '',
  unique (user_id, date)
);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  pose text not null check (pose in ('front','side','back')),
  path text not null,
  notes text not null default '',
  check (path like user_id::text || '/%')
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

-- Written only by the server (service role). RLS is on with no policy, so clients get nothing.
create table public.notification_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  fire_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, fire_key)
);

create index reminder_logs_user_date on public.reminder_logs (user_id, date);
create index water_logs_user_date on public.water_logs (user_id, date);
create index progress_photos_user_date on public.progress_photos (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['profiles','reminders','reminder_logs','workout_days','workout_sessions',
    'meals','meal_logs','water_logs','daily_logs','measurements','progress_photos','push_subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy owner_all on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

alter table public.notification_deliveries enable row level security;
revoke all on public.notification_deliveries from anon, authenticated;
grant all on public.notification_deliveries to service_role;

-- Private bucket for progress photos. Objects live under "<user id>/...".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false;

create policy "fitday own photos read" on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fitday own photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fitday own photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
