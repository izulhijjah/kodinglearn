create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Learner' check (char_length(display_name) between 1 and 40),
  avatar_url text,
  class_name text not null default '7A'
    constraint profiles_class_name_format_check check (class_name ~ '^[789][A-K]$'),
  description text not null default ''
    constraint profiles_description_length_check check (char_length(description) <= 5000),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists class_name text not null default '7A',
  add column if not exists description text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_class_name_format_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_class_name_format_check check (class_name ~ '^[789][A-K]$');
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_description_length_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_description_length_check check (char_length(description) <= 5000);
  end if;
end;
$$;

create table if not exists public.unit_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  unit_id text not null,
  module_id text not null,
  activity_type text not null check (activity_type in ('lesson', 'practice', 'quiz', 'exam')),
  question_index integer not null default 0 check (question_index >= 0),
  correct_answers integer not null default 0 check (correct_answers >= 0),
  total_questions integer not null check (total_questions > 0),
  answers jsonb not null default '[]'::jsonb,
  state jsonb not null default '{}'::jsonb,
  completed boolean not null default false,
  score integer check (score between 0 and 100),
  updated_at timestamptz not null default now(),
  check (correct_answers <= total_questions),
  check (question_index < total_questions),
  primary key (user_id, unit_id)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  unit_id text not null,
  module_id text not null,
  correct_answers integer not null check (correct_answers between 0 and 30),
  total_questions integer not null default 30 check (total_questions = 30),
  easy_correct integer not null check (easy_correct between 0 and 10),
  medium_correct integer not null check (medium_correct between 0 and 10),
  hard_correct integer not null check (hard_correct between 0 and 10),
  score integer not null check (score between 0 and 100),
  completed_at timestamptz not null default now(),
  check (easy_correct + medium_correct + hard_correct = correct_answers),
  check (score = round(correct_answers * 100.0 / total_questions))
);

create index if not exists unit_progress_user_updated_idx
  on public.unit_progress (user_id, updated_at desc);
create index if not exists unit_progress_completed_idx
  on public.unit_progress (completed, activity_type);
create index if not exists exam_attempts_user_completed_idx
  on public.exam_attempts (user_id, completed_at desc);

alter table public.profiles enable row level security;
alter table public.unit_progress enable row level security;
alter table public.exam_attempts enable row level security;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.unit_progress to authenticated;
grant select on public.exam_attempts to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own progress" on public.unit_progress;
create policy "Users can read their own progress"
  on public.unit_progress for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own progress" on public.unit_progress;
create policy "Users can create their own progress"
  on public.unit_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own progress" on public.unit_progress;
create policy "Users can update their own progress"
  on public.unit_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own exam attempts" on public.exam_attempts;
create policy "Users can read their own exam attempts"
  on public.exam_attempts for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, 'Learner'), '@', 1),
      'Learner'
    ), 40),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

insert into public.profiles (user_id, display_name, avatar_url)
select
  u.id,
  left(coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(u.email, 'Learner'), '@', 1),
    'Learner'
  ), 40),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
where u.email_confirmed_at is not null
  and u.raw_app_meta_data ->> 'provider' in ('email', 'google')
on conflict (user_id) do nothing;

