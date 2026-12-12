import type {
  Tank,
  BercarioLote,
  RecriaLote,
  EngordaLote,
  Premissas,
  Custos,
  Movimentacao,
} from './types';
import { PHASE_LABELS } from './types';
import { useStore } from './store';
import { phases, productionRows, summarize } from './production';
import { MESES_CURTOS } from './lancamentos';
import { movimentacaoDelta } from './movimentacoes';
import {
  Report,
  fmt,
  money,
  tankNumber,
  rgb,
  teal,
  muted,
  ink,
  white,
  mist,
} from './pdf/reportKit';
import { financialChapter } from './generateFinanceReport';

interface ReportData {
  tanks: Tank[];
  bercarioLotes: BercarioLote[];
  recriaLotes: RecriaLote[];
  engordaLotes: EngordaLote[];
  premissas: Premissas;
  custos: Custos;
  movimentacoes: Movimentacao[];
  locationName?: string;
}

function overview(r: Report, data: ReportData) {
  const { tanks, premissas: p } = data;
  const colors = useStore.getState().phaseColors;
  const rows = productionRows(tanks, {
    bercario: data.bercarioLotes,
    recria: data.recriaLotes,
    engorda: data.engordaLotes,
  });
  const totals = summarize(rows);
  const groups = phases.map((phase) => ({
    label: PHASE_LABELS[phase],
    color: rgb(colors[phase]),
    ...summarize(rows.filter((row) => row.phase === phase)),
  }));
  const area = tanks.reduce((a, t) => a + t.area_m2, 0);
  r.chapter(
    'Resumo da produção',
    'Posição dos lotes da unidade na data de emissão. A biomassa considera o peso previsto ao fim de cada fase.'
  );
  r.box(14, 48, 182, 34, [7, 74, 84], 3);
  r.text('Biomassa projetada', 20, 59, 10, [185, 236, 228]);
  r.text(fmt(totals.weight) + ' kg', 20, 73, 24, white, true, 'left', 76);
  r.text('Peixes nos lotes', 101, 59, 10, [185, 236, 228]);
  r.text(fmt(totals.fish), 101, 73, 24, white, true, 'left', 56);
  // Landscape in the same palette as the dashboard.
  const d = r.doc;
  d.setFillColor(255, 235, 177).circle(177, 61, 6, 'F');
  d.setFillColor(25, 132, 133).triangle(153, 68, 166, 59, 181, 68, 'F');
  d.setFillColor(69, 171, 157).triangle(171, 68, 193, 57, 193, 68, 'F');
  d.setFillColor(12, 96, 104).triangle(166, 68, 187, 62, 193, 68, 'F');
  for (let i = 0; i < 5; i++) {
    const w = 19 - i * 3;
    d.setDrawColor(142, 220, 204)
      .setLineWidth(0.45)
      .line(175 - w, 69 + i * 2, 175 + w * 0.87, 69 + i * 2);
    d.setDrawColor(255, 235, 177).line(174 + i * 0.5, 69 + i * 2, 181 - i * 0.6, 69 + i * 2);
  }
  r.y = 86;
  r.metrics([
    ['Tanques', fmt(tanks.length)],
    ['Área total', fmt(area / 10000, 4) + ' ha'],
    ['Ração mensal', fmt(totals.feed) + ' sc'],
    ['Ração por ciclo', fmt(totals.cycle) + ' sc'],
  ]);
  r.heading('Produção por fase');
  const heads = ['Fase', 'Lotes', 'Peixes', 'Biomassa (kg)', 'Ração/mês (sc)', 'Ciclo (sc)'];
  const xs = [15, 63, 88, 128, 166, 195];
  heads.forEach((h, i) => r.text(h, xs[i], r.y + 3, 8.5, muted, true, i ? 'right' : 'left'));
  r.y += 6;
  for (const group of groups) {
    r.rule(r.y);
    d.setFillColor(...group.color).circle(17, r.y + 5, 1.35, 'F');
    r.text(group.label, 21, r.y + 6.2, 10, ink, true);
    [group.lots, group.fish, group.weight, group.feed, group.cycle].forEach((v, i) =>
      r.text(fmt(v), xs[i + 1], r.y + 6.2, 9.5, ink, false, 'right', xs[i + 1] - xs[i] - 3)
    );
    r.y += 10;
  }
  r.y += 3;
  for (const [i, label] of ['Biomassa projetada', 'Consumo mensal de ração'].entries()) {
    const x = 14 + i * 94;
    const key = i ? 'feed' : 'weight';
    r.text(label, x, r.y + 4, 9, muted, true);
    r.box(x, r.y + 7, 88, 3.5, mist, 0);
    let pos = x;
    groups.forEach((g) => {
      const width = totals[key] ? (88 * g[key]) / totals[key] : 0;
      if (width) d.setFillColor(...g.color).rect(pos, r.y + 7, width, 3.5, 'F');
      pos += width;
    });
  }
  r.y += 21;
  r.heading('Premissas de produção');
  const assumptions = [
    ['Produção anual', fmt(p.producao_anual) + ' kg'],
    ['Ciclos por ano', fmt(p.ciclos_ano)],
    ['Preço de venda', money(p.preco_venda) + '/kg'],
    ['Saída do berçário', fmt(p.peso_transfer_bercario, 3) + ' kg/peixe'],
    ['Saída da recria', fmt(p.peso_transfer_recria, 3) + ' kg/peixe'],
    ['Peso final de engorda', fmt(p.peso_final_engorda, 3) + ' kg/peixe'],
    ['Duração da recria', fmt(p.periodo_recria) + ' meses'],
    ['Duração da engorda', fmt(p.periodo_engorda) + ' meses'],
    ['Conversão alimentar', fmt(p.conversao_alimentar, 3) + ' kg/kg'],
  ];
  r.box(14, r.y, 182, 52, [243, 247, 248]);
  assumptions.forEach(([label, value], i) => {
    const x = 18 + 60 * (i % 3),
      y = r.y + Math.floor(i / 3) * 16.6;
    r.text(label, x, y + 6.5, 8.5, muted);
    r.text(value, x, y + 12.5, 11, ink, true, 'left', 53);
  });
  r.text(
    'Ração em sacos (sc) de 25 kg. O consumo por ciclo soma os períodos informados em cada lote.',
    14,
    r.y + 59,
    8.5,
    muted
  );
  if (!data.custos.lancamentos.length)
    r.text('Não há custos ou receitas registrados nesta unidade.', 14, r.y + 65, 8.5, muted);
  return rows;
}

