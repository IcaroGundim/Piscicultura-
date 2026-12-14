'use client';
import dynamic from 'next/dynamic';
import { TabTrack, MotionPanel } from '@/components/ui/navigation-motion';
import { FilterSelect } from '@/components/ui/select';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import {
  anosDisponiveis,
  custoMedioMensal,
  receitaTotalAnual,
  totalDespesasAnuais,
} from '@/lib/lancamentos';
import { formatMoney } from '@/lib/format';
import {
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  CalendarDays,
  ChartColumn,
  SlidersHorizontal,
  ReceiptText,
} from 'lucide-react';
import ConfiguracoesPanel from '@/components/Custos/ConfiguracoesPanel';
import LancamentosPanel from '@/components/Custos/LancamentosPanel';
import ResumoPanel, { type Granularidade } from '@/components/Custos/ResumoPanel';

const ComparativoMensal = dynamic(() => import('./charts/ComparativoMensal'), {
  ssr: false,
  loading: () => (
    <div className="h-60 rounded-2xl bg-muted animate-pulse" aria-label="Carregando gráfico" />
  ),
});
const tabs = [
  { id: 'lancamentos', label: 'Lançamentos', icon: ReceiptText },
  { id: 'resumo', label: 'Resumo', icon: ChartColumn },
  { id: 'config', label: 'Premissas', icon: SlidersHorizontal },
] as const;

