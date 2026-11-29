-- Minimal metadata gap only: same seven functions, no function execution or data reads.
-- Run the entire file as postgres in Supabase SQL Editor.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout='10s';
WITH expected(signature) AS (VALUES
 ('auth.uid()'),
 ('public.set_updated_at()'),
 ('public.delete_persona_photo(uuid,uuid)'),
 ('public.delete_persona(uuid)'),
 ('public.guard_persona_protected_fields()'),
 ('public.persona_internal_write_on()'),
 ('public.reorder_persona_photos(uuid,uuid[])')
), settings AS (
 SELECT e.signature, p.oid IS NOT NULL AS present,
 pg_get_userbyid(p.proowner) AS owner,
 p.prosecdef AS security_definer,
 (SELECT array_agg(setting ORDER BY setting)
  FROM unnest(p.proconfig) setting WHERE setting LIKE 'search_path=%') AS search_path_settings,
 COALESCE((SELECT array_agg(split_part(setting,'=',1) ORDER BY setting)
  FROM unnest(p.proconfig) setting WHERE setting NOT LIKE 'search_path=%'), ARRAY[]::text[]) AS other_setting_names
 FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature)
)
SELECT jsonb_agg(to_jsonb(settings) ORDER BY signature) AS function_settings_json FROM settings;
ROLLBACK;
