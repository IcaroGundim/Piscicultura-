import type { BercarioLote, EngordaLote, Premissas, RecriaLote, Tank } from './types';

const BAG_WEIGHT_KG = 25;
const FEEDING_DAYS_PER_MONTH = 25;
const DEFAULT_PERIOD_MONTHS = 5;
const BERCARIO_FCA = 1;
const RECRIA_FCA = 1.4;

function finite(value: number, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function round(value: number, decimals = 4) {
  const factor = 10 ** decimals;
  return Math.round(finite(value) * factor) / factor;
}

function feedProjection(racaoPeriodoKg: number, periodoMeses: number) {
  const safePeriodo = Math.max(1, finite(periodoMeses, DEFAULT_PERIOD_MONTHS));
  const racaoTotalSc = racaoPeriodoKg / BAG_WEIGHT_KG;
  const racaoMesSc = racaoTotalSc / safePeriodo;
  const racaoDiaSc = racaoMesSc / FEEDING_DAYS_PER_MONTH;

  return {
    racao_dia_sc: round(racaoDiaSc),
    racao_mes_sc: round(racaoMesSc, 2),
    racao_total_sc: round(racaoTotalSc, 3),
  };
}

function densityKgM3(pesoTotalKg: number, tank?: Tank) {
  // O cadastro atual tem area, mas nao profundidade. Na pratica isso assume 1m de coluna d'agua.
  const volumeM3 = tank?.area_m2 ?? 0;
  return volumeM3 > 0 ? round(pesoTotalKg / volumeM3, 4) : 0;
}

interface FeedFields {
  racao_periodo_kg: number;
  racao_dia_sc: number;
  racao_mes_sc: number;
  racao_total_sc: number;
}

function hasManualFeed(feed: FeedFields) {
  // racao_total_sc e derivada do total em kg; nao conta como preenchimento manual.
  return (
    finite(feed.racao_periodo_kg) > 0 ||
    finite(feed.racao_mes_sc) > 0 ||
    finite(feed.racao_dia_sc) > 0
  );
}

// Racao e preenchimento manual por tanque: valores ja informados sao sempre
// preservados. A estimativa FCA so serve de sugestao inicial para lotes novos.
// O total geral em sacos e automatico: total do periodo em kg / saco de 25 kg.
function resolveFeed(feed: FeedFields, racaoEstimadaKg: number, periodoMeses: number): FeedFields {
  if (hasManualFeed(feed)) {
    const racaoPeriodoKg = round(Math.max(0, finite(feed.racao_periodo_kg)), 3);
    return {
      racao_periodo_kg: racaoPeriodoKg,
      racao_dia_sc: round(Math.max(0, finite(feed.racao_dia_sc))),
      racao_mes_sc: round(Math.max(0, finite(feed.racao_mes_sc)), 2),
      racao_total_sc: round(racaoPeriodoKg / BAG_WEIGHT_KG, 3),
    };
  }

  const estimadaKg = Math.max(0, finite(racaoEstimadaKg));
  return {
    racao_periodo_kg: round(estimadaKg, 3),
    ...feedProjection(estimadaKg, periodoMeses),
  };
}

export function calculateBercarioLote(lote: BercarioLote, tank?: Tank): BercarioLote {
  const qtdPeixes = Math.max(0, finite(lote.qtd_peixes));
  const pesoEntradaKg = Math.max(0, finite(lote.peso_entrada_kg));
  const pesoTotalKg = qtdPeixes * Math.max(0, finite(lote.peso_transferencia_kg));
  const pesoGanharKg = Math.max(0, pesoTotalKg - pesoEntradaKg);

  return {
    ...lote,
    qtd_peixes: Math.round(qtdPeixes),
    peso_ganhar_kg: round(pesoGanharKg, 3),
    peso_total_kg: round(pesoTotalKg, 3),
    densidade_kg_m2: densityKgM3(pesoTotalKg, tank),
    ...resolveFeed(lote, pesoGanharKg * BERCARIO_FCA, DEFAULT_PERIOD_MONTHS),
  };
}

export function calculateRecriaLote(
  lote: RecriaLote,
  tank?: Tank,
  premissas?: Premissas
): RecriaLote {
  const qtdPeixes = Math.max(0, finite(lote.qtd_peixes));
  const pesoEntradaKg = Math.max(0, finite(lote.peso_entrada_kg));
  const periodoMeses = finite(
    lote.periodo_meses,
    premissas?.periodo_recria ?? DEFAULT_PERIOD_MONTHS
  );
  const pesoTotalKg = qtdPeixes * Math.max(0, finite(lote.peso_transferencia_kg));
  const pesoGanharKg = Math.max(0, pesoTotalKg - pesoEntradaKg);

  return {
    ...lote,
    qtd_peixes: Math.round(qtdPeixes),
    periodo_meses: Math.max(1, Math.round(periodoMeses)),
    peso_ganhar_kg: round(pesoGanharKg, 3),
    peso_total_kg: round(pesoTotalKg, 3),
    densidade_kg_m2: densityKgM3(pesoTotalKg, tank),
    ...resolveFeed(lote, pesoGanharKg * RECRIA_FCA, periodoMeses),
  };
}

export function calculateEngordaLote(
  lote: EngordaLote,
  tank?: Tank,
  premissas?: Premissas
): EngordaLote {
  const qtdPeixes = Math.max(0, finite(lote.qtd_peixes));
  const pesoEntradaKg = Math.max(0, finite(lote.peso_entrada_kg));
  const periodoMeses = finite(
    lote.periodo_meses,
    premissas?.periodo_engorda ?? DEFAULT_PERIOD_MONTHS
  );
  const pesoFinalKgPeixe = Math.max(
    0,
    finite(lote.peso_final_kg_peixe, premissas?.peso_final_engorda ?? 0)
  );
  const fcaSemente = Math.max(
    0,
    finite(lote.conversao_alimentar) || premissas?.conversao_alimentar || 2
  );
  const pesoTotalKg = qtdPeixes * pesoFinalKgPeixe;
  const pesoGanharKg = Math.max(0, pesoTotalKg - pesoEntradaKg);
  const feed = resolveFeed(lote, pesoGanharKg * fcaSemente, periodoMeses);
  // FCA passa a ser derivada da racao manual: racao do periodo / peso a ganhar.
  const conversaoAlimentar =
    pesoGanharKg > 0
      ? feed.racao_periodo_kg / pesoGanharKg
      : qtdPeixes === 0 && !hasManualFeed(lote)
        ? fcaSemente
        : 0;

  return {
    ...lote,
    qtd_peixes: Math.round(qtdPeixes),
    periodo_meses: Math.max(1, Math.round(periodoMeses)),
    peso_final_kg_peixe: round(pesoFinalKgPeixe, 3),
    conversao_alimentar: round(conversaoAlimentar, 3),
    peso_ganhar_kg: round(pesoGanharKg, 3),
    peso_total_kg: round(pesoTotalKg, 3),
    densidade_kg_m2: densityKgM3(pesoTotalKg, tank),
    ...feed,
  };
}