export default function CustosDashboard({ persistente }: { persistente: boolean }) {
  const custos = useStore((s) => s.activeCustos);
  const location = useStore((s) => s.activeLocation);
  const premissas = useStore((s) => s.activePremissas);
  const update = useStore((s) => s.updatePremissas);
  const status = useStore((s) => s.saveStatus);
  const updated = useStore((s) => s.updatedAt);
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('lancamentos');
  const [granularity, setGranularity] = useState<Granularidade>('mensal');
  const [year, setYear] = useState(() => new Date().getFullYear());
  const years = anosDisponiveis(custos.lancamentos);
  if (!years.length) years.push(new Date().getFullYear());
  const ano = years.includes(year) ? year : years[0];
  const showChart = tab === 'lancamentos';
  const all = tab === 'resumo' && granularity === 'anual';
  const entries = custos.lancamentos.filter((l) => all || l.ano === ano);
  const yearPicker = (
    <FilterSelect<number>
      label="Ano de referência"
      value={ano}
      onChange={setYear}
      className="data-[size=default]:h-10 font-medium max-sm:w-fit"
      icon={<CalendarDays className="text-primary" />}
      options={years.map((y) => ({ value: y, label: String(y) }))}
    />
  );
  const costs = totalDespesasAnuais(entries);
  const media = tab === 'resumo' ? custoMedioMensal(entries) : null;
  const income = receitaTotalAnual(entries);
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 lg:px-10 md:py-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Custos e receitas</h1>
        <TabTrack
          label="Custos e receitas"
          tone="solid"
          className="flex items-center gap-1 border p-1 bg-white rounded-xl shadow-xs max-sm:w-full"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg px-1 py-2 sm:px-4 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-primary aria-pressed:text-white"
            >
              <Icon size={16} className="hidden sm:block" />
              {label}
            </button>
          ))}
        </TabTrack>
      </div>
      {(tab !== 'config' || persistente) && (
        <div className="flex items-center gap-3 flex-wrap">
          {tab !== 'config' && (
            <>
              {tab === 'resumo' && (
                <TabTrack
                  label="Período"
                  tone="surface"
                  className="flex bg-muted border rounded-lg p-1"
                >
                  {(['mensal', 'anual'] as const).map((g) => (
                    <button
                      key={g}
                      aria-pressed={granularity === g}
                      onClick={() => setGranularity(g)}
                      className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground aria-pressed:text-primary aria-pressed:bg-white aria-pressed:shadow-xs"
                    >
                      {g === 'mensal' ? 'Mensal' : 'Anual'}
                    </button>
                  ))}
                </TabTrack>
              )}
              {all ? (
                <span className="text-sm text-muted-foreground">Todos os anos</span>
              ) : (
                yearPicker
              )}
              <span className="text-sm text-muted-foreground">
                {entries.length} {entries.length === 1 ? 'lançamento' : 'lançamentos'}
              </span>
            </>
          )}
          <span role="status" className="sm:ml-auto text-xs text-muted-foreground">
            {!persistente
              ? null
              : status === 'saving'
                ? 'Salvando…'
                : status === 'error' || status === 'conflict'
                  ? 'Falha ao salvar'
                  : updated
                    ? 'Última gravação em ' +
                      new Date(updated).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : ''}
          </span>
        </div>
      )}
      {tab !== 'config' && (
        <div
          className={
            showChart
              ? 'grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:has-[button[aria-expanded=false]]:grid-cols-1 lg:has-[button[aria-expanded=false]]:[&>dl]:grid-cols-3 lg:has-[button[aria-expanded=false]]:[&>dl>div:first-child]:col-span-1'
              : ''
          }
        >
          <dl
            className={
              'metric-strip grid grid-cols-2 gap-3 ' +
              (showChart ? 'md:grid-cols-3 lg:grid-cols-2' : 'lg:grid-cols-4 lg:gap-5')
            }
          >
            {[
              {
                label: 'Resultado',
                value: income - costs,
                icon: Wallet,
                style:
                  'bg-[#094859] bg-[url(/lago.svg)] bg-right-bottom bg-no-repeat bg-[length:auto_100%] text-white' +
                  (showChart ? ' max-md:col-span-2' : ''),
                tone: 'text-[#8be7d5]',
              },
              {
                label: 'Custos',
                value: costs,
                icon: ArrowUpRight,
                style: 'bg-card border',
                tone: 'text-rose-600 bg-rose-50',
              },
              {
                label: 'Receitas',
                value: income,
                icon: ArrowDownLeft,
                style: 'bg-card border',
                tone: 'text-emerald-700 bg-emerald-50',
              },
              ...(media
                ? [
                    {
                      label: 'Custo médio mensal',
                      value: media.valor,
                      icon: CalendarDays,
                      style: 'bg-card border',
                      tone: 'text-primary bg-accent',
                      detail:
                        media.meses === 0
                          ? 'Sem custos registrados'
                          : media.meses === 1
                            ? '1 mês com custos'
                            : media.meses + ' meses com custos',
                    },
                  ]
                : []),
            ].map(({ label, value, icon: Icon, style, tone, detail }, i) => (
              <div
                key={label}
                className={
                  'relative isolate overflow-hidden rounded-2xl p-4 xl:px-5 lg:py-5 shadow-xs flex flex-col @container ' +
                  (showChart ? 'justify-center ' : 'justify-start ') +
                  style +
                  (showChart && i === 0 ? ' lg:col-span-2' : '')
                }
              >
                {i === 0 && (
                  <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#094859] from-48% to-transparent" />
                )}
                <dt className="flex gap-2 items-center font-medium text-sm">
                  <span className={'rounded-lg p-1.5 ' + tone}>
                    <Icon size={18} />
                  </span>
                  {label}
                </dt>
                <dd className="mt-2 text-lg @min-[175px]:text-xl @min-[210px]:text-2xl @min-[270px]:text-[28px] font-semibold tracking-tight tabular-nums break-words">
                  {formatMoney(value)}
                  {detail && (
                    <span className="block mt-1 text-xs font-normal tracking-normal text-muted-foreground">
                      {detail}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {showChart && <ComparativoMensal ano={ano} lancamentos={custos.lancamentos} />}
        </div>
      )}
      <MotionPanel step={tabs.findIndex((t) => t.id === tab)} scope={granularity + ano}>
        {tab === 'lancamentos' && (
          <LancamentosPanel
            key={location}
            lancamentos={custos.lancamentos}
            anoFiltro={ano}
            setAnoFiltro={setYear}
          />
        )}
        {tab === 'resumo' && (
          <ResumoPanel lancamentos={custos.lancamentos} granularidade={granularity} ano={ano} />
        )}
        {tab === 'config' && (
          <ConfiguracoesPanel
            key={location}
            ano={ano}
            yearPicker={yearPicker}
            onOpenEntries={() => setTab('lancamentos')}
            premissas={premissas}
            custos={{ ...custos, lancamentos: entries }}
            onSetPremissa={(key, value) => update({ [key]: value })}
          />
        )}
      </MotionPanel>
    </div>
  );
}
