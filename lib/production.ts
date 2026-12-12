import type { Tank, BercarioLote, RecriaLote, EngordaLote } from './types';

export const phases = ['bercario', 'recria', 'engorda'] as const;
export type Phase = (typeof phases)[number];
type Lot = BercarioLote | RecriaLote | EngordaLote;

export function summarize(rows: ProductionRow[]) {
  return rows.reduce(
    (a, r) => ({
      fish: a.fish + r.fish,
      weight: a.weight + r.weight,
      feed: a.feed + r.feed,
      cycle: a.cycle + r.cycle,
      lots: a.lots + Number(r.hasLot),
    }),
    { fish: 0, weight: 0, feed: 0, cycle: 0, lots: 0 }
  );
}

export function productionRows(tanks: Tank[], lots: Record<Phase, Lot[]>) {
  const rows = [];
  for (const { id, phase } of tanks) {
    if (phase === 'vazio') continue;
    const lot = lots[phase].find((l) => l.tankId === id);
    rows.push({
      id,
      phase,
      hasLot: !!lot,
      fish: lot?.qtd_peixes ?? 0,
      weight: lot?.peso_total_kg ?? 0,
      density: lot?.densidade_kg_m2 ?? 0,
      feed: lot?.racao_mes_sc ?? 0,
      cycle: lot?.racao_total_sc ?? 0,
    });
  }
  return rows;
}
export type ProductionRow = ReturnType<typeof productionRows>[number];
export function format(n: number, maximumFractionDigits = 2) {
  return n.toLocaleString('pt-BR', { maximumFractionDigits });
}
