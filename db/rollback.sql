-- Only with the application stopped. Preserve all relational data and the original snapshot.
BEGIN;
SET LOCAL lock_timeout='5s';
SELECT pg_advisory_xact_lock(821904372);
CREATE TABLE public.project_state_recovery (
 id text PRIMARY KEY, state jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.project_state_recovery SELECT * FROM public.project_state;
DO $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.project_state_recovery WHERE id='primary') THEN
   RAISE EXCEPTION 'No current state';
 END IF;
END $$;
ALTER VIEW public.project_state RENAME TO project_state_relational;
ALTER TABLE public.project_state_recovery RENAME TO project_state;
ALTER TABLE public.correcao_saldo DROP CONSTRAINT correcao_coerente;
ALTER SCHEMA manati RENAME TO manati_arquivado;
COMMIT;
