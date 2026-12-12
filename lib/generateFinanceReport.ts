import { CATEGORIA_LANCAMENTO_LABELS, type Lancamento, type TipoLancamento } from './types';
import {
  MESES_CURTOS,
  CATEGORIA_UNIDADES,
  composicaoPorCategoria,
  resumoAnual,
  isCusto,
  isReceita,
  totalLancamento,
  receitaTotalAnual,
  totalDespesasAnuais,
} from './lancamentos';
import { Report, fmt, money, rgb, muted } from './pdf/reportKit';

interface FinanceReportData {
  lancamentos: Lancamento[];
  tipo: TipoLancamento;
  locationName?: string;
}

const margin = (result: number, revenue: number) =>
  revenue > 0 ? fmt((100 * result) / revenue, 1) + '%' : '-';

export function financialChapter(r: Report, entries: Lancamento[], only?: TipoLancamento) {
  const years = resumoAnual(entries).reverse();
  const revenue = receitaTotalAnual(entries),
    costs = totalDespesasAnuais(entries);
  const period = years.length > 1 ? years.at(-1)!.ano + ' a ' + years[0].ano : years[0]?.label;
  const label =
    only === 'custo' ? 'Custos' : only === 'receita' ? 'Receitas' : 'Resultado financeiro';
  r.chapter(
    label,
    period
      ? 'Lançamentos de ' +
          period +
          ' · Valores em reais (R$). Os totais incluem todos os anos registrados.'
      : 'Não há lançamentos deste tipo na unidade.'
  );
  if (!entries.length) return;
  const types: TipoLancamento[] = only ? [only] : ['custo', 'receita'];
  const total = only === 'custo' ? costs : revenue;
  r.metrics(
    only
      ? [
          [label + ' totais', money(total)],
          ['Lançamentos', fmt(entries.length)],
          ['Anos com registros', fmt(years.length)],
        ]
      : [
          ['Receitas', money(revenue)],
          ['Custos', money(costs)],
          ['Resultado', money(revenue - costs)],
          ['Margem', margin(revenue - costs, revenue)],
        ]
  );
  for (const type of types) {
    const parts = composicaoPorCategoria(entries, type);
    r.bars(
      (type === 'custo' ? 'Custos' : 'Receitas') + ' por categoria',
      parts.map((p) => ({ label: p.label, value: p.valor, color: rgb(p.color) })),
      money
    );
  }
  if (only) {
    r.table(
      'Totais por ano',
      ['Ano', label, 'Participação'],
      years.map((y) => [y.label, money(y[only]), margin(y[only], total)]),
      { widths: [42, 70, 70], right: [1, 2] }
    );
  } else {
    r.table(
      'Resultado por ano',
      ['Ano', 'Receitas', 'Custos', 'Resultado', 'Margem'],
      years.map((y) => [
        y.label,
        money(y.receita),
        money(y.custo),
        money(y.resultado),
        margin(y.resultado, y.receita),
      ]),
      { widths: [21, 43, 43, 45, 30], right: [1, 2, 3, 4] }
    );
  }
  if (!only && years.some((y) => !y.receita)) {
    r.ensure(10);
    r.text('A margem não é calculada nos anos sem receita.', 14, r.y, 8.5, muted);
    r.y += 9;
  }
  const byYear = new Map<number, Lancamento[]>();
  for (const item of entries) {
    if (!byYear.has(item.ano)) byYear.set(item.ano, []);
    byYear.get(item.ano)!.push(item);
  }
  for (const y of years) {
    const year = byYear.get(y.ano)!;
    for (const type of types) {
      const items = year
        .filter(type === 'custo' ? isCusto : isReceita)
        .sort((a, b) => a.mes - b.mes);
      if (!items.length) continue;
      const title = (type === 'custo' ? 'Custos' : 'Receitas') + ' de ' + y.ano;
      if (only && years.length > 1) {
        const parts = composicaoPorCategoria(items, type);
        r.ensure(85 + parts.length * 8);
        r.table(
          title + ' por categoria',
          ['Categoria', 'Total', 'Participação'],
          parts.map((p) => [p.label, money(p.valor), margin(p.valor, y[type])]),
          { widths: [88, 50, 44], right: [1, 2], compact: true }
        );
      }
      r.table(
        title,
        ['Mês', 'Categoria', 'Descrição', 'Quantidade', 'Preço un.', 'Total'],
        items.map((l) => [
          MESES_CURTOS[l.mes - 1],
          CATEGORIA_LANCAMENTO_LABELS[l.categoria],
          l.descricao || '-',
          fmt(l.quantidade, 4) + ' ' + CATEGORIA_UNIDADES[l.categoria],
          money(l.precoUnitario),
          money(totalLancamento(l)),
        ]),
        {
          compact: items.length > 8,
          widths: [13, 35, 48, 25, 28, 33],
          right: [3, 4, 5],
          total: ['', 'Total do ano', '', '', '', money(y[type])],
        }
      );
    }
  }
}
export function generateFinanceReport({ tipo, locationName, lancamentos }: FinanceReportData) {
  const costs = tipo === 'custo';
  const r = new Report(costs ? 'Relatório de custos' : 'Relatório de receitas', locationName);
  financialChapter(r, lancamentos.filter(costs ? isCusto : isReceita), tipo);
  r.finish(costs ? 'relatorio_custos' : 'relatorio_receitas');
}
