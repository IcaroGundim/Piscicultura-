BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = manati, pg_catalog;

ALTER TABLE custos ADD COLUMN "responsavelPagamento" varchar(100)
  CHECK (length(btrim("responsavelPagamento")) > 0);

-- Preserve a ordem das colunas já usadas pela projeção de public.project_state.
CREATE OR REPLACE VIEW lancamentos AS
 SELECT local, id, ordem, ano, mes, categoria, quantidade, "precoUnitario", descricao,
        'custo'::text AS tipo, "responsavelPagamento" FROM custos
 UNION ALL
 SELECT r.*, 'receita'::text AS tipo, NULL::varchar(100) FROM receitas r;

-- jsonb_populate_record já lê a nova coluna. Inclua-a também na edição.
DO $$
DECLARE
  original text := pg_get_functiondef('manati.salvar(jsonb,timestamptz,boolean)'::regprocedure);
  atualizado text := replace(original, 'descricao=excluded.descricao WHERE custos.*',
    '"responsavelPagamento"=excluded."responsavelPagamento", descricao=excluded.descricao WHERE custos.*');
BEGIN
  IF atualizado = original THEN
    RAISE EXCEPTION 'Definição inesperada de manati.salvar. Verifique a migração 001.';
  END IF;
  EXECUTE atualizado;
END $$;
COMMIT;