function movements(r: Report, items: Movimentacao[]) {
  if (!items.length) return;
  r.chapter(
    'Movimentações',
    'Histórico por período, do mais recente ao mais antigo. Cada transferência aparece uma vez, na saída da origem.'
  );
  const list = items.slice().sort((a, b) => b.ano - a.ano || b.mes - a.mes);
  const compact = list.length > 17;
  const period = (m: Movimentacao) => MESES_CURTOS[m.mes - 1] + '/' + m.ano;
  const tank = (id: number) => 'T' + tankNumber(id);
  const phase = (m: Movimentacao) => (m.faseTanque ? PHASE_LABELS[m.faseTanque] : '-');
  const quantity = (type: Movimentacao['tipo']) =>
    list.reduce(
      (acc, m) =>
        acc +
        (m.tipo === type && (type !== 'transferencia' || m.direcao === 'saida') ? m.quantidade : 0),
      0
    );
  r.metrics([
    ['Peixes incluídos', fmt(quantity('povoamento'))],
    ['Transferidos', fmt(quantity('transferencia'))],
    ['Vendidos', fmt(quantity('venda'))],
    ['Ajustes', fmt(list.filter((m) => m.tipo === 'ajuste').length)],
  ]);
  for (const type of ['povoamento', 'transferencia', 'venda'] as const) {
    const events = list.filter(
      (m) => m.tipo === type && (type !== 'transferencia' || m.direcao === 'saida')
    );
    if (type === 'transferencia') {
      r.table(
        'Transferências entre tanques',
        ['Período', 'Origem', 'Destino', 'Fases', 'Peixes', 'Descrição'],
        events.map((m) => [
          period(m),
          tank(m.tankId),
          m.tankDestino ? tank(m.tankDestino) : '-',
          phase(m) + ' > ' + (m.faseDestino ? PHASE_LABELS[m.faseDestino] : '-'),
          fmt(m.quantidade),
          m.descricao || '-',
        ]),
        { compact, right: [4], widths: [23, 19, 19, 44, 22, 55] }
      );
    } else {
      r.table(
        type === 'povoamento' ? 'Inclusões de peixes' : 'Vendas de peixes',
        ['Período', 'Tanque', 'Fase', 'Peixes', 'Descrição'],
        events.map((m) => [
          period(m),
          tank(m.tankId),
          phase(m),
          fmt(m.quantidade),
          m.descricao || '-',
        ]),
        { compact, right: [3], widths: [26, 22, 32, 25, 77] }
      );
    }
  }
  // Same insertion order as the balance audit in manati.salvar, even for backdated entries.
  const balances = new Map<number, number>();
  const adjustments = new Map<Movimentacao, number>();
  for (const m of items) {
    const before = balances.get(m.tankId) ?? 0;
    if (m.tipo === 'ajuste') adjustments.set(m, before);
    balances.set(m.tankId, before + movimentacaoDelta(m));
  }
  r.table(
    'Correções de saldo',
    ['Período', 'Tanque', 'Ajuste', 'Antes', 'Depois', 'Descrição'],
    list
      .filter((m) => m.tipo === 'ajuste')
      .map((m) => {
        const before = adjustments.get(m) ?? 0,
          delta = movimentacaoDelta(m);
        return [
          period(m),
          tank(m.tankId),
          (delta > 0 ? '+' : '') + fmt(delta),
          fmt(before),
          fmt(before + delta),
          m.descricao || '-',
        ];
      }),
    { compact, widths: [24, 20, 22, 22, 22, 72], right: [2, 3, 4] }
  );
}

