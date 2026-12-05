-- =====================================================================================
-- CAPES NSI · Révisions 2027 : base de données en ligne (Supabase / PostgreSQL)
--
-- Mode d'emploi : Supabase > SQL Editor > New query > coller tout ce fichier > Run.
-- Le script peut être relancé sans risque (il ne supprime aucune donnée).
--
-- Principe :
--   - une table par type de donnée de l'application (tentatives, erreurs, examens blancs,
--     leçons lues, révisions, réglages) ;
--   - chaque ligne appartient à un utilisateur (user_id) ;
--   - la sécurité au niveau des lignes (RLS) garantit qu'un utilisateur connecté ne peut lire
--     et modifier QUE ses propres lignes, même s'il connaît la clé publique du projet ;
--   - une suppression dans l'application met deleted = true (les autres appareils l'appliquent) ;
--   - updated_at est fixé par la base à chaque écriture : il sert à ne télécharger que les
--     nouveautés.
-- =====================================================================================

-- Horodatage serveur de chaque écriture.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Tentatives (QCM, exercices Python et SQL)
-- -------------------------------------------------------------------------------------
create table if not exists public.attempts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  question_id text check (char_length(question_id) <= 200),
  topic_id text check (char_length(topic_id) <= 200),
  at timestamptz,
  correct boolean,
  answer jsonb check (pg_column_size(answer) <= 200000),
  time_sec double precision check (time_sec between 0 and 86400),
  kind text check (kind in ('qcm', 'code', 'sql')),
  exam_session_id text check (char_length(exam_session_id) <= 200),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- -------------------------------------------------------------------------------------
-- Journal des erreurs
-- -------------------------------------------------------------------------------------
create table if not exists public.errors (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  question_id text check (char_length(question_id) <= 200),
  topic_id text check (char_length(topic_id) <= 200),
  at timestamptz,
  cause text check (cause in ('concept', 'syntaxe', 'complexité', 'preuve', 'inattention', 'temps')),
  note text check (char_length(note) <= 5000),
  resolved boolean,
  client_updated_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- -------------------------------------------------------------------------------------
-- Examens blancs (sessions chronométrées)
-- -------------------------------------------------------------------------------------
create table if not exists public.exam_sessions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  exam_id text check (char_length(exam_id) <= 200),
  started_at timestamptz,
  ended_at timestamptz,
  answered jsonb check (pg_column_size(answered) <= 100000),
  scores jsonb check (pg_column_size(scores) <= 100000),
  self_score double precision,
  phase_index smallint,
  phase_elapsed_sec double precision,
  total_sec double precision,
  running_since timestamptz,
  client_updated_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- -------------------------------------------------------------------------------------
-- Leçons lues
-- -------------------------------------------------------------------------------------
create table if not exists public.lesson_reads (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id text not null check (char_length(lesson_id) between 1 and 200),
  topic_id text check (char_length(topic_id) <= 200),
  read_at timestamptz,
  time_sec double precision check (time_sec between 0 and 86400),
  client_updated_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- -------------------------------------------------------------------------------------
-- Révisions espacées (boîtes de Leitner)
-- -------------------------------------------------------------------------------------
create table if not exists public.reviews (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 200),
  box smallint check (box between 1 and 5),
  due_at timestamptz,
  client_updated_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- -------------------------------------------------------------------------------------
-- Réglages partagés entre appareils (par exemple la date des écrits)
-- -------------------------------------------------------------------------------------
create table if not exists public.settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 200),
  value jsonb check (pg_column_size(value) <= 10000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- -------------------------------------------------------------------------------------
-- Sécurité, horodatage et index, identiques pour les six tables
-- -------------------------------------------------------------------------------------
do $$
declare
  t text;
  k text;
begin
  for t, k in
    select * from (values
      ('attempts', 'id'),
      ('errors', 'id'),
      ('exam_sessions', 'id'),
      ('lesson_reads', 'lesson_id'),
      ('reviews', 'question_id'),
      ('settings', 'key')
    ) as v(t, k)
  loop
    -- Sécurité au niveau des lignes : chacun ne voit et ne modifie que ses lignes.
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "proprietaire" on public.%I', t);
    execute format(
      'create policy "proprietaire" on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);

    -- Aucun accès sans connexion ; accès limité aux opérations utiles une fois connecté.
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    -- updated_at fixé par le serveur à chaque écriture.
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before insert or update on public.%I '
      'for each row execute function public.set_updated_at()', t);

    -- Lecture des nouveautés : par utilisateur, dans l'ordre des modifications.
    execute format('create index if not exists %I on public.%I (user_id, updated_at, %I)', t || '_sync_idx', t, k);
  end loop;
end;
$$;
