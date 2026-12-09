-- Student activity analytics (additive, version 2). Apply once, as the schema owner, after db/001-workbench.sql.
-- Creates new tables only. No existing table, row, grant or role is modified or removed.
-- Rollback: the previous application release ignores these tables; dropping them (owner only) removes the feature's data.
BEGIN;
SET LOCAL search_path = workbench,pg_catalog;
-- Guard: refuse to run twice or against an unexpected schema.
DO $guard$
BEGIN
  IF to_regclass('workbench.students') IS NULL OR to_regclass('workbench.progress') IS NULL THEN
    RAISE EXCEPTION 'workbench base schema (001) is missing';
  END IF;
  IF to_regclass('workbench.activity_meta') IS NOT NULL THEN
    RAISE EXCEPTION 'activity schema (002) is already installed';
  END IF;
END $guard$;

-- Feature start: days before `started` (Asia/Tashkent) are reported as unavailable, never as zero.
-- NULL until the first activity report reaches the database.
-- `enabled`: the teacher's on/off switch (coursework and sign-in are unaffected).
-- `month`/`month_calls`/`monthly_cap`: analytics function calls this Tashkent calendar month. When the cap is
-- reached, student reports are refused until the next month, so analytics cannot consume the hosting budget
-- that coursework needs. The cap can be changed only by the owner (SQL).
CREATE TABLE activity_meta(singleton boolean PRIMARY KEY CHECK(singleton), version integer NOT NULL, started timestamptz,
 enabled boolean NOT NULL DEFAULT true,
 month text CHECK(month ~ '^[0-9]{4}-[0-9]{2}$'),
 month_calls integer NOT NULL DEFAULT 0 CHECK(month_calls>=0),
 monthly_cap integer NOT NULL DEFAULT 20000 CHECK(monthly_cap BETWEEN 0 AND 125000));
INSERT INTO activity_meta(singleton,version,started) VALUES(true,2,NULL);

-- Short-retention detail: one row per student and 5-minute slot (UTC instant aligned to 300 s).
-- All durations are milliseconds. Every source (tab or device) is merged into the same row and capped at
-- 300 000 ms in total, so parallel tabs or devices can never accumulate more time than the slot itself.
CREATE TABLE activity_slots(
 student text NOT NULL REFERENCES students(id),
 slot timestamptz NOT NULL CHECK(extract(epoch FROM slot)::bigint % 300 = 0),
 active integer NOT NULL DEFAULT 0, coding integer NOT NULL DEFAULT 0, reading integer NOT NULL DEFAULT 0,
 quiz integer NOT NULL DEFAULT 0, other integer NOT NULL DEFAULT 0, idle integer NOT NULL DEFAULT 0, away integer NOT NULL DEFAULT 0,
 active_html integer NOT NULL DEFAULT 0, active_css integer NOT NULL DEFAULT 0,
 checks smallint NOT NULL DEFAULT 0, checks_ok smallint NOT NULL DEFAULT 0,
 PRIMARY KEY(student,slot),
 CHECK(least(active,coding,reading,quiz,other,idle,away,active_html,active_css,checks,checks_ok)>=0),
 CHECK(active+idle+away<=300000),
 CHECK(coding+reading+quiz+other=active),
 CHECK(active_html+active_css<=active),
 CHECK(checks_ok<=checks AND checks<=100)
);
CREATE INDEX activity_slot_time ON activity_slots(slot);

-- Long-term compact summary: one row per student and Asia/Tashkent calendar day.
CREATE TABLE activity_days(
 student text NOT NULL REFERENCES students(id),
 day date NOT NULL,
 active bigint NOT NULL DEFAULT 0, coding bigint NOT NULL DEFAULT 0, reading bigint NOT NULL DEFAULT 0,
 quiz bigint NOT NULL DEFAULT 0, other bigint NOT NULL DEFAULT 0, idle bigint NOT NULL DEFAULT 0, away bigint NOT NULL DEFAULT 0,
 active_html bigint NOT NULL DEFAULT 0, active_css bigint NOT NULL DEFAULT 0,
 checks integer NOT NULL DEFAULT 0, checks_ok integer NOT NULL DEFAULT 0,
 exercises integer NOT NULL DEFAULT 0, exercises_html integer NOT NULL DEFAULT 0,
 quizzes integer NOT NULL DEFAULT 0, quizzes_html integer NOT NULL DEFAULT 0,
 visited integer NOT NULL DEFAULT 0, visited_html integer NOT NULL DEFAULT 0,
 PRIMARY KEY(student,day),
 CHECK(least(active,coding,reading,quiz,other,idle,away,active_html,active_css,checks,checks_ok,exercises,exercises_html,quizzes,quizzes_html,visited,visited_html)>=0),
 CHECK(active+idle+away<=86400000),
 CHECK(coding+reading+quiz+other=active),
 CHECK(active_html+active_css<=active),
 CHECK(checks_ok<=checks AND exercises_html<=exercises AND quizzes_html<=quizzes AND visited_html<=visited)
);
CREATE INDEX activity_day_range ON activity_days(day,student);

-- Genuine accomplishments: the first time a step is completed by the student's own work (never a teacher overlay).
-- `at` NULL marks a completion that already existed when the feature was installed (baseline, not counted).
CREATE TABLE activity_completions(
 student text NOT NULL REFERENCES students(id), step text NOT NULL, at timestamptz,
 PRIMARY KEY(student,step)
);
CREATE INDEX activity_completion_time ON activity_completions(at) WHERE at IS NOT NULL;

-- Distinct lessons opened per day (detail kept 3 days, counts kept in activity_days).
CREATE TABLE activity_visits(student text NOT NULL REFERENCES students(id), day date NOT NULL, step text NOT NULL,
 PRIMARY KEY(student,day,step));

-- Idempotency: each uploaded batch identifier is applied at most once (kept 7 days; uploads older than 48 h are refused).
CREATE TABLE activity_batches(student text NOT NULL REFERENCES students(id), id uuid NOT NULL, at timestamptz NOT NULL,
 PRIMARY KEY(student,id));
CREATE INDEX activity_batch_time ON activity_batches(at);

-- Last known state per student (one row). `expires` is set by the server from the reported state.
CREATE TABLE activity_live(
 student text PRIMARY KEY REFERENCES students(id),
 state text NOT NULL CHECK(state IN ('active','idle','away','closed')),
 tab uuid NOT NULL, seen timestamptz NOT NULL, expires timestamptz NOT NULL,
 course text CHECK(course IN ('html','css')), lesson text CHECK(length(lesson)<=80),
 last_active timestamptz, checked_revision bigint
);

-- Baseline: completions that exist now are history, not new accomplishments.
INSERT INTO activity_completions(student,step,at)
SELECT p.student,k,NULL FROM progress p CROSS JOIN LATERAL jsonb_object_keys(p.original->'done') AS k
WHERE jsonb_typeof(p.original->'done')='object' ON CONFLICT DO NOTHING;

GRANT SELECT,UPDATE ON activity_meta TO workbench_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON activity_slots,activity_live TO workbench_runtime;
GRANT SELECT,INSERT,UPDATE ON activity_days TO workbench_runtime;
GRANT SELECT,INSERT ON activity_completions TO workbench_runtime;
GRANT SELECT,INSERT,DELETE ON activity_visits,activity_batches TO workbench_runtime;
DO $privileges$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=api_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA workbench FROM %I',api_role);
    END IF;
  END LOOP;
END $privileges$;
COMMIT;
