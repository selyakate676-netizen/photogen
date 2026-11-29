-- Prepared after scoped preflight review and seven matching dump fingerprints.
-- Current owner/search_path metadata reviewed; runtime guards reject function drift.
-- Run ENTIRE file as postgres only after explicit mutation-test execution approval.
-- Targets only the two agreed existing fixtures; final JSON precedes mandatory ROLLBACK.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
SET LOCAL plpgsql.check_asserts=on;
SET LOCAL search_path=pg_catalog,public;
DO $test$
DECLARE
 u uuid[]; p uuid[]; f uuid[]; i int; j int; n int; operation text;
 results jsonb := '[]'::jsonb; denial text;
BEGIN
 IF current_user <> 'postgres' THEN RAISE EXCEPTION 'RUN_AS_POSTGRES_REQUIRED'; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated' AND (rolsuper OR rolbypassrls))
 OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
  RAISE EXCEPTION 'UNSAFE_AUTHENTICATED_ROLE';
 END IF;
 IF (SELECT count(*) FROM (VALUES
 ('auth.uid()', 'cdef18c69c4f4cbbced2eaf81e628b49'),
 ('public.set_updated_at()', '204b9b9355e61b7541bc0633bbc9294c'),
 ('public.delete_persona_photo(uuid,uuid)', 'f645c09a6bc554a2876593f242ce9b1b'),
 ('public.delete_persona(uuid)', 'c859c6cc55c15ef5e051f97fad0e08c4'),
 ('public.guard_persona_protected_fields()', '3510ae2335b9f6fd390374612ac913fd'),
 ('public.persona_internal_write_on()', '58e2a4d3b783f683b8cbdaa8d1ef620e'),
 ('public.reorder_persona_photos(uuid,uuid[])', '9a655974332cd3cf07e6a979c4c317d5')
 ) expected(signature, fingerprint)
 JOIN pg_proc proc ON proc.oid=to_regprocedure(expected.signature)
 WHERE md5(proc.prosrc)=expected.fingerprint) <> 7 THEN
  RAISE EXCEPTION 'FUNCTION_DEFINITION_DRIFT';
 END IF;
 IF (SELECT count(*) FROM (VALUES
 ('auth.uid()', 'supabase_auth_admin', false, NULL::text[]),
 ('public.set_updated_at()', 'postgres', false, NULL::text[]),
 ('public.delete_persona_photo(uuid,uuid)', 'postgres', true, ARRAY['search_path=public']),
 ('public.delete_persona(uuid)', 'postgres', true, ARRAY['search_path=public']),
 ('public.guard_persona_protected_fields()', 'postgres', false, ARRAY['search_path=public']),
 ('public.persona_internal_write_on()', 'postgres', true, ARRAY['search_path=public']),
 ('public.reorder_persona_photos(uuid,uuid[])', 'postgres', true, ARRAY['search_path=public'])
 ) expected(signature, owner_name, definer, config)
 JOIN pg_proc proc ON proc.oid=to_regprocedure(expected.signature)
 WHERE pg_get_userbyid(proc.proowner)=expected.owner_name
 AND proc.prosecdef=expected.definer
 AND proc.proconfig IS NOT DISTINCT FROM expected.config) <> 7 THEN
  RAISE EXCEPTION 'FUNCTION_SETTINGS_DRIFT';
 END IF;
 IF current_setting('plpgsql.check_asserts') <> 'on' THEN RAISE EXCEPTION 'ASSERTIONS_DISABLED'; END IF;
 SELECT array_agg(a.id ORDER BY v.idx),array_agg(b.id ORDER BY v.idx),array_agg(c.id ORDER BY v.idx)
 INTO u,p,f
 FROM (VALUES (1,'selyakate676+photogentest1@gmail.com','RECOVERY-TEST-1'),(2,'selyakate676+photogentest2@gmail.com','RECOVERY-TEST-2')) v(idx,email,name)
 JOIN auth.users a ON a.email=v.email
 JOIN public.personas b ON b.user_id=a.id AND b.name=v.name
 JOIN public.persona_photos c ON c.persona_id=b.id;
 ASSERT cardinality(u)=2 AND u[1]<>u[2] AND p[1]<>p[2] AND f[1]<>f[2], 'AMBIGUOUS_TEST_FIXTURES';
 FOR i IN 1..2 LOOP
  j:=3-i;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',u[i],'role','authenticated')::text,true);
  PERFORM set_config('request.jwt.claim.sub',u[i]::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF current_user<>'authenticated' OR auth.uid() IS DISTINCT FROM u[i] OR (current_setting('request.jwt.claims')::jsonb->>'role') IS DISTINCT FROM 'authenticated'
     OR (current_setting('request.jwt.claims')::jsonb->>'sub') IS DISTINCT FROM u[i]::text
  THEN RAISE EXCEPTION 'WRONG_TEST_ROLE_OR_CLAIMS'; END IF;
  SELECT count(*) INTO n FROM public.personas WHERE id=p[i];
  ASSERT n=1,'OWN_PERSONA_NOT_VISIBLE';
  SELECT count(*) INTO n FROM public.persona_photos WHERE id=f[i] AND persona_id=p[i];
  ASSERT n=1,'OWN_PHOTO_NOT_VISIBLE';
  FOREACH operation IN ARRAY ARRAY['persona_update','photo_update','persona_delete','photo_delete','rpc_persona_delete','rpc_photo_delete','rpc_photo_reorder'] LOOP
   denial:='ZERO_ROWS';
   BEGIN
    CASE operation
     WHEN 'persona_update' THEN UPDATE public.personas SET name=name WHERE id=p[j]; GET DIAGNOSTICS n=ROW_COUNT;
     WHEN 'photo_update' THEN UPDATE public.persona_photos SET sort_order=sort_order WHERE id=f[j]; GET DIAGNOSTICS n=ROW_COUNT;
     WHEN 'persona_delete' THEN DELETE FROM public.personas WHERE id=p[j]; GET DIAGNOSTICS n=ROW_COUNT;
     WHEN 'photo_delete' THEN DELETE FROM public.persona_photos WHERE id=f[j]; GET DIAGNOSTICS n=ROW_COUNT;
     WHEN 'rpc_persona_delete' THEN PERFORM public.delete_persona(p[j]); n:=1;
     WHEN 'rpc_photo_delete' THEN PERFORM public.delete_persona_photo(p[j],f[j]); n:=1;
     WHEN 'rpc_photo_reorder' THEN PERFORM public.reorder_persona_photos(p[j],ARRAY[f[j]]); n:=1;
    END CASE;
    ASSERT n=0,'FOREIGN_MUTATION_NOT_BLOCKED';
   EXCEPTION WHEN insufficient_privilege OR no_data_found THEN denial:=SQLSTATE;
   END;
   results:=results || jsonb_build_array(jsonb_build_object('direction',i,'operation',operation,'result','PASS','denial',denial));
  END LOOP;
  EXECUTE 'SET LOCAL ROLE postgres';
 END LOOP;
 ASSERT jsonb_array_length(results)=14,'INCOMPLETE_RESULTS';
 PERFORM set_config('recovery.foreign_mutation_results',results::text,true);
END $test$;
SELECT jsonb_build_object('test_role','authenticated','checks',14,
 'results',current_setting('recovery.foreign_mutation_results')::jsonb,
 'rollback_required',true) AS rollback_test_json;
ROLLBACK;
