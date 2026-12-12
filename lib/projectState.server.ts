import { isDeepStrictEqual } from 'node:util';
import { neon } from '@neondatabase/serverless';
import {
  createDefaultProjectState,
  normalizeProjectState,
  type ProjectStateSnapshot,
} from './projectState';

const STATE_ID = 'primary';

export type ProjectStateResponse = ProjectStateSnapshot & { updatedAt: string | null };

/**
 * Lançado quando a gravação falha na trava otimista: o estado no banco foi
 * alterado por outro cliente desde o último carregamento. Carrega o estado
 * mais recente do servidor para que o cliente possa reconciliar.
 */
export class ProjectStateConflictError extends Error {
  readonly latest: ProjectStateResponse;
  constructor(latest: ProjectStateResponse) {
    super('Project state was modified by another client');
    this.name = 'ProjectStateConflictError';
    this.latest = latest;
  }
}

function readState(value: ProjectStateSnapshot) {
  const state = normalizeProjectState(value);
  if (!isDeepStrictEqual(state, value))
    throw new Error('Estado persistido incompatível com o modelo atual.');
  return state;
}

function timestamp(value: Date | string): string {
  return new Date(value).toISOString();
}

export async function getProjectState(): Promise<ProjectStateResponse> {
  const url = process.env.DATABASE_URL;
  if (!url) return { ...createDefaultProjectState(), updatedAt: null };
  const sql = neon(url);
  const [row] = await sql`SELECT state,updated_at FROM public.project_state WHERE id=${STATE_ID}`;
  if (row) return { ...readState(row.state), updatedAt: timestamp(row.updated_at) };
  // Only an empty, migrated database may be initialized without a version.
  const initial = createDefaultProjectState();
  const [created] =
    await sql`SELECT manati.salvar(${JSON.stringify(initial)}::jsonb,NULL,false) AS version`;
  if (created.version) return { ...initial, updatedAt: timestamp(created.version) };
  const [current] =
    await sql`SELECT state,updated_at FROM public.project_state WHERE id=${STATE_ID}`;
  if (!current) throw new Error('Missing project after initialization');
  return { ...readState(current.state), updatedAt: timestamp(current.updated_at) };
}

export async function saveProjectState(
  snapshot: ProjectStateSnapshot,
  expectedUpdatedAt: string | null
): Promise<ProjectStateResponse> {
  const url = process.env.DATABASE_URL;
  if (!url) return { ...snapshot, updatedAt: null };
  if (!expectedUpdatedAt) throw new ProjectStateConflictError(await getProjectState());
  const sql = neon(url);
  const [saved] =
    await sql`SELECT manati.salvar(${JSON.stringify(snapshot)}::jsonb,${expectedUpdatedAt}::timestamptz) AS version`;
  if (!saved.version) throw new ProjectStateConflictError(await getProjectState());
  return { ...snapshot, updatedAt: timestamp(saved.version) };
}
