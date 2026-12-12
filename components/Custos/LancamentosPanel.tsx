'use client';
import { TabTrack } from '@/components/ui/navigation-motion';

import { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  ReceiptText,
  ListFilter,
  Wheat,
  Wrench,
  Fish,
  Fuel,
  Users,
  Boxes,
  Package,
  ShoppingBag,
  CalendarDays,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/lib/format';
import {
  CATEGORIA_LANCAMENTO_LABELS as labels,
  LOCATION_LABELS,
  type CategoriaLancamento,
  type Lancamento,
  type LocationKey,
  type TipoLancamento,
} from '@/lib/types';
import {
  CATEGORIA_UNIDADES,
  CATEGORIAS_CUSTO,
  CATEGORIAS_RECEITA,
  isCusto,
  isReceita,
  totalLancamento,
  totalPorCategoriaCusto,
  totalPorCategoriaReceita,
} from '@/lib/lancamentos';
import { useStore, type VendaVinculo } from '@/lib/store';

import { FilterSelect } from '@/components/ui/select';
import ConfirmPopover from '@/components/ui/ConfirmPopover';
import LancamentoDialog from './LancamentoDialog';

const PAGE_SIZE = 6;
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2024, i, 1)
    .toLocaleString('pt-BR', { month: 'long' })
    .replace(/^./, (c) => c.toUpperCase())
);
const MONTH_LABELS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

interface LancamentosPanelProps {
  lancamentos: Lancamento[];
  anoFiltro: number;
  setAnoFiltro: (year: number) => void;
}

