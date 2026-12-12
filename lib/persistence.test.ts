import { describe, it, expect } from 'vitest';
import { normalizeCorrecaoInput } from './correcoesHistory';
import { createDefaultProjectState, normalizeProjectState } from './projectState';
import { isDeepStrictEqual } from 'node:util';

describe('persistência relacional', () => {
  it('aceita o estado inicial sem descartar campos', () => {
    const snapshot = JSON.parse(JSON.stringify(createDefaultProjectState()));
    expect(isDeepStrictEqual(normalizeProjectState(snapshot), snapshot)).toBe(true);
  });
  it('rejeita correções que não reconciliam o saldo', () => {
    const input = {
      location: 'acre',
      tankId: 1,
      ano: 2026,
      mes: 1,
      saldoAntes: 100,
      saldoDepois: 90,
      direcao: 'saida',
      quantidade: 10,
    };
    expect(normalizeCorrecaoInput(input)).toEqual(input);
    expect(normalizeCorrecaoInput({ ...input, quantidade: 9 })).toBeNull();
    expect(normalizeCorrecaoInput({ ...input, direcao: 'entrada' })).toBeNull();
  });
});
