-- Test in an isolated database. All mutations are rolled back.
BEGIN;
SET LOCAL search_path=manati,public;
DO $$
DECLARE s jsonb; v timestamptz; v2 timestamptz; n integer;
BEGIN
 SELECT state,updated_at INTO STRICT s,v FROM public.project_state;
 IF s IS DISTINCT FROM (SELECT state FROM legacy_snapshot) THEN RAISE EXCEPTION 'Snapshot mismatch'; END IF;
 SELECT count(*) INTO n FROM public.correcao_saldo;
 s := jsonb_insert(s,'{locations,acre,tanks,0}','{"id":99001,"area_m2":1000,"area_ha":0.1,"phase":"recria"}');
 s := jsonb_insert(s,'{locations,acre,custos,lancamentos,0}',
 '{"id":"sale-test","ano":2026,"mes":1,"tipo":"receita","categoria":"venda_peixe","quantidade":2,"precoUnitario":15.75}');
 s := jsonb_set(s,'{locations,acre,movimentacoes}',s#>'{locations,acre,movimentacoes}' ||
 '[{"id":"adj-test","tankId":99001,"tipo":"ajuste","direcao":"entrada","quantidade":10,"mes":1,"ano":2026},
   {"id":"out-test","tankId":99001,"tipo":"venda","direcao":"saida","quantidade":2,"mes":1,"ano":2026,"lancamentoId":"sale-test"}]');
 v2:=salvar(s,v);
 IF v2 IS NULL OR v2<=v OR salvar(s,v) IS NOT NULL OR salvar(s,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Version conflict'; END IF;
 IF (SELECT count(*) FROM public.correcao_saldo)<>n+1 OR NOT EXISTS(SELECT 1 FROM receitas WHERE id='sale-test' AND quantidade*"precoUnitario"=31.50)
 THEN RAISE EXCEPTION 'Missing correction or sale'; END IF;
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
   PERFORM salvar(jsonb_set(s,'{locations,acre,custos,lancamentos,0,mes}','13'),v2);
   RAISE EXCEPTION 'Invalid month accepted';
 EXCEPTION WHEN check_violation OR foreign_key_violation THEN NULL; END;
 BEGIN
   PERFORM salvar(s#-'{locations,acre,custos,lancamentos,0}',v2);
   RAISE EXCEPTION 'Orphan accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 IF (SELECT state FROM public.project_state)<>s OR (SELECT updated_at FROM projeto)<>v2 THEN RAISE EXCEPTION 'Partial write'; END IF;
 UPDATE public.project_state SET state=jsonb_set(state,'{activeLocation}','"acre"') WHERE id='primary';
 IF (SELECT local FROM projeto)<>'acre' THEN RAISE EXCEPTION 'Legacy write'; END IF;
END $$;
ROLLBACK;
