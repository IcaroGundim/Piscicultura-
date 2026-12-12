import { isDeepStrictEqual } from 'node:util';
import { NextResponse } from 'next/server';
import {
  getProjectState,
  saveProjectState,
  ProjectStateConflictError,
} from '@/lib/projectState.server';
import { normalizeProjectState, type ProjectStateSnapshot } from '@/lib/projectState';

export const dynamic = 'force-dynamic';

// Bound the decoded stream, including compressed snapshots.
const MAX_BODY_BYTES = 64 * 1024 * 1024;

export async function GET() {
  try {
    const state = await getProjectState();
    return NextResponse.json(state);
  } catch (error) {
    console.error('Erro ao carregar estado do projeto:', error);
    return NextResponse.json({ error: 'Failed to load project state' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // Rejeita cedo se o Content-Length declarado exceder o limite.
  const declaredLength = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }

  let rawBody: string;
  try {
    if (!request.body) return NextResponse.json({ error: 'Missing body' }, { status: 400 });
    const stream =
      request.headers.get('content-encoding') === 'gzip'
        ? request.body.pipeThrough(new DecompressionStream('gzip'))
        : request.body;
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    rawBody = '';
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        void reader.cancel();
        return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
      }
      rawBody += decoder.decode(value, { stream: true });
    }
    rawBody += decoder.decode();
  } catch {
    return NextResponse.json({ error: 'Invalid project state payload' }, { status: 400 });
  }

  let payload: Partial<ProjectStateSnapshot>;
  try {
    payload = JSON.parse(rawBody) as Partial<ProjectStateSnapshot>;
  } catch {
    return NextResponse.json({ error: 'Invalid project state payload' }, { status: 400 });
  }

  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ error: 'Invalid project state payload' }, { status: 400 });
  }

  const expectedUpdatedAt = request.headers.get('x-expected-updated-at');

  if (process.env.DATABASE_URL && !expectedUpdatedAt)
    return NextResponse.json({ error: 'Versão obrigatória' }, { status: 428 });
  if (expectedUpdatedAt && !Number.isFinite(Date.parse(expectedUpdatedAt)))
    return NextResponse.json({ error: 'Versão inválida' }, { status: 400 });
  try {
    const normalized = normalizeProjectState(payload);
    if (!isDeepStrictEqual(payload, normalized))
      return NextResponse.json({ error: 'Estado incompleto ou inválido' }, { status: 422 });
    const savedState = await saveProjectState(normalized, expectedUpdatedAt);
    return NextResponse.json(
      request.headers.get('prefer') === 'return=minimal'
        ? { updatedAt: savedState.updatedAt }
        : savedState
    );
  } catch (error) {
    if (error instanceof ProjectStateConflictError) {
      return NextResponse.json(
        { error: 'Project state was modified by another client', latest: error.latest },
        { status: 409 }
      );
    }
    const code = (error as { code?: string })?.code;
    if (code && /^(22|23)/.test(code))
      return NextResponse.json({ error: 'Dados inconsistentes' }, { status: 422 });
    console.error('Falha na persistência', code);
    return NextResponse.json({ error: 'Failed to save project state' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  return POST(request);
}
