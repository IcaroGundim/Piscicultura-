-- Run once via psql -X -v ON_ERROR_STOP=1. Snapshot equality gates COMMIT.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
CREATE SCHEMA manati;
SET LOCAL search_path = manati, public;
CREATE TABLE IF NOT EXISTS public.project_state (
 id text PRIMARY KEY, state jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
LOCK TABLE public.project_state IN ACCESS EXCLUSIVE MODE;
ALTER TABLE public.project_state SET SCHEMA manati;
ALTER TABLE manati.project_state RENAME TO legacy_snapshot;

CREATE TABLE unidades (local text PRIMARY KEY CHECK (local IN ('acre','rondonia')));
INSERT INTO unidades VALUES ('acre'), ('rondonia');
CREATE TABLE projeto (
 id text PRIMARY KEY CHECK (id='primary'), local text NOT NULL REFERENCES unidades,
 updated_at timestamptz NOT NULL
);
CREATE DOMAIN fase AS text CHECK (VALUE IN ('bercario','recria','engorda','vazio'));
CREATE DOMAIN positivo AS numeric CHECK (VALUE >= 0 AND VALUE < 'Infinity'::numeric);
CREATE TABLE cores (
 phase fase PRIMARY KEY, cor text NOT NULL CHECK (cor ~ '^#[0-9a-fA-F]{3,8}$')
);
CREATE TABLE premissas (
 local text PRIMARY KEY REFERENCES unidades,
 producao_anual positivo NOT NULL, conversao_alimentar positivo NOT NULL,
 ciclos_ano positivo NOT NULL, preco_venda positivo NOT NULL,
 peso_final_engorda positivo NOT NULL, peso_transfer_recria positivo NOT NULL,
 peso_transfer_bercario positivo NOT NULL, periodo_engorda positivo NOT NULL, periodo_recria positivo NOT NULL
);
-- NULL ordem retains the identity of removed tanks referenced in the ledger.
CREATE TABLE tanques (
 local text REFERENCES unidades, id integer CHECK(id>0), ordem integer,
 phase fase NOT NULL, area_m2 positivo NOT NULL, area_ha positivo NOT NULL, subfase varchar(200),
 PRIMARY KEY(local,id), UNIQUE(local,id,phase)
);
CREATE TABLE lotes (
 local text, "tankId" integer, phase fase NOT NULL CHECK(phase<>'vazio'), ordem integer NOT NULL,
 nome varchar(200), modulo varchar(200), qtd_peixes integer NOT NULL CHECK(qtd_peixes>=0),
 peso_entrada_kg positivo NOT NULL, peso_ganhar_kg positivo NOT NULL, racao_periodo_kg positivo NOT NULL,
 peso_total_kg positivo NOT NULL, densidade_kg_m2 positivo NOT NULL,
 racao_dia_sc positivo NOT NULL, racao_mes_sc positivo NOT NULL, racao_total_sc positivo NOT NULL,
 periodo_meses positivo, peso_transferencia_kg positivo, conversao_alimentar positivo, peso_final_kg_peixe positivo,
 PRIMARY KEY(local,"tankId"),
 FOREIGN KEY(local,"tankId",phase) REFERENCES tanques(local,id,phase) DEFERRABLE INITIALLY DEFERRED,
 CHECK ((phase='bercario')=(nome IS NOT NULL) AND
        (phase='engorda')=(modulo IS NOT NULL) AND
        (phase='engorda')=(conversao_alimentar IS NOT NULL) AND
        (phase='engorda')=(peso_final_kg_peixe IS NOT NULL) AND
        (phase<>'engorda')=(peso_transferencia_kg IS NOT NULL) AND
        (phase<>'bercario')=(periodo_meses IS NOT NULL))
);
CREATE TABLE custos (
 local text REFERENCES unidades, id text CHECK(length(id)>0), ordem integer NOT NULL,
 ano integer NOT NULL CHECK(ano BETWEEN 1900 AND 3000), mes integer NOT NULL CHECK(mes BETWEEN 1 AND 12),
 categoria text NOT NULL CHECK(categoria IN ('racao','ferramentas','sal_grosso','cal','mao_obra','outras')),
 quantidade positivo NOT NULL, "precoUnitario" positivo NOT NULL, descricao varchar(200),
 PRIMARY KEY(local,id)
);
CREATE TABLE receitas (
 local text REFERENCES unidades, id text CHECK(length(id)>0), ordem integer NOT NULL,
 ano integer NOT NULL CHECK(ano BETWEEN 1900 AND 3000), mes integer NOT NULL CHECK(mes BETWEEN 1 AND 12),
 categoria text NOT NULL CHECK(categoria IN ('venda_peixe','venda_processados','outras_receitas')),
 quantidade positivo NOT NULL, "precoUnitario" positivo NOT NULL, descricao varchar(200),
 PRIMARY KEY(local,id)
);
CREATE TABLE movimentacoes (
 local text, id text CHECK(length(id)>0), ordem integer NOT NULL,
 "tankId" integer NOT NULL, tipo text NOT NULL CHECK(tipo IN ('povoamento','venda','transferencia','ajuste')),
 direcao text NOT NULL CHECK(direcao IN ('entrada','saida')),
 quantidade integer NOT NULL CHECK(quantidade>0),
 ano integer NOT NULL CHECK(ano BETWEEN 1900 AND 3000), mes integer NOT NULL CHECK(mes BETWEEN 1 AND 12),
 "faseTanque" fase, "tankDestino" integer, "faseDestino" fase, "lancamentoId" text, descricao varchar(200),
 PRIMARY KEY(local,id),
 FOREIGN KEY(local,"tankId") REFERENCES tanques(local,id),
 FOREIGN KEY(local,"tankDestino") REFERENCES tanques(local,id),
 FOREIGN KEY(local,"lancamentoId") REFERENCES receitas(local,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK ("tankDestino" IS NULL OR "tankDestino"<>"tankId"),
 CHECK ("lancamentoId" IS NULL OR (tipo='venda' AND direcao='saida'))
);
CREATE INDEX mov_tanque ON movimentacoes(local,"tankId",ano,mes);
CREATE INDEX mov_receita ON movimentacoes(local,"lancamentoId") WHERE "lancamentoId" IS NOT NULL;
CREATE INDEX custos_periodo ON custos(local,ano,mes,categoria);
CREATE INDEX receitas_periodo ON receitas(local,ano,mes,categoria);

CREATE TABLE IF NOT EXISTS public.correcao_saldo (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), location text NOT NULL, tank_id integer NOT NULL,
 direcao text NOT NULL, quantidade integer NOT NULL, saldo_antes integer NOT NULL, saldo_depois integer NOT NULL,
 ano integer NOT NULL, mes integer NOT NULL, descricao text, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.correcao_saldo ADD CONSTRAINT correcao_coerente CHECK (
 mes BETWEEN 1 AND 12 AND ano BETWEEN 1900 AND 3000 AND quantidade>0 AND
 saldo_antes>=0 AND saldo_depois>=0 AND direcao IN ('entrada','saida') AND
 saldo_depois-saldo_antes=CASE WHEN direcao='entrada' THEN quantidade ELSE -quantidade END
);
CREATE INDEX IF NOT EXISTS correcao_saldo_created_idx ON public.correcao_saldo(created_at DESC);

CREATE VIEW lancamentos AS
 SELECT c.*, 'custo'::text AS tipo FROM custos c UNION ALL
 SELECT r.*, 'receita'::text AS tipo FROM receitas r;

CREATE FUNCTION ler_lotes(unidade text, etapa fase) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=manati,pg_catalog AS $$
 SELECT coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(l)-'local'-'ordem'-'phase') ORDER BY ordem),'[]')
 FROM lotes l WHERE local=unidade AND phase=etapa
