import { it, expect } from 'vitest';
import {
  initialTanks,
  initialBercarioLotes,
  initialEngordaLotes,
  initialRecriaLotes,
} from './initialData';
import { productionRows, summarize } from './production';

const lots = {
  bercario: initialBercarioLotes,
  recria: initialRecriaLotes,
  engorda: initialEngordaLotes,
};
it('recalcula o resumo quando o lote muda sem trocar os tanques', () => {
  const before = summarize(productionRows(initialTanks, lots));
  const after = summarize(
    productionRows(initialTanks, {
      ...lots,
      bercario: lots.bercario.map((lot, i) =>
        i ? lot : { ...lot, qtd_peixes: lot.qtd_peixes + 1 }
      ),
    })
  );
  expect(after.fish).toBe(before.fish + 1);
});
it('ignora lotes de outra fase e tanques vazios', () => {
  const tank = { ...initialTanks[0], id: initialBercarioLotes[0].tankId };
  expect(productionRows([{ ...tank, phase: 'vazio' }], lots)).toEqual([]);
  expect(
    summarize(productionRows([{ ...tank, phase: 'engorda' }], { ...lots, engorda: [] }))
  ).toMatchObject({ lots: 0, fish: 0, feed: 0, weight: 0 });
});
