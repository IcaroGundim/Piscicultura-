'use client';
import { TabTrack } from '@/components/ui/navigation-motion';

import { useMemo, useState } from 'react';
import {
  FileText,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  ReceiptText,
  FilterX,
  UserRound,
  CalendarDays,
  Layers,
} from 'lucide-react';
import { categoriaIcons } from './categoriaIcons';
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
  chaveResponsavel,
  isCusto,
  isReceita,
  responsaveisPagamento,
  totalLancamento,
  totalPorCategoriaCusto,
  totalPorCategoriaReceita,
} from '@/lib/lancamentos';
import { useStore, type VendaVinculo } from '@/lib/store';

import { CheckboxFilter, toggleFilter } from '@/components/ui/CheckboxFilter';
import { FilterSelect } from '@/components/ui/select';
import ConfirmPopover from '@/components/ui/ConfirmPopover';
import LancamentoDialog from './LancamentoDialog';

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
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoriaLancamento[]>([]);
  const [responsavelSelecao, setResponsavelSelecao] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Lancamento | null>(null);

  const categorias: CategoriaLancamento[] =
    tipoAtivo === 'receita' ? [...CATEGORIAS_RECEITA] : [...CATEGORIAS_CUSTO];

  const responsaveis = useMemo(
    () => (tipoAtivo === 'custo' ? responsaveisPagamento(lancamentos) : []),
    [lancamentos, tipoAtivo]
  );
  // Descarta seleções cujo responsável deixou de existir após uma edição ou exclusão.
  const responsavelFiltro = useMemo(
    () => responsavelSelecao.filter((r) => responsaveis.some((o) => o.value === r)),
    [responsavelSelecao, responsaveis]
  );
  const doResponsavel = useMemo(
    () =>
      responsavelFiltro.length
        ? lancamentos.filter((l) =>
            responsavelFiltro.includes(chaveResponsavel(l.responsavelPagamento))
          )
        : lancamentos,
    [lancamentos, responsavelFiltro]
  );

  const filtrados = useMemo(() => {
    const filtroTipo = tipoAtivo === 'receita' ? isReceita : isCusto;
    return doResponsavel
      .filter(filtroTipo)
      .filter((l) => l.ano === anoFiltro && (!mes || l.mes === mes))
      .filter((l) => !categoriaFiltro.length || categoriaFiltro.includes(l.categoria))
      .sort((a, b) => b.mes - a.mes || b.id.localeCompare(a.id));
  }, [doResponsavel, mes, anoFiltro, categoriaFiltro, tipoAtivo]);

  const totaisAno: Partial<Record<CategoriaLancamento, number>> = useMemo(() => {
    const doAno = doResponsavel.filter((l) => l.ano === anoFiltro && (!mes || l.mes === mes));
    return tipoAtivo === 'receita'
      ? totalPorCategoriaReceita(doAno)
      : totalPorCategoriaCusto(doAno);
  }, [doResponsavel, mes, anoFiltro, tipoAtivo]);

  const totalAno = Object.values(totaisAno).reduce((s, v) => s + v, 0);

  const temDadosDoTipo = useMemo(
    () => lancamentos.some(tipoAtivo === 'receita' ? isReceita : isCusto),
    [lancamentos, tipoAtivo]
  );

  const handleTipoChange = (next: TipoLancamento) => {
    setTipoAtivo(next);
    setCategoriaFiltro([]);
    setResponsavelSelecao([]);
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
    if (categoriaFiltro.length && !categoriaFiltro.includes(input.categoria))
      setCategoriaFiltro([...categoriaFiltro, input.categoria]);
    const responsavel = chaveResponsavel(input.responsavelPagamento);
    if (responsavelFiltro.length && !responsavelFiltro.includes(responsavel))
      setResponsavelSelecao([...responsavelFiltro, responsavel]);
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
  const resultsKey = [tipoAtivo, mes, categoriaFiltro, responsavelFiltro, anoFiltro].join('-');
  const filtered = categoriaFiltro.length > 0 || responsavelFiltro.length > 0 || mes !== 0;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(310px,29%)]">
      <section
        aria-label="Lista de lançamentos"
        className="@container self-start flex flex-col min-w-0 bg-card rounded-2xl border shadow-xs overflow-hidden"
      >
        <div className="p-4 @min-[700px]:px-5 border-b flex flex-col @min-[500px]:flex-row @min-[500px]:items-center gap-3 @min-[900px]:gap-4 flex-wrap">
          <TabTrack
            label="Tipo de lançamento"
            tone="surface"
            className="flex p-1 bg-muted rounded-lg shrink-0"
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
          <div
            className={cn(
              'flex gap-2 @min-[500px]:ml-auto',
              isReceitaAtivo && '@min-[900px]:order-last'
            )}
          >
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
              className="flex items-center justify-center flex-1 whitespace-nowrap h-10 px-4 text-sm font-semibold rounded-lg bg-primary text-white hover:bg-teal-800 gap-2"
            >
              <Plus size={16} />
              {novoLabel}
            </button>
          </div>
          <div
            className={cn(
              'flex items-center gap-2 min-w-0 w-full @max-[340px]:grid @max-[340px]:grid-cols-[1fr_auto]',
              isReceitaAtivo
                ? '@min-[900px]:w-auto @min-[900px]:flex-1 @min-[900px]:border-l @min-[900px]:pl-4'
                : '@max-[500px]:flex-wrap'
            )}
          >
            {' '}
            <FilterSelect<number>
              label="Mês"
              value={mes}
              onChange={setMes}
              icon={<CalendarDays className="text-primary @max-[450px]:hidden" />}
              className={cn(
                'min-w-0 @max-[340px]:col-start-1 flex-1 @min-[500px]:flex-none @min-[500px]:w-44 data-[size=default]:h-10 @max-[450px]:text-xs @max-[450px]:px-2',
                !isReceitaAtivo && '@max-[500px]:basis-2/5 @min-[500px]:@max-[640px]:w-36'
              )}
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
            <CheckboxFilter<CategoriaLancamento>
              allLabel="Todas as categorias"
              plural="categorias"
              label="Categoria"
              value={categoriaFiltro}
              onChange={setCategoriaFiltro}
              icon={<Layers className="text-primary @max-[450px]:hidden" />}
              className={cn(
                'min-w-0 flex-[1.2] @min-[340px]:max-w-64 @max-[340px]:col-start-1 @max-[450px]:text-xs @max-[450px]:px-2',
                !isReceitaAtivo && '@max-[500px]:basis-2/5'
              )}
              options={categorias.map((c) => {
                const Icon = categoriaIcons[c];
                return { value: c, label: labels[c], icon: <Icon className="text-primary" /> };
              })}
            />
            {!isReceitaAtivo && (
              <CheckboxFilter<string>
                allLabel="Todos os responsáveis"
                plural="responsáveis"
                label="Responsável pelo pagamento"
                value={responsavelFiltro}
                onChange={setResponsavelSelecao}
                icon={<UserRound className="text-primary @max-[450px]:hidden" />}
                className="min-w-0 flex-[1.2] @min-[500px]:max-w-64 @max-[500px]:basis-[calc(100%-3rem)] @max-[340px]:col-start-1 @max-[450px]:text-xs @max-[450px]:px-2"
                options={responsaveis}
              />
            )}
            {filtered && (
              <button
                aria-label="Limpar filtros"
                title="Limpar filtros"
                className="text-primary rounded-lg size-9 shrink-0 grid place-items-center hover:bg-accent @max-[340px]:col-start-2 @max-[340px]:row-start-1 @max-[340px]:row-span-2"
                onClick={() => {
                  setMes(0);
                  setCategoriaFiltro([]);
                  setResponsavelSelecao([]);
                }}
              >
                <FilterX size={17} />
              </button>
            )}
          </div>{' '}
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
                ? 'Altere ou limpe os filtros para ver outros registros.'
                : isReceitaAtivo
                  ? 'Registre uma venda para acompanhar as receitas.'
                  : 'Registre despesas com ração, insumos e mão de obra.'}
            </p>
          </div>
        ) : (
          <div
            key={resultsKey}
            role="region"
            aria-label="Registros de lançamentos"
            tabIndex={0}
            className="results-in max-h-[min(52dvh,26rem)] overflow-auto @min-[680px]:scroll-pt-11 [scrollbar-width:thin] [scrollbar-color:var(--color-primary)_transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            <table className="w-full text-sm @max-[680px]:block">
              <thead className="@max-[680px]:sr-only @min-[680px]:sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
                <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:font-medium text-right">
                  <th className="text-left pl-5!">Categoria e descrição</th>
                  <th className="text-left">Mês</th>
                  <th>Qtd.</th>
                  <th>Preço un.</th>
                  <th>Total</th>
                  <th className="text-center pr-5! w-24">Ações</th>
                </tr>
              </thead>
              <tbody className="@max-[680px]:block divide-y divide-border/60 tabular-nums">
                {filtrados.map((l) => {
                  const catLabel = labels[l.categoria] ?? l.categoria;
                  const Icon = categoriaIcons[l.categoria] ?? ReceiptText;
                  return (
                    <tr
                      key={l.id}
                      className="hover:bg-muted/30 @min-[680px]:[&>td]:px-3 @min-[680px]:[&>td]:py-3 @max-[680px]:grid @max-[680px]:grid-cols-[auto_1fr_auto] @max-[680px]:px-4 @max-[680px]:py-3 @max-[680px]:items-center @max-[680px]:gap-y-1"
                    >
                      <td className="@min-[680px]:pl-5! col-span-2 min-w-0">
                        <div className="flex items-center gap-3">
                          <span className="grid place-items-center rounded-lg size-9 shrink-0 bg-accent text-primary">
                            <Icon size={17} />
                          </span>
                          <div className="min-w-0">
                            <span className="font-medium">{catLabel}</span>
                            {l.responsavelPagamento && !isReceitaAtivo && (
                              <span className="mt-1 flex items-center gap-1 text-xs font-medium text-primary">
                                <UserRound size={13} aria-hidden className="shrink-0" />
                                <span className="max-w-72 [overflow-wrap:anywhere]">
                                  Pago por {l.responsavelPagamento}
                                </span>
                              </span>
                            )}
                            {l.descricao && (
                              <span className="mt-0.5 block max-w-72 [overflow-wrap:anywhere] text-xs text-muted-foreground">
                                {l.descricao}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted-foreground whitespace-nowrap text-xs row-start-2 col-span-2 @min-[340px]:@max-[680px]:pl-12 @min-[680px]:text-[13px]">
                        {MONTH_LABELS_SHORT[l.mes - 1]}/{l.ano}
                      </td>
                      <td className="text-right whitespace-nowrap @max-[680px]:text-xs @min-[340px]:@max-[680px]:pl-12 row-start-3">
                        {l.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                        <span className="ml-1 text-xs text-muted-foreground">
                          {CATEGORIA_UNIDADES[l.categoria]}
                        </span>
                      </td>
                      <td className="row-start-3 @max-[400px]:col-span-2 whitespace-nowrap @min-[680px]:text-right @max-[680px]:text-xs">
                        <span className="@min-[680px]:hidden mx-1 text-muted-foreground">×</span>
                        {formatMoney(l.precoUnitario)}
                      </td>
                      <td
                        className={cn(
                          'text-right font-semibold whitespace-nowrap row-start-2 @min-[400px]:row-span-2 col-start-3',
                          isReceitaAtivo ? 'text-emerald-700' : 'text-foreground'
                        )}
                      >
                        {formatMoney(totalLancamento(l))}
                      </td>
                      <td className="row-start-1 col-start-3 @min-[680px]:pr-5!">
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
            {filtrados.length} {filtrados.length === 1 ? 'registro' : 'registros'}
          </span>
          <span className="font-semibold tabular-nums text-base">
            <span className="text-xs font-medium text-muted-foreground mr-2">
              {filtered ? 'Subtotal' : 'Total'}
            </span>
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
            const Icon = categoriaIcons[cat],
              value = totaisAno[cat] ?? 0;
            return (
              <button
                key={cat}
                onClick={() => setCategoriaFiltro(toggleFilter(categoriaFiltro, cat))}
                aria-pressed={categoriaFiltro.includes(cat)}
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
        filtro={categoriaFiltro.length === 1 ? categoriaFiltro[0] : 'todas'}
        initial={editing}
        tipo={tipoAtivo}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
