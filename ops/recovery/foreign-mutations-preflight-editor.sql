-- Supabase SQL Editor: postgres, paste and run the ENTIRE file, no selected fragment.
-- Same seven catalog checks as the previous preflight; no user data or function execution.
-- One row / one JSON cell; an empty result set is always [].
-- Function flags are review aids, not proof of absence of side effects.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='30s';
WITH
q0 AS (
WITH RECURSIVE scope(oid) AS (
 SELECT unnest(ARRAY['public.personas'::regclass::oid,'public.persona_photos'::regclass::oid])
 UNION
 SELECT c.conrelid FROM pg_constraint c JOIN scope s ON s.oid=c.confrelid
 WHERE c.contype='f' AND (c.confdeltype IN ('c','n','d') OR c.confupdtype IN ('c','n','d'))
)
SELECT c.oid::regclass AS scoped_table,c.relrowsecurity,c.relforcerowsecurity,
 (SELECT count(*) FROM pg_rewrite r WHERE r.ev_class=c.oid AND r.rulename<>'_RETURN') AS custom_rules
FROM scope s JOIN pg_class c USING(oid) ORDER BY 1
),
q1 AS (
WITH RECURSIVE scope(oid) AS (
 SELECT unnest(ARRAY['public.personas'::regclass::oid,'public.persona_photos'::regclass::oid])
 UNION SELECT c.conrelid FROM pg_constraint c JOIN scope s ON s.oid=c.confrelid
 WHERE c.contype='f' AND (c.confdeltype IN ('c','n','d') OR c.confupdtype IN ('c','n','d'))
)
SELECT c.conrelid::regclass AS referencing_table,c.confrelid::regclass AS referenced_table,
 c.conname,pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c WHERE c.contype='f' AND c.confrelid IN (SELECT oid FROM scope) ORDER BY 1,3
),
q2 AS (
SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname='public' AND tablename IN ('personas','persona_photos') ORDER BY tablename,policyname
),
q3 AS (
WITH RECURSIVE scope(oid) AS (
 SELECT unnest(ARRAY['public.personas'::regclass::oid,'public.persona_photos'::regclass::oid])
 UNION SELECT c.conrelid FROM pg_constraint c JOIN scope s ON s.oid=c.confrelid
 WHERE c.contype='f' AND (c.confdeltype IN ('c','n','d') OR c.confupdtype IN ('c','n','d'))
)
SELECT t.tgrelid::regclass AS target,t.tgname,t.tgenabled,t.tgisinternal,
 t.tgfoid::regprocedure AS function,pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM scope) ORDER BY 1,2
),
q4 AS (
WITH RECURSIVE scope(oid) AS (
 SELECT unnest(ARRAY['public.personas'::regclass::oid,'public.persona_photos'::regclass::oid])
 UNION SELECT c.conrelid FROM pg_constraint c JOIN scope s ON s.oid=c.confrelid
 WHERE c.contype='f' AND (c.confdeltype IN ('c','n','d') OR c.confupdtype IN ('c','n','d'))
), seeds(oid) AS (
 SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname IN ('delete_persona','delete_persona_photo','reorder_persona_photos')
 UNION SELECT tgfoid FROM pg_trigger WHERE tgrelid IN (SELECT oid FROM scope) AND NOT tgisinternal
 UNION SELECT d.refobjid FROM pg_depend d JOIN pg_policy pol ON d.classid='pg_policy'::regclass AND d.objid=pol.oid
 WHERE pol.polrelid IN (SELECT oid FROM scope) AND d.refclassid='pg_proc'::regclass
 UNION SELECT d.refobjid FROM pg_depend d JOIN pg_rewrite r ON d.classid='pg_rewrite'::regclass AND d.objid=r.oid
 WHERE r.ev_class IN (SELECT oid FROM scope) AND d.refclassid='pg_proc'::regclass
), funcs(oid) AS (
 SELECT oid FROM seeds
 UNION
 SELECT q.oid FROM funcs f JOIN pg_proc p ON p.oid=f.oid
 JOIN pg_proc q ON EXISTS (
  SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid
   AND d.refclassid='pg_proc'::regclass AND d.refobjid=q.oid
 ) OR (p.prolang IN (SELECT oid FROM pg_language WHERE lanname IN ('sql','plpgsql'))
       AND p.prosrc ~* ('(^|[^a-z0-9_])' || q.proname || '[[:space:]]*\('))
 JOIN pg_namespace n ON n.oid=q.pronamespace AND n.nspname NOT IN ('pg_catalog','information_schema')
)
SELECT p.oid::regprocedure AS function,l.lanname,p.prosecdef,p.provolatile,
 md5(p.prosrc) AS body_fingerprint,
 p.prosrc ~* '(https?[:/]|http_|net[.]|s3|dblink|pg_notify|pgmq|queue|enqueue|nextval|setval|sequence|lo_export|lo_import|pg_write|pg_read|COPY|PROGRAM|pg_advisory|cron[.])' AS side_effect_review_required,
 p.prosrc ~* '(EXECUTE|format[[:space:]]*\(|quote_ident|quote_literal)' AS dynamic_sql_review_required,
 l.lanname NOT IN ('sql','plpgsql') AS non_sql_language_review_required
FROM funcs f JOIN pg_proc p ON p.oid=f.oid JOIN pg_language l ON l.oid=p.prolang ORDER BY 1
),
q5 AS (
WITH RECURSIVE scope(oid) AS (
 SELECT unnest(ARRAY['public.personas'::regclass::oid,'public.persona_photos'::regclass::oid])
 UNION SELECT c.conrelid FROM pg_constraint c JOIN scope s ON s.oid=c.confrelid
 WHERE c.contype='f' AND (c.confdeltype IN ('c','n','d') OR c.confupdtype IN ('c','n','d'))
)
SELECT a.attrelid::regclass AS target,a.attname,a.attidentity,
 pg_get_expr(d.adbin,d.adrelid) ~* '(nextval|setval)' AS sequence_default
FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
WHERE a.attrelid IN (SELECT oid FROM scope) AND a.attnum>0 AND NOT a.attisdropped
 AND (a.attidentity<>'' OR pg_get_expr(d.adbin,d.adrelid) ~* '(nextval|setval)')
),
q6 AS (
SELECT 'authenticated' AS test_role,rolsuper,rolbypassrls FROM pg_roles WHERE rolname='authenticated'
)
SELECT jsonb_build_object(
 'preflight_format', 1,
 'scoped_tables', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q0 r), '[]'::jsonb),
 'foreign_keys', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q1 r), '[]'::jsonb),
 'rls_policies', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q2 r), '[]'::jsonb),
 'triggers', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q3 r), '[]'::jsonb),
 'functions', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q4 r), '[]'::jsonb),
 'sequence_defaults', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q5 r), '[]'::jsonb),
 'authenticated_role', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM q6 r), '[]'::jsonb)
) AS preflight_json;
ROLLBACK;
