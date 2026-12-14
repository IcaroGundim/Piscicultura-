'use client';

import { useMemo, useState } from 'react';
import { ChartColumn, ChevronDown } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CATEGORIAS_CUSTO, resumoMensal, totalPorCategoriaCustoPorMes } from '@/lib/lancamentos';
import { formatBRLCompact, formatMoney } from '@/lib/format';
import { CATEGORIA_CUSTO_COLORS, CATEGORIA_CUSTO_LABELS, type Lancamento } from '@/lib/types';

import { categoriaIcons } from '../categoriaIcons';

const series = [
  { key: 'custo', name: 'Custos', color: '#df5965' },
  { key: 'receita', name: 'Receitas', color: '#079b80' },
] as const;

function dadosMensais(lancamentos: Lancamento[], ano: number) {
  const custos = totalPorCategoriaCustoPorMes(lancamentos, ano);
  return resumoMensal(lancamentos, ano).map((mes, i) => ({
    ...mes,
    categorias: CATEGORIAS_CUSTO.map((categoria) => ({
      categoria,
      label: CATEGORIA_CUSTO_LABELS[categoria],
      valor: custos[categoria][i],
    }))
      .filter((c) => c.valor > 0)
      .sort((a, b) => b.valor - a.valor),
  }));
}

function BalaoMensal({
  mes,
  x,
  ano,
}: {
  mes: ReturnType<typeof dadosMensais>[number];
  x: string;
  ano: number;
}) {
  return (
    <div
      className="absolute z-20 w-76 max-w-full rounded-xl bg-[#1d293b] p-3 text-xs text-white shadow-xl tabular-nums @max-[620px]:left-1/2 @max-[620px]:-translate-x-1/2 @max-[620px]:bottom-1/2 @min-[620px]:top-1/2 @min-[620px]:-translate-y-1/2 @min-[620px]:left-(--tooltip-x)"
      style={
        {
          '--tooltip-x': 'clamp(0px, ' + x + ', 100% - 19rem)',
        } as React.CSSProperties
      }
    >
      <p className="mb-2 font-semibold">
        {mes.label} · {ano}
      </p>
      {series.map((s) => (
        <p key={s.key} className="flex items-center gap-2 leading-5 text-slate-200">
          <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
          {s.name}
          <strong className="ml-auto text-white">{formatMoney(mes[s.key])}</strong>
        </p>
      ))}
      {mes.categorias.length > 0 && (
        <div className="mt-2 border-t border-white/15 pt-2">
          <p className="mb-1 text-[11px] font-semibold text-teal-200">Custos por categoria</p>
          {mes.categorias.map((c) => {
            const Icon = categoriaIcons[c.categoria];
            return (
              <p key={c.categoria} className="flex items-center gap-2 leading-5 text-slate-200">
                <Icon
                  size={14}
                  aria-hidden="true"
                  className="shrink-0"
                  color={`color-mix(in srgb, ${CATEGORIA_CUSTO_COLORS[c.categoria]} 62%, white)`}
                />
                {c.label}
                <span className="ml-auto whitespace-nowrap font-medium text-white">
                  {formatMoney(c.valor)}
                </span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ComparativoMensal({
  lancamentos,
  ano,
}: {
  lancamentos: Lancamento[];
  ano: number;
}) {
  const [open, setOpen] = useState(true);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const data = useMemo(() => dadosMensais(lancamentos, ano), [lancamentos, ano]);
  const empty = data.every((d) => !d.custo && !d.receita);
  return (
    <section
      className="min-w-0 flex flex-col rounded-2xl bg-card border shadow-xs px-4 sm:px-5"
      aria-label="Comparativo mensal"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
        <h2 className="flex items-center gap-2 font-semibold text-base xl:text-lg tracking-tight mr-auto">
          <ChartColumn size={19} className="text-primary" />
          Custos e receitas por mês
        </h2>
        {open && (
          <div className="flex items-center gap-4 text-xs text-muted-foreground max-sm:order-last max-sm:w-full">
            {series.map((s) => (
              <span key={s.key} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                {s.name}
              </span>
            ))}
            <span className="border-l pl-4 tabular-nums">{ano}</span>
          </div>
        )}
        <button
          className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-primary"
          aria-label={open ? 'Recolher gráfico' : 'Expandir gráfico'}
          aria-expanded={open}
          aria-controls="comparativo-mensal"
          onClick={() => setOpen(!open)}
        >
          <ChevronDown size={17} className={open ? 'rotate-180' : ''} />
        </button>
      </div>
      <div id="comparativo-mensal" className="my-auto" hidden={!open}>
        {open &&
          (empty ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Registre custos ou receitas para comparar os meses de {ano}.
            </p>
          ) : (
            <div className="relative @container">
              <div ref={setPortal} className="pointer-events-none absolute inset-0 z-20" />
              <div
                className="overflow-x-auto pb-2"
                tabIndex={0}
                aria-label={'Valores mensais em reais de ' + ano}
              >
                <div className="min-w-[490px]">
                  <ResponsiveContainer
                    width="100%"
                    height={195}
                    initialDimension={{ width: 800, height: 195 }}
                  >
                    <BarChart
                      data={data}
                      margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
                      barGap={3}
                      barCategoryGap="20%"
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--border)"
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        dataKey="label"
                        interval={0}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={9}
                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      />
                      <YAxis
                        width={82}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={formatBRLCompact}
                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      />
                      <Tooltip
                        portal={portal}
                        content={({ active, activeIndex, coordinate }) => {
                          const i = Number(activeIndex);
                          const mes = data[i];
                          if (!active || !mes || !coordinate) return null;
                          return (
                            <BalaoMensal
                              mes={mes}
                              ano={ano}
                              x={coordinate.x + (i < 6 ? 'px + 22px' : 'px - 19rem - 22px')}
                            />
                          );
                        }}
                        cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
                      />
                      {series.map((s) => (
                        <Bar
                          key={s.key}
                          dataKey={s.key}
                          name={s.name}
                          fill={s.color}
                          maxBarSize={26}
                          radius={[4, 4, 0, 0]}
                          animationDuration={420}
                          animationBegin={0}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <table className="sr-only">
                <caption>Valores mensais de {ano}</caption>
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Custos</th>
                    <th>Receitas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((d) => (
                    <tr key={d.label}>
                      <th>{d.label}</th>
                      <td>
                        {formatMoney(d.custo)}
                        {d.categorias.map((c) => (
                          <div key={c.label}>
                            {c.label}: {formatMoney(c.valor)}
                          </div>
                        ))}
                      </td>
                      <td>{formatMoney(d.receita)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </section>
  );
}