$$;

CREATE VIEW locais AS
SELECT u.local, jsonb_build_object(
 'premissas',to_jsonb(p)-'local',
 'tanks',coalesce((SELECT jsonb_agg(jsonb_strip_nulls(to_jsonb(t)-'local'-'ordem') ORDER BY ordem)
    FROM tanques t WHERE t.local=u.local AND ordem IS NOT NULL),'[]'),
 'bercarioLotes',ler_lotes(u.local,'bercario'),
 'recriaLotes',ler_lotes(u.local,'recria'),
 'engordaLotes',ler_lotes(u.local,'engorda'),
 'custos',jsonb_build_object('lancamentos',coalesce((SELECT jsonb_agg(
    jsonb_strip_nulls(to_jsonb(c)-'local'-'ordem') ORDER BY ordem) FROM lancamentos c WHERE c.local=u.local),'[]')),
 'movimentacoes',coalesce((SELECT jsonb_agg(jsonb_strip_nulls(to_jsonb(m)-'local'-'ordem') ORDER BY ordem)
    FROM movimentacoes m WHERE m.local=u.local),'[]')
) AS dados FROM unidades u JOIN premissas p USING(local);

-- Compatibility projection only. No live JSON document is stored.
CREATE VIEW public.project_state AS
 SELECT id, jsonb_build_object('activeLocation',local,
 'phaseColors',(SELECT jsonb_object_agg(phase,cor) FROM cores),
 'locations',(SELECT jsonb_object_agg(l.local,dados) FROM locais l)) AS state, updated_at
 FROM projeto;

