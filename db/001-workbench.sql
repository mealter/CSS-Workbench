BEGIN;
CREATE SCHEMA workbench;
REVOKE ALL ON SCHEMA workbench FROM PUBLIC;
SET LOCAL search_path = workbench,pg_catalog;
CREATE TABLE installation(singleton boolean PRIMARY KEY CHECK(singleton), marker text NOT NULL, ready boolean NOT NULL DEFAULT false);
CREATE TABLE students(
 id text PRIMARY KEY CHECK(id ~ '^([a-z][a-z0-9_]{2,31}|[0-9]{1,32})$'),
 login text UNIQUE NOT NULL, verifier text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}',
 credential_version integer NOT NULL DEFAULT 0 CHECK(credential_version>=0)
);
-- A credential row and nonce are the revocation authority for every signed student session.
CREATE TABLE progress(student text PRIMARY KEY REFERENCES students(id), original jsonb NOT NULL,
 overrides jsonb NOT NULL DEFAULT '{}', undo jsonb, summary jsonb NOT NULL,
 revision bigint NOT NULL CHECK(revision>=0), updated timestamptz NOT NULL);
CREATE VIEW exercise_work AS SELECT student,k AS exercise,
 original->'code'->>k AS code, original->'answers'->k AS answers, original->'done' ? k AS completed,
 overrides->k AS teacher_award FROM progress CROSS JOIN LATERAL
 jsonb_object_keys((original->'done')||(original->'code')||(original->'answers')||overrides) AS keys(k);
CREATE TABLE attempts(id text PRIMARY KEY,student text NOT NULL REFERENCES students(id),test text NOT NULL,
 number integer NOT NULL CHECK(number>0), submitted timestamptz NOT NULL, answer_hash text NOT NULL,
 result jsonb NOT NULL, UNIQUE(student,test,number), UNIQUE(id,student));
CREATE INDEX attempt_test ON attempts(test,student,number);
CREATE TABLE corrections(attempt text NOT NULL,student text NOT NULL,version integer NOT NULL CHECK(version>0),
 actor text NOT NULL,at timestamptz NOT NULL,previous jsonb NOT NULL,updated jsonb NOT NULL,
 PRIMARY KEY(attempt,version), FOREIGN KEY(attempt,student) REFERENCES attempts(id,student));
CREATE TABLE admin_history(seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,student text REFERENCES students(id),
 actor text NOT NULL,at timestamptz NOT NULL,operation text NOT NULL,previous jsonb,updated jsonb,status text NOT NULL);
CREATE INDEX student_history ON admin_history(student,seq DESC);
CREATE TABLE teacher(singleton boolean PRIMARY KEY CHECK(singleton), verifier text, version text NOT NULL DEFAULT '0', named boolean NOT NULL DEFAULT false,
 session_tag text, expires bigint, actor text);
INSERT INTO teacher(singleton) VALUES(true);
CREATE TABLE diagnostics(seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,at timestamptz NOT NULL,reason text NOT NULL,ref text NOT NULL);
CREATE TABLE rate_limits(bucket text PRIMARY KEY,window_id bigint NOT NULL,used integer NOT NULL CHECK(used>=0));
CREATE INDEX rate_window ON rate_limits(window_id);
-- Owner-only migration evidence, excluded from runtime grants.
CREATE TABLE source_archive(digest text PRIMARY KEY, snapshot jsonb NOT NULL);
CREATE TABLE checkpoints(digest text REFERENCES source_archive, entity text NOT NULL, checksum text NOT NULL, PRIMARY KEY(digest,entity));
CREATE ROLE workbench_runtime NOLOGIN;
GRANT USAGE ON SCHEMA workbench TO workbench_runtime;
GRANT SELECT ON installation,exercise_work TO workbench_runtime;
GRANT SELECT,INSERT,UPDATE ON students,progress,teacher,rate_limits TO workbench_runtime;
GRANT SELECT,INSERT ON attempts,corrections,admin_history,diagnostics TO workbench_runtime;
GRANT DELETE ON rate_limits,diagnostics TO workbench_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA workbench TO workbench_runtime;
-- Supabase may install default grants for API roles. Explicitly remove direct access.
DO $privileges$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=api_role) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA workbench FROM %I',api_role);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA workbench FROM %I',api_role);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA workbench FROM %I',api_role);
    END IF;
  END LOOP;
END $privileges$;
COMMIT;
