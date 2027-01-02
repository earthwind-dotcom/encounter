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
    id: 10,
    name: 'talk: when a message was first answered, so the desk can show how long people wait',
    sql: `
      ALTER TABLE conversation_requests ADD COLUMN IF NOT EXISTS replied_at timestamptz;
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
    id: 13,
    name: 'honest measures: anonymous daily counts per event, page and language',
    sql: `
      -- One row per day, event, page or lesson, and language: a counter, never a trail. No user id,
      -- no IP, no cookie, no user agent, no answers, notes or Talk content (src/lib/measures.ts).
      -- The CHECK is the closed list of events: nothing about the stage question, the offer or a
      -- yes/no can ever be stored here, and adding an event takes a new migration and a review.
      -- (Id 12 is reserved by another branch.)
      CREATE TABLE IF NOT EXISTS measure_counts (
        day      date NOT NULL,
        name     text NOT NULL CHECK (name IN ('page_view', 'session_started', 'session_done', 'lesson_started', 'lesson_done', 'read_to_end', 'practice_checkin')),
        item_key text NOT NULL CHECK (char_length(item_key) <= 100),
        lang     text NOT NULL CHECK (lang IN ('en', 'es', 'pt')),
        count    integer NOT NULL DEFAULT 0 CHECK (count >= 0),
        PRIMARY KEY (day, name, item_key, lang)
      );
      CREATE INDEX IF NOT EXISTS measure_counts_name_day_idx ON measure_counts(name, day);
    `,
  },
  {
    id: 14,
    name: 'edit suggestions: members flag a mistake on a content page; admins review (F243)',
    sql: `
      -- (Id 12 is reserved by another branch.) One row per suggestion, from a signed-in member.
      -- Deleting an account deletes its suggestions. Accepting one marks it; it never edits content.
      CREATE TABLE IF NOT EXISTS edit_suggestions (
        id          serial PRIMARY KEY,
        user_id     integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        page        text NOT NULL,
        kind        text NOT NULL CHECK (kind IN ('session', 'lesson', 'question', 'practice', 'word', 'library')),
        lang        text NOT NULL DEFAULT 'en',
        wrong       text NOT NULL,
        suggested   text NOT NULL DEFAULT '',
        source      text NOT NULL DEFAULT '',
        status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'declined')),
        note        text NOT NULL DEFAULT '',
        reviewed_by integer REFERENCES users(id) ON DELETE SET NULL,
        reviewed_at timestamptz,
        created_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS edit_suggestions_status ON edit_suggestions (status, created_at DESC);
    `,
  },
  {
    id: 15,
    name: 'groups choose their course: The Course or Reading the Bible Well (F113 F186)',
    sql: `
      -- (Id 12 is reserved by another branch.) Which course a group works through. Every group that
      -- exists already runs The Course, so the default keeps them as they are. 'study' is Reading the
      -- Bible Well. The leader still sees only which sessions or lessons each member marked done.
      ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS course text NOT NULL DEFAULT 'course';
      ALTER TABLE cohorts DROP CONSTRAINT IF EXISTS cohorts_course_check;
      ALTER TABLE cohorts ADD CONSTRAINT cohorts_course_check CHECK (course IN ('course', 'study'));
    `,
  },
  {
    id: 16,
    name: 'group tools: schedule, skipped weeks, co-leaders and attendance (F110 F121)',
    sql: `
      -- (Was reserved as id 12 on its branch; it shipped after 15, so it is appended as 16.)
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
  {
    id: 17,
    name: 'claude connector: sign-in for apps, what Claude did, and the copies that undo it',
    sql: `
      -- Sign-in for Claude (OAuth 2.1, src/lib/connector/oauth.ts). Only hashes of secrets are stored.
      CREATE TABLE IF NOT EXISTS oauth_clients (
        client_id     text PRIMARY KEY,
        name          text NOT NULL,
        redirect_uris jsonb NOT NULL,
        secret_hash   text,
        auth_method   text NOT NULL CHECK (auth_method IN ('none', 'client_secret_post', 'client_secret_basic')),
        created_at    timestamptz NOT NULL DEFAULT now(),
        last_used_at  timestamptz
      );
      -- One admin's connection.
      CREATE TABLE IF NOT EXISTS claude_connections (
        id                 serial PRIMARY KEY,
        user_id            integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        client_id          text NOT NULL REFERENCES oauth_clients(client_id) ON DELETE CASCADE,
        name               text NOT NULL,
        access_hash        text NOT NULL UNIQUE,
        access_expires_at  timestamptz NOT NULL,
        refresh_hash       text NOT NULL UNIQUE,
        refresh_expires_at timestamptz NOT NULL,
        created_at         timestamptz NOT NULL DEFAULT now(),
        last_used_at       timestamptz,
        revoked_at         timestamptz
      );
      CREATE INDEX IF NOT EXISTS claude_connections_user_idx ON claude_connections(user_id) WHERE revoked_at IS NULL;
      -- Every refresh token a connection has used up. One seen again means it leaked, so the connection ends.
      -- (Within 30 seconds it is a lost reply: answer_key makes the same answer again.)
      CREATE TABLE IF NOT EXISTS claude_used_tokens (
        refresh_hash  text PRIMARY KEY,
        connection_id integer NOT NULL REFERENCES claude_connections(id) ON DELETE CASCADE,
        answer_key    text NOT NULL,
        used_at       timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS claude_used_tokens_connection_idx ON claude_used_tokens(connection_id);
      CREATE TABLE IF NOT EXISTS oauth_codes (
        code_hash      text PRIMARY KEY,
        client_id      text NOT NULL REFERENCES oauth_clients(client_id) ON DELETE CASCADE,
        user_id        integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        redirect_uri   text NOT NULL,
        code_challenge text NOT NULL,
        expires_at     timestamptz NOT NULL,
        used_at        timestamptz,
        connection_id  integer REFERENCES claude_connections(id) ON DELETE SET NULL
      );
      -- What Claude did: the tool's name and, for a change, a short line about it. Never the questions asked.
      CREATE TABLE IF NOT EXISTS claude_calls (
        id         serial PRIMARY KEY,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tool       text NOT NULL,
        writes     boolean NOT NULL DEFAULT false,
        status     text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'failed')),
        summary    text NOT NULL DEFAULT '',
        subject    text NOT NULL DEFAULT '',
        undoes     integer REFERENCES claude_calls(id) ON DELETE SET NULL, -- for an undo: the call it put back
        undone_by  integer REFERENCES claude_calls(id) ON DELETE SET NULL, -- the undo in force now, if any
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS claude_calls_user_idx ON claude_calls(user_id, id DESC);
      CREATE INDEX IF NOT EXISTS claude_calls_undone_idx ON claude_calls(undone_by) WHERE undone_by IS NOT NULL;
      CREATE INDEX IF NOT EXISTS claude_calls_undoes_idx ON claude_calls(undoes) WHERE undoes IS NOT NULL;
      -- Each row a call touched. An edit keeps only the columns that changed, so marking a Talk
      -- message as replied never copies the message.
      CREATE TABLE IF NOT EXISTS claude_changes (
        id      serial PRIMARY KEY,
        call_id integer NOT NULL REFERENCES claude_calls(id) ON DELETE CASCADE,
        tbl     text NOT NULL,
        op      text NOT NULL CHECK (op IN ('INSERT', 'UPDATE', 'DELETE')),
        row_key jsonb NOT NULL,
        before  jsonb,
        after   jsonb
      );
      CREATE INDEX IF NOT EXISTS claude_changes_call_idx ON claude_changes(call_id, id);

      -- Writes a row above, but only inside a transaction a Claude tool tagged (src/lib/connector/server.ts).
      CREATE OR REPLACE FUNCTION claude_capture() RETURNS trigger LANGUAGE plpgsql AS $f$
      DECLARE
        call text := nullif(current_setting('app.claude_call', true), '');
        b jsonb; a jsonb; whole jsonb; k jsonb := '{}'; col text;
      BEGIN
        IF call IS NULL THEN RETURN NULL; END IF;
        IF TG_OP <> 'INSERT' THEN b := to_jsonb(OLD); END IF;
        IF TG_OP <> 'DELETE' THEN a := to_jsonb(NEW); END IF;
        whole := coalesce(a, b);
        FOREACH col IN ARRAY TG_ARGV LOOP k := k || jsonb_build_object(col, whole -> col); END LOOP;
        IF TG_OP = 'UPDATE' THEN
          IF a = b THEN RETURN NULL; END IF;
          SELECT jsonb_object_agg(x.key, x.value), jsonb_object_agg(x.key, a -> x.key) INTO b, a
            FROM jsonb_each(b) x WHERE a -> x.key IS DISTINCT FROM x.value;
        END IF;
        INSERT INTO claude_changes (call_id, tbl, op, row_key, before, after) VALUES (call::integer, TG_TABLE_NAME, TG_OP, k, b, a);
        RETURN NULL;
      END $f$;

      -- Every table a Claude tool writes to, with its key. A tool that writes to another table needs
      -- that table added here in a new migration (tests/connector.test.ts checks). Each trigger
      -- holds writes to its table, so answers come before notebooks: the order the running app saves them in.
      -- (OR REPLACE, not DROP and CREATE: a DROP would also hold up saves that only point at the table.)
      DO $do$
      DECLARE t text[];
      BEGIN
        FOREACH t SLICE 1 IN ARRAY ARRAY[
          ['cohorts', '''id'''],
          ['cohort_skips', '''cohort_id'', ''skip_on'''],
          ['cohort_attendance', '''cohort_id'', ''session_n'', ''user_id'''],
          ['conversation_requests', '''id'''],
          ['edit_suggestions', '''id'''],
          ['progress', '''user_id'', ''item_key'''],
          ['notes', '''user_id'', ''item_key'''],
          ['practice_log', '''user_id'', ''day'''],
          ['notebook_entries', '''study_id'', ''field'''],
          ['notebook_studies', '''id''']
        ] LOOP
          EXECUTE format('CREATE OR REPLACE TRIGGER zz_claude_capture AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION claude_capture(%s)', t[1], t[2]);
        END LOOP;
      END $do$;

      -- Someone who leaves a group takes their register with them: the undo copies of it go too.
      -- (Deleting an account removes the membership, so it ends here as well.)
      CREATE OR REPLACE FUNCTION claude_forget_member() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN
        DELETE FROM claude_changes WHERE tbl = 'cohort_attendance' AND row_key @> jsonb_build_object('cohort_id', OLD.cohort_id, 'user_id', OLD.user_id);
        RETURN NULL;
      END $f$;
      CREATE OR REPLACE TRIGGER zz_claude_forget_member AFTER DELETE ON cohort_members FOR EACH ROW EXECUTE FUNCTION claude_forget_member();
    `,
  },
  {
    id: 18,
    name: 'groups: each reading course on its own, a register per course, and groups open to join',
    sql: `
      ALTER TABLE cohorts DROP CONSTRAINT IF EXISTS cohorts_course_check;
      ALTER TABLE cohorts ADD CONSTRAINT cohorts_course_check CHECK (course IN ('course', 'study', 'study-law', 'study-story', 'study-parable', 'study-poetry', 'study-prophecy', 'study-letter'));
      -- Listed on its course's page for a reader without a group to join. Off until its leader says so.
      ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS open_to_join boolean NOT NULL DEFAULT false;

      -- A meeting's number means nothing without its course: a group that goes on to its next course
      -- starts a new register, and the old one stays with the course it was for.
      DO $do$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'cohort_attendance' AND column_name = 'course') THEN
          ALTER TABLE cohort_attendance ADD COLUMN course text;
          UPDATE cohort_attendance a SET course = c.course FROM cohorts c WHERE c.id = a.cohort_id;
          ALTER TABLE cohort_attendance ALTER COLUMN course SET NOT NULL;
          ALTER TABLE cohort_attendance DROP CONSTRAINT cohort_attendance_pkey;
          ALTER TABLE cohort_attendance ADD PRIMARY KEY (cohort_id, course, session_n, user_id);
          -- The undo copies name a row by its key, so they need the course too.
          UPDATE claude_changes x SET row_key = x.row_key || jsonb_build_object('course', c.course) FROM cohorts c
           WHERE x.tbl = 'cohort_attendance' AND c.id = (x.row_key ->> 'cohort_id')::int AND NOT x.row_key ? 'course';
        END IF;
      END $do$;
      CREATE OR REPLACE TRIGGER zz_claude_capture AFTER INSERT OR UPDATE OR DELETE ON cohort_attendance FOR EACH ROW EXECUTE FUNCTION claude_capture('cohort_id', 'course', 'session_n', 'user_id');
    `,
  },
  {
    id: 19,
    name: 'group forums: threads, posts, what each person has seen, reports and moderation',
    sql: `
      -- A conversation in one group's forum. Nothing a person wrote is kept here: the title is on the
      -- opening post, so deleting that post (or the account) takes the title with it.
      CREATE TABLE IF NOT EXISTS forum_threads (
        id         serial PRIMARY KEY,
        cohort_id  integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        item_key   text, -- the session or lesson it's about ('course:3', 'study:15'), if any
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS forum_threads_cohort_idx ON forum_threads(cohort_id, id DESC);

      CREATE TABLE IF NOT EXISTS forum_posts (
        id         serial PRIMARY KEY,
        thread_id  integer NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        opening    boolean NOT NULL DEFAULT false,
        title      text CHECK (opening = (title IS NOT NULL)),
        body       text NOT NULL CHECK (body <> ''),
        created_at timestamptz NOT NULL DEFAULT now(),
        edited_at  timestamptz,
        hidden_at  timestamptz
      );
      CREATE INDEX IF NOT EXISTS forum_posts_thread_idx ON forum_posts(thread_id, id);
      CREATE INDEX IF NOT EXISTS forum_posts_user_idx ON forum_posts(user_id);
      CREATE UNIQUE INDEX IF NOT EXISTS forum_posts_opening_idx ON forum_posts(thread_id) WHERE opening;

      -- The last post each person has seen in a conversation, for the unread count.
      CREATE TABLE IF NOT EXISTS forum_reads (
        user_id      integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        thread_id    integer NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
        last_post_id integer NOT NULL,
        PRIMARY KEY (user_id, thread_id)
      );
      CREATE INDEX IF NOT EXISTS forum_reads_thread_idx ON forum_reads(thread_id);

      -- user_id is who reported it. A report outlives the post (post_id goes null), so deleting a
      -- post can't make a report of harm disappear; it never holds a copy of the post.
      CREATE TABLE IF NOT EXISTS forum_reports (
        id         serial PRIMARY KEY,
        cohort_id  integer NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
        post_id    integer REFERENCES forum_posts(id) ON DELETE SET NULL,
        user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason     text NOT NULL CHECK (reason IN ('harm', 'unkind', 'private', 'spam', 'other')),
        note       text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),
        handled_at timestamptz,
        handled_by integer REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS forum_reports_once_idx ON forum_reports(post_id, user_id);
      CREATE INDEX IF NOT EXISTS forum_reports_open_idx ON forum_reports(created_at) WHERE handled_at IS NULL;
      CREATE INDEX IF NOT EXISTS forum_reports_user_idx ON forum_reports(user_id);
      CREATE INDEX IF NOT EXISTS forum_reports_cohort_idx ON forum_reports(cohort_id);

      -- Each time an admin hid or restored a post, and why.
      CREATE TABLE IF NOT EXISTS forum_moderation (
        id         serial PRIMARY KEY,
        post_id    integer NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
        admin_id   integer REFERENCES users(id) ON DELETE SET NULL,
        action     text NOT NULL CHECK (action IN ('hide', 'restore')),
        reason     text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS forum_moderation_post_idx ON forum_moderation(post_id, id DESC);

      -- A conversation goes with its last post, however that post was deleted (one by one, on leaving, or with
      -- the account). The lock makes a reply arriving at that moment visible to the second check.
      CREATE OR REPLACE FUNCTION forum_drop_empty_thread() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN
        IF EXISTS (SELECT 1 FROM forum_posts WHERE thread_id = OLD.thread_id) THEN RETURN NULL; END IF;
        PERFORM 1 FROM forum_threads WHERE id = OLD.thread_id FOR UPDATE;
        DELETE FROM forum_threads t WHERE t.id = OLD.thread_id AND NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id);
        RETURN NULL;
      END $f$;
      CREATE OR REPLACE TRIGGER forum_drop_empty_thread AFTER DELETE ON forum_posts FOR EACH ROW EXECUTE FUNCTION forum_drop_empty_thread();

      -- Leaving a group, or being taken out of it, forgets what the person had read there.
      CREATE OR REPLACE FUNCTION forum_forget_reads() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN
        DELETE FROM forum_reads r USING forum_threads t WHERE r.thread_id = t.id AND t.cohort_id = OLD.cohort_id AND r.user_id = OLD.user_id;
        RETURN NULL;
      END $f$;
      CREATE OR REPLACE TRIGGER forum_forget_reads AFTER DELETE ON cohort_members FOR EACH ROW EXECUTE FUNCTION forum_forget_reads();
    `,
  },
  {
    id: 20,
    name: 'activity record: sign-ins and what admins did, by account number',
    sql: `
      -- Account numbers only (src/lib/activity.ts): who did it, what, to whom, when. No foreign keys, on purpose: a
      -- row keeps its bare numbers when an account is deleted, and the check lets nothing but a short code into event.
      CREATE TABLE IF NOT EXISTS activity (
        id         serial PRIMARY KEY,
        event      text NOT NULL CHECK (event ~ '^[a-z_]{1,40}$'),
        actor_id   integer,
        subject_id integer,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS activity_event_idx ON activity(event, id DESC);

      -- No code path can change a row, or remove one before its year is up.
      CREATE OR REPLACE FUNCTION activity_keep() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN
        IF TG_OP = 'DELETE' THEN
          IF OLD.created_at < now() - interval '1 year' THEN RETURN OLD; END IF;
        END IF;
        RAISE EXCEPTION 'activity rows are kept for a year and never changed';
      END $f$;
      CREATE OR REPLACE TRIGGER activity_keep_row BEFORE UPDATE OR DELETE ON activity FOR EACH ROW EXECUTE FUNCTION activity_keep();
      CREATE OR REPLACE TRIGGER activity_keep_all BEFORE TRUNCATE ON activity FOR EACH STATEMENT EXECUTE FUNCTION activity_keep();
    `,
  },
  {
    id: 21,
    name: 'second sign-in step for admins: authenticator secret, recovery codes, and when a session did it',
    sql: `
      -- secret and pending are sealed with a key only the host has (src/lib/second-step.ts). pending is a new one
      -- waiting for its first code; the one in use keeps working until then.
      CREATE TABLE IF NOT EXISTS second_steps (
        user_id       integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        secret        text,
        set_up_at     timestamptz,
        last_counter  integer NOT NULL DEFAULT 0, -- the last 30-second step used: a code works once
        recovery_salt text NOT NULL DEFAULT '',
        pending       text,
        pending_at    timestamptz,
        misses        integer NOT NULL DEFAULT 0,
        misses_from   timestamptz,
        locked_until  timestamptz
      );
      -- Hashes only. A used one stays, marked, so it can be counted.
      CREATE TABLE IF NOT EXISTS recovery_codes (
        user_id   integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        code_hash text NOT NULL,
        used_at   timestamptz,
        PRIMARY KEY (user_id, code_hash)
      );
      -- When this session did the second step, and when its person last said again who they are.
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS stepped_at timestamptz;
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS proved_at timestamptz;
    `,
  },
];