export function generateReport(data: ReportData) {
  const r = new Report('Relatório de produção', data.locationName);
  const rows = overview(r, data);
  const tanks = data.tanks.slice().sort((a, b) => a.id - b.id);
  if (tanks.length) {
    r.chapter(
      'Tanques',
      'Cadastro da unidade em ordem numérica. O traço indica informação ausente ou tanque sem lote.'
    );
    r.metrics(
      [...phases, 'vazio' as const].map((phase) => [
        PHASE_LABELS[phase],
        fmt(tanks.filter((t) => t.phase === phase).length),
      ])
    );
    const byTank = new Map(rows.map((row) => [row.id, row]));
    const total = summarize(rows);
    const area = tanks.reduce((acc, t) => acc + t.area_m2, 0);
    r.table(
      'Inventário da unidade',
      ['Tanque', 'Fase', 'Subfase', 'Área (m²)', 'Área (ha)', 'Peixes', 'Biomassa (kg)'],
      tanks.map((t) => {
        const lot = byTank.get(t.id);
        return [
          tankNumber(t.id),
          PHASE_LABELS[t.phase],
          t.subfase || '-',
          fmt(t.area_m2),
          fmt(t.area_m2 / 10000, 4),
          lot?.hasLot ? fmt(lot.fish) : '-',
          lot?.hasLot ? fmt(lot.weight) : '-',
        ];
      }),
      {
        widths: [19, 25, 37, 25, 22, 22, 32],
        right: [3, 4, 5, 6],
        total: [
          'Total',
          '',
          '',
          fmt(area),
          fmt(area / 10000, 4),
          fmt(total.fish),
          fmt(total.weight),
        ],
      }
    );
  }
  const lots = {
    bercario: data.bercarioLotes,
    recria: data.recriaLotes,
    engorda: data.engordaLotes,
  };
  if (phases.some((p) => lots[p].length)) {
    r.chapter(
      'Lotes por fase',
      'Pesos totais em kg e ração em sacos de 25 kg. A densidade estimada considera uma coluna de água de 1 m.'
    );
    const colors = useStore.getState().phaseColors;
    for (const phase of phases) {
      const group = lots[phase].slice().sort((a, b) => a.tankId - b.tankId);
      const finishing = phase === 'engorda',
        named = phase !== 'recria';
      const headers = [
        'Tanque',
        ...(named ? [finishing ? 'Módulo' : 'Nome'] : []),
        'Peixes',
        'Entrada\n(kg)',
        'Biomassa\n(kg)',
        'Densidade\n(kg/m³)',
        'Ração\n(sc/mês)',
        'Ciclo\n(sc)',
        ...(finishing ? ['FCA'] : []),
        ...(phase === 'bercario' ? [] : ['Meses']),
      ];
      r.table(
        PHASE_LABELS[phase],
        headers,
        group.map((l) => [
          tankNumber(l.tankId),
          ...('nome' in l ? [l.nome || '-'] : 'modulo' in l ? [l.modulo || '-'] : []),
          fmt(l.qtd_peixes),
          fmt(l.peso_entrada_kg, 3),
          fmt(l.peso_total_kg, 3),
          fmt(l.densidade_kg_m2, 4),
          fmt(l.racao_mes_sc),
          fmt(l.racao_total_sc, 3),
          ...('conversao_alimentar' in l ? [fmt(l.conversao_alimentar, 3)] : []),
          ...('periodo_meses' in l ? [fmt(l.periodo_meses)] : []),
        ]),
        {
          widths: [
            15,
            ...(named ? [23] : []),
            18,
            18,
            21,
            20,
            18,
            18,
            ...(finishing ? [14] : []),
            ...(phase === 'bercario' ? [] : [15]),
          ],
          right: headers.map((_, i) => i).slice(named ? 2 : 1),
          compact: true,
          color: rgb(colors[phase]),
        }
      );
    }
    if (r.y <= 276)
      r.text(
        'FCA = fator de conversão alimentar. A entrada corresponde ao peso total dos peixes no início do lote.',
        14,
        r.y + 2,
        8.5,
        muted
      );
  }
  if (data.custos.lancamentos.length) financialChapter(r, data.custos.lancamentos);
  movements(r, data.movimentacoes);
  r.finish('relatorio_piscicultura', 269);
}