drop function if exists public.get_leaderboard();
create function public.get_leaderboard()
returns table (
  rank_position bigint,
  display_name text,
  provider text,
  avatar_url text,
  class_name text,
  level text,
  description text,
  total_correct bigint,
  exams_completed bigint,
  activities_completed bigint,
  is_current_user boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with unit_scores as (
    select
      up.user_id,
      coalesce(sum(up.correct_answers) filter (
        where up.completed and up.activity_type <> 'exam'
      ), 0)::bigint as unit_correct,
      count(*) filter (
        where up.completed and up.activity_type <> 'exam'
      )::bigint as completed_activities
    from public.unit_progress up
    group by up.user_id
  ),
  exam_scores as (
    select
      ea.user_id,
      coalesce(sum(ea.correct_answers), 0)::bigint as exam_correct,
      count(*)::bigint as exam_count
    from public.exam_attempts ea
    group by ea.user_id
  ),
  ranked as (
    select
      row_number() over (
        order by
          (coalesce(us.unit_correct, 0) + coalesce(es.exam_correct, 0)) desc,
          coalesce(es.exam_count, 0) desc,
          p.display_name asc,
          p.user_id
      ) as position,
      p.display_name,
      u.raw_app_meta_data ->> 'provider' as provider,
      p.avatar_url,
      p.class_name,
      ('Level ' || substring(p.class_name from 1 for 1))::text as profile_level,
      p.description,
      (coalesce(us.unit_correct, 0) + coalesce(es.exam_correct, 0))::bigint as score_total,
      coalesce(es.exam_count, 0)::bigint as exam_total,
      coalesce(us.completed_activities, 0)::bigint as activity_total,
      p.user_id
    from public.profiles p
    join auth.users u
      on u.id = p.user_id
      and u.email_confirmed_at is not null
      and u.raw_app_meta_data ->> 'provider' in ('email', 'google')
    left join unit_scores us on us.user_id = p.user_id
    left join exam_scores es on es.user_id = p.user_id
  )
  select
    r.position,
    r.display_name,
    r.provider,
    r.avatar_url,
    r.class_name,
    r.profile_level,
    r.description,
    r.score_total,
    r.exam_total,
    r.activity_total,
    r.user_id = auth.uid()
  from ranked r
  order by r.position;
$$;

revoke all on function public.get_leaderboard() from public, anon;
grant execute on function public.get_leaderboard() to authenticated;

drop function if exists public.complete_exam(text, text, integer, integer, integer, integer, jsonb);
create or replace function public.complete_exam(
  p_attempt_id uuid,
  p_unit_id text,
  p_module_id text,
  p_correct_answers integer,
  p_easy_correct integer,
  p_medium_correct integer,
  p_hard_correct integer,
  p_state jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  calculated_score integer;
  existing_user_id uuid;
  inserted_rows integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to submit an exam.';
  end if;
  if p_attempt_id is null then
    raise exception 'An exam attempt identifier is required.';
  end if;
  if p_correct_answers < 0 or p_correct_answers > 30
    or p_easy_correct < 0 or p_easy_correct > 10
    or p_medium_correct < 0 or p_medium_correct > 10
    or p_hard_correct < 0 or p_hard_correct > 10
    or p_easy_correct + p_medium_correct + p_hard_correct <> p_correct_answers then
    raise exception 'Exam result is invalid.';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'array' then
    raise exception 'Exam answer state must be a 30-answer array.';
  end if;
  if jsonb_array_length(p_state) <> 30 then
    raise exception 'Exam answer state must contain 30 answers.';
  end if;

  calculated_score := round(p_correct_answers * 100.0 / 30);
  insert into public.exam_attempts (
    id, user_id, unit_id, module_id, correct_answers, total_questions,
    easy_correct, medium_correct, hard_correct, score
  ) values (
    p_attempt_id, current_user_id, p_unit_id, p_module_id, p_correct_answers, 30,
    p_easy_correct, p_medium_correct, p_hard_correct, calculated_score
  ) on conflict (id) do nothing;
  get diagnostics inserted_rows = row_count;
  if inserted_rows = 0 then
    select ea.user_id into existing_user_id
    from public.exam_attempts ea
    where ea.id = p_attempt_id;
    if existing_user_id <> current_user_id then
      raise exception 'This exam attempt identifier is already in use.';
    end if;
    return p_attempt_id;
  end if;

  insert into public.unit_progress (
    user_id, unit_id, module_id, activity_type, question_index,
    correct_answers, total_questions, answers, completed, score, updated_at
  ) values (
    current_user_id, p_unit_id, p_module_id, 'exam', 29,
    p_correct_answers, 30, coalesce(p_state, '[]'::jsonb), true,
    calculated_score, now()
  )
  on conflict (user_id, unit_id) do update set
    module_id = excluded.module_id,
    activity_type = excluded.activity_type,
    question_index = excluded.question_index,
    correct_answers = excluded.correct_answers,
    total_questions = excluded.total_questions,
    answers = excluded.answers,
    completed = true,
    score = excluded.score,
    updated_at = excluded.updated_at;

  return p_attempt_id;
end;
$$;

revoke all on function public.complete_exam(uuid, text, text, integer, integer, integer, integer, jsonb) from public, anon;
grant execute on function public.complete_exam(uuid, text, text, integer, integer, integer, integer, jsonb) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
drop policy if exists "Users can list their own avatar images" on storage.objects;
create policy "Users can list their own avatar images"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can upload their own avatar images" on storage.objects;
create policy "Users can upload their own avatar images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update their own avatar images" on storage.objects;
create policy "Users can update their own avatar images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own avatar images" on storage.objects;
create policy "Users can delete their own avatar images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication is required to delete an account.';
  end if;
  delete from auth.users where id = current_user_id;
  if not found then
    raise exception 'Account no longer exists.';
  end if;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