CREATE FUNCTION salvar(payload jsonb, esperado timestamptz, registrar boolean DEFAULT true)
RETURNS timestamptz LANGUAGE plpgsql SET search_path=manati,pg_catalog AS $$
DECLARE
 versao timestamptz;
 anterior jsonb;
 unidade text;
 dados jsonb;
 antes jsonb;
BEGIN
 -- Serialize initialization and concurrent saves, including writes from legacy clients.
 PERFORM pg_advisory_xact_lock(821904372);
 SELECT updated_at INTO versao FROM projeto WHERE id='primary' FOR UPDATE;
 IF versao IS DISTINCT FROM esperado THEN RETURN NULL; END IF;
 SELECT state INTO anterior FROM public.project_state WHERE id='primary';
 versao := greatest(date_trunc('milliseconds',clock_timestamp()),versao + interval '1 millisecond');
 INSERT INTO projeto VALUES ('primary',payload->>'activeLocation',versao)
 ON CONFLICT(id) DO UPDATE SET local=excluded.local,updated_at=excluded.updated_at;
 IF payload->'phaseColors' IS DISTINCT FROM anterior->'phaseColors' THEN
   INSERT INTO cores SELECT key,value FROM jsonb_each_text(payload->'phaseColors')
   ON CONFLICT(phase) DO UPDATE SET cor=excluded.cor;
 END IF;
 FOR unidade IN SELECT local FROM unidades LOOP
   dados := payload->'locations'->unidade;
   antes := anterior->'locations'->unidade;
   IF dados IS NULL THEN RAISE EXCEPTION 'Missing location' USING ERRCODE='23514'; END IF;
   IF dados=antes THEN CONTINUE; END IF;
   IF dados->'premissas' IS DISTINCT FROM antes->'premissas' THEN
     DELETE FROM premissas WHERE local=unidade;
     INSERT INTO premissas SELECT * FROM jsonb_populate_record(NULL::premissas,
         dados->'premissas'||jsonb_build_object('local',unidade));
   END IF;
   IF dados->'tanks' IS DISTINCT FROM antes->'tanks' THEN
     UPDATE tanques t SET ordem=NULL WHERE local=unidade AND ordem IS NOT NULL AND NOT EXISTS
       (SELECT 1 FROM jsonb_array_elements(dados->'tanks') x WHERE (x->>'id')::int=t.id);
     INSERT INTO tanques
       SELECT r.* FROM jsonb_array_elements(dados->'tanks') WITH ORDINALITY a(x,n),
       jsonb_populate_record(NULL::tanques,x||jsonb_build_object('local',unidade,'ordem',n)) r
     ON CONFLICT(local,id) DO UPDATE SET ordem=excluded.ordem,phase=excluded.phase,
       area_m2=excluded.area_m2,area_ha=excluded.area_ha,subfase=excluded.subfase;
   END IF;
   IF dados-'tanks'-'custos'-'premissas'-'movimentacoes' IS DISTINCT FROM
      antes-'tanks'-'custos'-'premissas'-'movimentacoes' THEN
     DELETE FROM lotes WHERE local=unidade;
     INSERT INTO lotes
       SELECT r.* FROM unnest(ARRAY['bercario','recria','engorda']) f,
       jsonb_array_elements(dados->(f||'Lotes')) WITH ORDINALITY a(x,n),
       jsonb_populate_record(NULL::lotes,x||jsonb_build_object('local',unidade,'ordem',n,'phase',f)) r;
   END IF;
   IF EXISTS (SELECT FROM lotes l JOIN tanques t ON t.local=l.local AND t.id=l."tankId"
        WHERE l.local=unidade AND t.ordem IS NULL) THEN
     RAISE EXCEPTION 'Lot without active tank' USING ERRCODE='23514';
   END IF;
   IF dados->'custos' IS DISTINCT FROM antes->'custos' THEN
     DELETE FROM custos c WHERE local=unidade AND NOT EXISTS
       (SELECT 1 FROM jsonb_array_elements(dados#>'{custos,lancamentos}') x WHERE x->>'id'=c.id AND x->>'tipo'='custo');
     DELETE FROM receitas r WHERE local=unidade AND NOT EXISTS
       (SELECT 1 FROM jsonb_array_elements(dados#>'{custos,lancamentos}') x WHERE x->>'id'=r.id AND x->>'tipo'='receita');
     INSERT INTO custos
       SELECT r.* FROM jsonb_array_elements(dados#>'{custos,lancamentos}') WITH ORDINALITY a(x,n),
       jsonb_populate_record(NULL::custos,x||jsonb_build_object('local',unidade,'ordem',n)) r
       WHERE x->>'tipo'='custo'
     ON CONFLICT(local,id) DO UPDATE SET ordem=excluded.ordem,ano=excluded.ano,mes=excluded.mes,
       categoria=excluded.categoria,quantidade=excluded.quantidade,"precoUnitario"=excluded."precoUnitario",
       descricao=excluded.descricao WHERE custos.* IS DISTINCT FROM excluded.*;
     INSERT INTO receitas
       SELECT r.* FROM jsonb_array_elements(dados#>'{custos,lancamentos}') WITH ORDINALITY a(x,n),
       jsonb_populate_record(NULL::receitas,x||jsonb_build_object('local',unidade,'ordem',n)) r
       WHERE x->>'tipo'='receita'
     ON CONFLICT(local,id) DO UPDATE SET ordem=excluded.ordem,ano=excluded.ano,mes=excluded.mes,
       categoria=excluded.categoria,quantidade=excluded.quantidade,"precoUnitario"=excluded."precoUnitario",
       descricao=excluded.descricao WHERE receitas.* IS DISTINCT FROM excluded.*;
     IF EXISTS(SELECT id FROM lancamentos WHERE local=unidade GROUP BY id HAVING count(*)>1)
       THEN RAISE EXCEPTION 'Duplicate entry' USING ERRCODE='23505'; END IF;
   END IF;
   IF dados->'movimentacoes' IS DISTINCT FROM antes->'movimentacoes' THEN
     IF registrar AND anterior IS NOT NULL THEN
       WITH livro AS (
         SELECT r.*,sum(CASE direcao WHEN 'entrada' THEN quantidade ELSE -quantidade END)
           OVER (PARTITION BY "tankId" ORDER BY ordem) AS saldo
         FROM jsonb_array_elements(dados->'movimentacoes') WITH ORDINALITY a(x,n),
          jsonb_populate_record(NULL::movimentacoes,x||jsonb_build_object('local',unidade,'ordem',n)) r
       )
       INSERT INTO public.correcao_saldo(location,tank_id,direcao,quantidade,saldo_antes,saldo_depois,ano,mes,descricao)
       SELECT unidade,"tankId",direcao,quantidade,
          saldo-CASE direcao WHEN 'entrada' THEN quantidade ELSE -quantidade END,saldo,ano,mes,descricao
       FROM livro l WHERE tipo='ajuste' AND NOT EXISTS
          (SELECT 1 FROM movimentacoes m WHERE m.local=unidade AND m.id=l.id);
     END IF;
     DELETE FROM movimentacoes m WHERE m.local=unidade AND NOT EXISTS
       (SELECT 1 FROM jsonb_array_elements(dados->'movimentacoes') x WHERE x->>'id'=m.id);
     INSERT INTO movimentacoes AS m
       SELECT r.* FROM jsonb_array_elements(dados->'movimentacoes') WITH ORDINALITY a(x,n),
       jsonb_populate_record(NULL::movimentacoes,x||jsonb_build_object('local',unidade,'ordem',n)) r
     ON CONFLICT(local,id) DO UPDATE SET ordem=excluded.ordem
       WHERE m.ordem<>excluded.ordem;
   END IF;
 END LOOP;
 IF (SELECT state FROM public.project_state WHERE id='primary') IS DISTINCT FROM payload THEN
   RAISE EXCEPTION 'Snapshot did not round-trip' USING ERRCODE='23514';
 END IF;
 RETURN versao;
END $$;

CREATE FUNCTION atualizar_compat() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.updated_at := manati.salvar(NEW.state,OLD.updated_at,false);
 IF NEW.updated_at IS NULL THEN RETURN NULL; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER atualizar INSTEAD OF UPDATE ON public.project_state
 FOR EACH ROW EXECUTE FUNCTION atualizar_compat();

DO $$
DECLARE origem manati.legacy_snapshot%ROWTYPE;
BEGIN
 SELECT * INTO origem FROM manati.legacy_snapshot WHERE id='primary';
 IF FOUND THEN
   PERFORM manati.salvar(origem.state,NULL,false);
   UPDATE manati.projeto SET updated_at=date_trunc('milliseconds',origem.updated_at);
 END IF;
 IF EXISTS (SELECT id,state FROM manati.legacy_snapshot EXCEPT SELECT id,state FROM public.project_state)
 THEN RAISE EXCEPTION 'Migration mismatch'; END IF;
END $$;
COMMIT;