export default function LancamentosPanel({
  lancamentos,
  anoFiltro,
  setAnoFiltro,
}: LancamentosPanelProps) {
  const addLancamento = useStore((s) => s.addLancamento);
  const updateLancamento = useStore((s) => s.updateLancamento);
  const removeLancamento = useStore((s) => s.removeLancamento);
  const activeLocation = useStore((s) => s.activeLocation);

  const [tipoAtivo, setTipoAtivo] = useState<TipoLancamento>('custo');
  const [exporting, setExporting] = useState(false);

  const [mes, setMes] = useState(0);
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoriaLancamento | 'todas'>('todas');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Lancamento | null>(null);

  const categorias: CategoriaLancamento[] =
    tipoAtivo === 'receita' ? [...CATEGORIAS_RECEITA] : [...CATEGORIAS_CUSTO];
  const icons = {
    racao: Wheat,
    ferramentas: Wrench,
    sal_grosso: Fish,
    cal: Fuel,
    mao_obra: Users,
    outras: Boxes,
    venda_peixe: Fish,
    venda_processados: Package,
    outras_receitas: ShoppingBag,
  };

  const filtrados = useMemo(() => {
    const filtroTipo = tipoAtivo === 'receita' ? isReceita : isCusto;
    return lancamentos
      .filter(filtroTipo)
      .filter((l) => l.ano === anoFiltro && (!mes || l.mes === mes))
      .filter((l) => categoriaFiltro === 'todas' || l.categoria === categoriaFiltro)
      .sort((a, b) => b.mes - a.mes || b.id.localeCompare(a.id));
  }, [lancamentos, mes, anoFiltro, categoriaFiltro, tipoAtivo]);

  const totaisAno: Partial<Record<CategoriaLancamento, number>> = useMemo(() => {
    const doAno = lancamentos.filter((l) => l.ano === anoFiltro && (!mes || l.mes === mes));
    return tipoAtivo === 'receita'
      ? totalPorCategoriaReceita(doAno)
      : totalPorCategoriaCusto(doAno);
  }, [lancamentos, mes, anoFiltro, tipoAtivo]);

  const totalAno = Object.values(totaisAno).reduce((s, v) => s + v, 0);

  const temDadosDoTipo = useMemo(
    () => lancamentos.some(tipoAtivo === 'receita' ? isReceita : isCusto),
    [lancamentos, tipoAtivo]
  );

  const handleTipoChange = (next: TipoLancamento) => {
    setTipoAtivo(next);
    setCategoriaFiltro('todas');
  };

  const handleNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const handleEdit = (l: Lancamento) => {
    setEditing(l);
    setDialogOpen(true);
  };

  const handleSave = (input: Omit<Lancamento, 'id'>, vinculo?: VendaVinculo) => {
    if (editing) {
      updateLancamento(editing.id, input);
    } else {
      addLancamento(input, vinculo);
    }
    setAnoFiltro(input.ano);
    if (mes) setMes(input.mes);
    if (categoriaFiltro !== 'todas') setCategoriaFiltro(input.categoria);
  };

  const handleRemove = (id: string) => {
    removeLancamento(id);
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { generateFinanceReport } = await import('@/lib/generateFinanceReport');
      generateFinanceReport({
        lancamentos,
        tipo: tipoAtivo,
        locationName: LOCATION_LABELS[activeLocation as LocationKey],
      });
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      alert('Erro ao gerar PDF. Tente novamente.');
    } finally {
      setExporting(false);
    }
  };

  const isReceitaAtivo = tipoAtivo === 'receita';
  const novoLabel = isReceitaAtivo ? 'Nova receita' : 'Novo lançamento';

  const tipoLabel = isReceitaAtivo ? 'receita' : 'lançamento';
  const resultsKey = [tipoAtivo, mes, categoriaFiltro, anoFiltro].join('-');
  const tableStart = useRef<HTMLDivElement>(null);
  const pages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const [paging, setPaging] = useState({ filter: resultsKey, page: 1 });
  const page = paging.filter === resultsKey ? Math.min(paging.page, pages) : 1;
  if (paging.filter !== resultsKey || paging.page !== page) setPaging({ filter: resultsKey, page });
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtrados.slice(start, start + PAGE_SIZE);
  const changePage = (next: number) => {
    setPaging({ filter: resultsKey, page: next });
    const target = tableStart.current;
    const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    if (target && target.getBoundingClientRect().top < header) {
      window.scrollBy({
        top: target.getBoundingClientRect().top - header - 8,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    }
  };
  const filtered = categoriaFiltro !== 'todas' || mes !== 0;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(310px,29%)]">
      <section className="flex flex-col min-w-0 bg-card rounded-2xl border shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center gap-3 flex-wrap justify-between">
          <TabTrack
            label="Tipo de lançamento"
            tone="surface"
            className="flex p-1 bg-muted rounded-lg max-sm:w-full"
          >
            {(['custo', 'receita'] as const).map((t) => (
              <button
                key={t}
                aria-pressed={tipoAtivo === t}
                onClick={() => handleTipoChange(t)}
                className="flex-1 px-4 rounded-md py-1.5 text-sm font-medium text-muted-foreground hover:text-primary aria-pressed:text-primary aria-pressed:bg-card aria-pressed:shadow-xs"
              >
                {t === 'custo' ? 'Custos' : 'Receitas'}
              </button>
            ))}
          </TabTrack>
          <div className="flex gap-2 max-sm:w-full">
            <button
              disabled={!temDadosDoTipo || exporting}
              onClick={handleExportPdf}
              title="Exportar PDF de todos os anos"
              className="flex h-10 gap-2 px-3 items-center border rounded-lg text-sm hover:bg-muted disabled:opacity-50"
            >
              {exporting ? <Loader2 className="animate-spin" size={16} /> : <FileText size={16} />}
              PDF
            </button>
            <button
              onClick={handleNew}
              className="flex items-center justify-center max-sm:flex-1 h-10 px-4 text-sm font-semibold rounded-lg bg-primary text-white hover:bg-teal-800 gap-2"
            >
              <Plus size={16} />
              {novoLabel}
            </button>
          </div>
        </div>
        <div
          ref={tableStart}
          className="border-b px-4 sm:px-5 pb-4 flex items-center flex-wrap gap-2"
        >
          <ListFilter size={17} className="text-muted-foreground hidden sm:block" />

          <FilterSelect<number>
            label="Mês"
            value={mes}
            onChange={setMes}
            className="sm:w-44"
            options={[
              {
                value: 0,
                label: 'Todos os meses',
                icon: <CalendarDays className="text-primary" />,
              },
              ...MONTH_LABELS_SHORT.map((_, i) => ({
                value: i + 1,
                label: months[i],
                icon: (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                ),
              })),
            ]}
          />
          <FilterSelect<CategoriaLancamento | 'todas'>
            label="Categoria"
            value={categoriaFiltro}
            onChange={setCategoriaFiltro}
            className="sm:min-w-60"
            options={[
              {
                value: 'todas',
                label: 'Todas as categorias',
                icon: <Layers className="text-primary" />,
              },
              ...categorias.map((c) => {
                const Icon = icons[c];
                return { value: c, label: labels[c], icon: <Icon className="text-primary" /> };
              }),
            ]}
          />
          {filtered && (
            <button
              className="text-primary text-xs font-medium hover:underline"
              onClick={() => {
                setMes(0);
                setCategoriaFiltro('todas');
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>
        {filtrados.length === 0 ? (
          <div
            key={resultsKey}
            className="results-in flex-1 grid place-content-center justify-items-center px-5 py-12 text-center"
          >
            <div className="rounded-full bg-accent text-primary size-14 mb-4 grid place-items-center">
              <ReceiptText size={26} />
            </div>
            <h2 className="text-base font-semibold">
              {filtered
                ? 'Nenhum resultado'
                : isReceitaAtivo
                  ? 'Nenhuma receita em ' + anoFiltro
                  : 'Nenhum custo em ' + anoFiltro}
            </h2>
            <p className="text-sm mt-1 text-muted-foreground">
              {filtered
                ? 'Altere o mês ou a categoria para ver outros registros.'
                : isReceitaAtivo
                  ? 'Registre uma venda para acompanhar as receitas.'
                  : 'Registre despesas com ração, insumos e mão de obra.'}
            </p>
          </div>
        ) : (
          <div key={resultsKey + ':' + page} className="results-in overflow-x-auto">
            <table className="w-full text-sm max-md:block">
              <thead className="max-md:sr-only bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-left font-medium">Mês</th>
                  <th className="px-3 py-3 text-left font-medium">Categoria</th>
                  <th className="px-3 py-3 text-right font-medium">Qtd</th>
                  <th className="px-3 py-3 text-right font-medium">Preço un.</th>
                  <th className="px-3 py-3 text-right font-medium">Total</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="max-md:block divide-y divide-border/60">
                {visible.map((l) => {
                  const catLabel = labels[l.categoria as keyof typeof labels] ?? l.categoria;
                  return (
                    <tr
                      key={l.id}
                      className="hover:bg-muted/30 max-md:grid max-md:grid-cols-2 max-md:px-4 max-md:py-2 max-md:items-center max-md:[&>td]:p-1"
                    >
                      <td className="px-3 py-2 tabular-nums max-md:text-xs max-md:text-muted-foreground">
                        {MONTH_LABELS_SHORT[l.mes - 1]}/{l.ano}
                      </td>
                      <td className="px-3 py-2 max-md:row-start-1 max-md:col-span-2 max-md:font-semibold">
                        <span className="text-foreground">{catLabel}</span>
                        {l.descricao && (
                          <span className="mt-0.5 block max-w-64 break-words text-xs text-muted-foreground">
                            {l.descricao}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums max-md:col-start-1 max-md:row-start-3 max-md:text-left">
                        {l.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          {CATEGORIA_UNIDADES[l.categoria]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        <span className="md:hidden text-xs text-muted-foreground">Unitário </span>
                        {formatMoney(l.precoUnitario)}
                      </td>
                      <td
                        className={cn(
                          'px-3 py-2 text-right font-medium tabular-nums max-md:row-start-2 max-md:col-start-2',
                          isReceitaAtivo ? 'text-emerald-700' : 'text-foreground'
                        )}
                      >
                        {formatMoney(totalLancamento(l))}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(l)}
                            className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                            title={`Editar ${tipoLabel}`}
                            aria-label={`Editar ${tipoLabel}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <ConfirmPopover
                            variant="destructive"
                            title={isReceitaAtivo ? 'Excluir receita?' : 'Excluir lançamento?'}
                            description={
                              <>
                                {catLabel} · {MONTH_LABELS_SHORT[l.mes - 1]}/{l.ano} ·{' '}
                                {formatMoney(totalLancamento(l))}
                              </>
                            }
                            confirmLabel="Excluir"
                            onConfirm={() => handleRemove(l.id)}
                          >
                            <button
                              type="button"
                              className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                              title={`Excluir ${tipoLabel}`}
                              aria-label={`Excluir ${tipoLabel}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </ConfirmPopover>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center justify-between px-4 py-3 sm:px-5 mt-auto bg-muted/40 border-t text-sm">
          <span role="status" className="text-xs text-muted-foreground tabular-nums">
            {pages > 1 && start + 1 + '–' + (start + visible.length) + ' de '}
            {filtrados.length} {filtrados.length === 1 ? 'registro' : 'registros'}
          </span>
          {pages > 1 && (
            <nav
              aria-label="Páginas de lançamentos"
              className="flex items-center gap-1 max-md:order-last max-md:w-full max-md:justify-center [&>button]:size-8 max-md:[&>button]:size-9 [&>button]:rounded-lg [&>button]:grid [&>button]:place-items-center [&>button]:transition-colors [&>button:disabled]:opacity-30 [&>button:enabled:not([aria-current]):hover]:bg-accent [&>button:enabled:not([aria-current]):hover]:text-primary"
            >
              <button
                aria-label="Primeira página"
                disabled={page === 1}
                onClick={() => changePage(1)}
              >
                <ChevronsLeft size={16} />
              </button>
              <button
                aria-label="Página anterior"
                disabled={page === 1}
                onClick={() => changePage(page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from(
                { length: Math.min(3, pages) },
                (_, i) => Math.max(1, Math.min(page - 1, pages - 2)) + i
              ).map((n) => (
                <button
                  key={n}
                  aria-label={'Página ' + n}
                  aria-current={page === n ? 'page' : undefined}
                  className="text-xs font-medium aria-[current=page]:bg-primary aria-[current=page]:text-white"
                  onClick={() => changePage(n)}
                >
                  {n}
                </button>
              ))}
              <button
                aria-label="Próxima página"
                disabled={page === pages}
                onClick={() => changePage(page + 1)}
              >
                <ChevronRight size={16} />
              </button>
              <button
                aria-label="Última página"
                disabled={page === pages}
                onClick={() => changePage(pages)}
              >
                <ChevronsRight size={16} />
              </button>
            </nav>
          )}
          <span className="font-semibold">
            {filtered ? 'Subtotal' : 'Total'} ·{' '}
            {formatMoney(filtrados.reduce((s, l) => s + totalLancamento(l), 0))}
          </span>
        </div>
      </section>
      <aside className="self-start rounded-2xl border shadow-xs bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-semibold tracking-tight text-lg">
            {isReceitaAtivo ? 'Receitas' : 'Custos'} por categoria
          </h2>
          <span className="text-xs text-muted-foreground">
            {mes ? MONTH_LABELS_SHORT[mes - 1] + ' / ' : ''}
            {anoFiltro}
          </span>
        </div>
        <div key={tipoAtivo} className="results-in divide-y divide-muted">
          {categorias.map((cat) => {
            const Icon = icons[cat],
              value = totaisAno[cat] ?? 0;
            return (
              <button
                key={cat}
                onClick={() => setCategoriaFiltro(categoriaFiltro === cat ? 'todas' : cat)}
                aria-pressed={categoriaFiltro === cat}
                className="flex w-full text-left items-center gap-3 py-3 px-1 hover:bg-muted aria-pressed:bg-accent"
              >
                <span className="grid place-items-center rounded-lg bg-accent text-primary size-9 shrink-0">
                  <Icon size={17} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex gap-1 justify-between items-center flex-wrap text-[13px]">
                    <span>{labels[cat]}</span>
                    <strong className="font-semibold tabular-nums">{formatMoney(value)}</strong>
                  </span>
                  {totalAno > 0 && (
                    <span className="block h-1 mt-2 bg-muted rounded-full">
                      <span
                        className="block h-full bg-primary rounded-full"
                        style={{ width: (100 * value) / totalAno + '%' }}
                      />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
      <LancamentoDialog
        open={dialogOpen}
        anoPadrao={anoFiltro}
        mesPadrao={mes}
        filtro={categoriaFiltro}
        initial={editing}
        tipo={tipoAtivo}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
