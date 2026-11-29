-- DO NOT RUN before current preflight is reviewed and mutation-test approval is given.
-- Replace the two email placeholders with ONLY the agreed existing test accounts.
BEGIN;
SET LOCAL statement_timeout='30s';
SET LOCAL plpgsql.check_asserts=on;
SELECT set_config('recovery.test1_email', 'REPLACE_WITH_TEST1_EMAIL', true);
SELECT set_config('recovery.test2_email', 'REPLACE_WITH_TEST2_EMAIL', true);
DO $test$
DECLARE
 u uuid[]; p uuid[]; f uuid[]; i int; j int; n int; operation text;
BEGIN
 IF current_setting('plpgsql.check_asserts') <> 'on' THEN RAISE EXCEPTION 'ASSERTIONS_DISABLED'; END IF;
 SELECT array_agg(a.id ORDER BY v.idx),array_agg(b.id ORDER BY v.idx),array_agg(c.id ORDER BY v.idx)
 INTO u,p,f
 FROM (VALUES (1,current_setting('recovery.test1_email'),'RECOVERY-TEST-1'),(2,current_setting('recovery.test2_email'),'RECOVERY-TEST-2')) v(idx,email,name)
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
  IF current_user<>'authenticated' OR auth.uid() IS DISTINCT FROM u[i] OR auth.role()<>'authenticated'
     OR (current_setting('request.jwt.claims')::jsonb->>'sub') IS DISTINCT FROM u[i]::text
  THEN RAISE EXCEPTION 'WRONG_TEST_ROLE_OR_CLAIMS'; END IF;
  SELECT count(*) INTO n FROM public.personas WHERE id=p[i];
  ASSERT n=1,'OWN_PERSONA_NOT_VISIBLE';
  FOREACH operation IN ARRAY ARRAY['persona_update','photo_update','persona_delete','photo_delete','rpc_persona_delete','rpc_photo_delete','rpc_photo_reorder'] LOOP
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
   EXCEPTION WHEN insufficient_privilege OR no_data_found THEN NULL;
   END;
   RAISE NOTICE 'PASS direction % operation %', i, operation;
  END LOOP;
  EXECUTE 'RESET ROLE';
 END LOOP;
END $test$;
ROLLBACK;
