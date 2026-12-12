import { it, expect } from 'vitest';
import { createProjectStore } from './store';
import {
  createDefaultProjectState,
  normalizeProjectState,
  selectPersistedProjectState,
} from './projectState';
import { saldoDoTanque } from './movimentacoes';
import { parseAmount } from './lancamentos';

function setup() {
  const store = createProjectStore(createDefaultProjectState());
  const get = store.getState;
  const saldo = (id: number) => saldoDoTanque(id, get().activeMovimentacoes);
  const venda = (qtdPeixes: number) =>
    get().addLancamento(
      {
        ano: 2026,
        mes: 4,
        tipo: 'receita',
        categoria: 'venda_peixe',
        quantidade: 12,
        precoUnitario: 10,
      },
      { tankId: 3, qtdPeixes }
    );
  return { get, saldo, venda };
}
it('encerra o saldo sem apagar o histórico e inicia um novo ciclo', () => {
  const { get, saldo } = setup();
  const original = saldo(1);
  expect(original).toBeGreaterThan(0);
  get().updateTankPhase(1, 'vazio');
  expect(saldo(1)).toBe(0);
  expect(get().activeMovimentacoes.at(-1)).toMatchObject({
    tipo: 'ajuste',
    quantidade: original,
    direcao: 'saida',
  });
  get().updateTankPhase(1, 'recria');
  get().transferirPeixes({
    origemTankId: 9,
    destinoTankId: 1,
    quantidade: 100,
    faseDestino: 'recria',
    ano: 2026,
    mes: 3,
  });
  expect(saldo(1)).toBe(100);
  expect(get().activeRecriaLotes.find((l) => l.tankId === 1)).toMatchObject({
    qtd_peixes: 100,
    peso_entrada_kg: 10,
  });
});
it('inicializa engorda vazia, transfere peso e calcula a primeira estimativa', () => {
  const { get, saldo } = setup();
  const origem = saldo(2);
  get().addTank({ id: 18, phase: 'engorda', area_m2: 1000, area_ha: 0.1 });
  get().addEngordaLote({
    ...get().activeEngordaLotes[0],
    tankId: 18,
    qtd_peixes: 0,
    peso_entrada_kg: 0,
    racao_periodo_kg: 0,
    racao_mes_sc: 0,
    racao_dia_sc: 0,
    racao_total_sc: 0,
    conversao_alimentar: 2,
    peso_final_kg_peixe: 2.5,
  });
  get().transferirPeixes({
    origemTankId: 2,
    destinoTankId: 18,
    quantidade: 100,
    faseDestino: 'engorda',
    ano: 2026,
    mes: 3,
  });
  expect(saldo(2)).toBe(origem - 100);
  expect(get().activeEngordaLotes.at(-1)).toMatchObject({
    qtd_peixes: 100,
    peso_entrada_kg: 70,
    peso_ganhar_kg: 180,
    conversao_alimentar: 2,
    racao_periodo_kg: 360,
  });
});
it('soma massas de entrada sem substituir o peso dos peixes antigos', () => {
  const { get } = setup();
  get().updateBercarioLote(9, { peso_transferencia_kg: 0.12 });
  get().transferirPeixes({
    origemTankId: 9,
    destinoTankId: 1,
    quantidade: 100,
    faseDestino: 'recria',
    ano: 2026,
    mes: 3,
  });
  expect(get().activeRecriaLotes.find((l) => l.tankId === 1)?.peso_entrada_kg).toBe(332);
});
it('recusa venda acima do saldo sem gerar receita nem saída parcial', () => {
  const { get, saldo, venda } = setup();
  const before = get();
  venda(saldo(3) + 1);
  expect(get().activeCustos).toEqual(before.activeCustos);
  expect(get().activeMovimentacoes).toEqual(before.activeMovimentacoes);
});
it('mantém venda e saída sincronizadas após editar, recusa reclassificação e desfaz uma vez', () => {
  const { get, saldo, venda } = setup();
  const before = saldo(3);
  venda(10);
  const id = get().activeCustos.lancamentos.at(-1)!.id;
  get().updateLancamento(id, { mes: 5, ano: 2027, descricao: 'editado' });
  get().updateLancamento(id, { categoria: 'outras_receitas' });
  expect(get().activeCustos.lancamentos.at(-1)?.categoria).toBe('venda_peixe');
  expect(get().activeMovimentacoes.filter((m) => m.lancamentoId === id)).toMatchObject([
    { mes: 5, ano: 2027, descricao: 'editado', quantidade: 10 },
  ]);
  expect(saldo(3)).toBe(before - 10);
  const snapshot = JSON.parse(JSON.stringify(selectPersistedProjectState(get())));
  expect(normalizeProjectState(snapshot)).toEqual(snapshot);
  get().removeLancamento(id);
  expect(saldo(3)).toBe(before);
});
it.each([
  ['1.234,56', 1234.56],
  ['R$ 1.234.567,89', 1234567.89],
  ['12,50', 12.5],
  ['1.000', 1000],
  ['0.125', 0.125],
  ['123.45', 123.45],
  ['1,23,45', 0],
  ['-15', 0],
] as const)('interpreta %s', (input, value) => expect(parseAmount(input)).toBe(value));

it.each([20, 6000])(
  'não devolve peixes ao lote novo ao estornar venda de %i do lote encerrado',
  (quantity) => {
    const { get, saldo, venda } = setup();
    venda(quantity);
    const id = get().activeCustos.lancamentos.at(-1)!.id;
    get().updateTankPhase(3, 'vazio');
    get().updateTankPhase(3, 'engorda');
    get().transferirPeixes({
      origemTankId: 2,
      destinoTankId: 3,
      quantidade: 10,
      faseDestino: 'engorda',
      ano: 2026,
      mes: 5,
    });
    get().removeLancamento(id);
    expect(saldo(3)).toBe(10);
    expect(get().activeMovimentacoes.some((m) => m.lancamentoId === id)).toBe(false);
  }
);
