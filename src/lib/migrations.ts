/**
 * Schema, in order. Append new migrations; never edit one that has shipped.
 * Every statement must be safe to run twice (IF NOT EXISTS, ON CONFLICT DO NOTHING).
 */
export const MIGRATIONS: { id: number; name: string; sql: string }[] = [
  {
    id: 1,
    name: 'accounts and sessions',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id            serial PRIMARY KEY,
        email         text NOT NULL UNIQUE,
        name          text NOT NULL,
        password_hash text NOT NULL,
        role          text NOT NULL DEFAULT 'learner' CHECK (role IN ('learner', 'facilitator', 'admin')),
        lang          text NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'es', 'pt')),
        created_at    timestamptz NOT NULL DEFAULT now(),
        last_login_at timestamptz
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id         text PRIMARY KEY,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        user_agent text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
    `,
  },
  {
    id: 2,
    name: 'learning progress and private notes',
    sql: `
      -- item_key names a piece of content: 'course:3', 'question:resurrection', 'library:roots/praus'
      CREATE TABLE IF NOT EXISTS progress (
        user_id      integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_key     text NOT NULL,
        completed_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, item_key)
      );
      CREATE TABLE IF NOT EXISTS notes (
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_key   text NOT NULL,
        body       text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, item_key)
      );
    `,
  },
  {
    id: 3,
    name: 'where are you with Jesus, and requests to talk',
    sql: `
      -- A person's own answer to the course's standing question. Private to them; never a scoreboard.
      CREATE TABLE IF NOT EXISTS journey_stage (
        user_id    integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        stage      text NOT NULL CHECK (stage IN ('curious', 'exploring', 'ready', 'following')),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      -- "I'd like to talk to someone." Works signed in or not. Read by admins and facilitators only.
      CREATE TABLE IF NOT EXISTS conversation_requests (
        id          serial PRIMARY KEY,
        user_id     integer REFERENCES users(id) ON DELETE SET NULL,
        name        text NOT NULL,
        contact     text NOT NULL,
        topic       text NOT NULL DEFAULT '',
        message     text NOT NULL,
        lang        text NOT NULL DEFAULT 'en',
        status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
        created_at  timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    id: 4,
    name: 'cohorts: a facilitated group working through the course together',
    sql: `
      CREATE TABLE IF NOT EXISTS cohorts (
        id             serial PRIMARY KEY,
        name           text NOT NULL,
        code           text NOT NULL UNIQUE,
        facilitator_id integer REFERENCES users(id) ON DELETE SET NULL,
        starts_on      date,
        archived       boolean NOT NULL DEFAULT false,
        created_at     timestamptz NOT NULL DEFAULT now()
      );
      -- Membership shares completion with the group's facilitator. Never notes, never stage.
      CREATE TABLE IF NOT EXISTS cohort_members (
        cohort_id integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        user_id   integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        joined_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (cohort_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS cohort_members_user_idx ON cohort_members(user_id);
    `,
  },
  {
    id: 5,
    name: 'single-use password reset links, issued by an admin',
    sql: `
      CREATE TABLE IF NOT EXISTS password_resets (
        id         text PRIMARY KEY,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        used_at    timestamptz,
        created_by integer REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    id: 6,
    name: 'practice check-ins: one a day, against the lesson whose practice it was',
    sql: `
      CREATE TABLE IF NOT EXISTS practice_log (
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day        date NOT NULL,
        item_key   text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, day)
      );
    `,
  },
  {
    id: 7,
    name: 'study notebook: a reader working one passage through every step of Reading the Bible Well',
    sql: `
      -- One row per passage a person studies. Private to them; never shared with a group.
      CREATE TABLE IF NOT EXISTS notebook_studies (
        id         serial PRIMARY KEY,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        passage    text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS notebook_studies_user_idx ON notebook_studies(user_id, updated_at DESC);
      -- One answer per worksheet field ("obs-who", "outline", ...), named in the lesson's frontmatter.
      CREATE TABLE IF NOT EXISTS notebook_entries (
        study_id   integer NOT NULL REFERENCES notebook_studies(id) ON DELETE CASCADE,
        field      text NOT NULL,
        body       text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (study_id, field)
      );
    `,
  },
  {
    id: 8,
    name: 'sign in with Google: linked identities, and accounts that may have no password',
    sql: `
      -- An account made with Google has no password until the person sets one (via /forgot).
      ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
      -- One row per outside sign-in linked to an account. Matched on the provider's stable
      -- subject id, never on email alone. email is what the provider last reported, for display.
      CREATE TABLE IF NOT EXISTS identities (
        provider   text NOT NULL CHECK (provider IN ('google')),
        subject    text NOT NULL,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email      text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (provider, subject),
        UNIQUE (user_id, provider)
      );
    `,
  },
  {
    id: 9,
    name: 'last visited: where a member left off, so the member home can say "pick up here"',
    sql: `
      -- One row per kind per person: 'lesson' is the last course session or study lesson opened
      -- (and the step they were on), 'library' the last Library article. Private to them.
      CREATE TABLE IF NOT EXISTS last_visited (
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind       text NOT NULL CHECK (kind IN ('lesson', 'library')),
        item_key   text NOT NULL,
        step_id    text,
        step_index integer,
        step_label text,
        step_lang  text,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, kind)
      );
    `,
  },
  {
    id: 11,
    name: 'journey stage: add "not for me" and "taking space" as honest answers',
    sql: `
      -- Migration 3 wrote the CHECK inline, so Postgres named it journey_stage_stage_check.
      -- Drop it by that name and add the wider one back under the same name: safe to run twice.
      -- A no is never counted anywhere; "rather not say" deletes the row instead of storing it.
      ALTER TABLE journey_stage DROP CONSTRAINT IF EXISTS journey_stage_stage_check;
      ALTER TABLE journey_stage ADD CONSTRAINT journey_stage_stage_check
        CHECK (stage IN ('curious', 'exploring', 'ready', 'following', 'not_for_me', 'taking_space'));
    `,
  },
  {
    id: 12,
    name: 'groups for the pilot: schedule, skipped weeks, co-leaders and attendance',
    sql: `
      -- The meeting day (0 = Sunday), time ('19:00') and place. starts_on (migration 4) is the first date.
      ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS meets_weekday smallint CHECK (meets_weekday BETWEEN 0 AND 6);
      ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS meets_at text;
      ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS place text;
      -- A week the group doesn't meet. Every later session moves on by a week.
      CREATE TABLE IF NOT EXISTS cohort_skips (
        cohort_id integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        skip_on   date NOT NULL,
        PRIMARY KEY (cohort_id, skip_on)
      );
      -- Co-leaders: existing accounts the leader adds. They see what the leader sees, nothing more.
      CREATE TABLE IF NOT EXISTS cohort_leaders (
        cohort_id integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        user_id   integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        added_by  integer REFERENCES users(id) ON DELETE SET NULL,
        added_at  timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (cohort_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS cohort_leaders_user_idx ON cohort_leaders(user_id);
      -- Who came to each meeting, ticked by a leader. Seen by the group's leaders only: never by
      -- members, never by another group. One row per member per session the group met for.
      CREATE TABLE IF NOT EXISTS cohort_attendance (
        cohort_id   integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        session_n   integer NOT NULL,
        user_id     integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        present     boolean NOT NULL,
        recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
        recorded_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (cohort_id, session_n, user_id)
      );
    `,
  },
];
