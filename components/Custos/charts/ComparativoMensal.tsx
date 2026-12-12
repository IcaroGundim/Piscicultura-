'use client';

import { useMemo, useState } from 'react';
import { ChartColumn, ChevronDown } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { resumoMensal } from '@/lib/lancamentos';
import { formatBRLCompact, formatMoney } from '@/lib/format';
import type { Lancamento } from '@/lib/types';
import { ChartTooltip } from './chartTooltip';

const series = [
  { key: 'custo', name: 'Custos', color: '#df5965' },
  { key: 'receita', name: 'Receitas', color: '#079b80' },
] as const;

export default function ComparativoMensal({
  lancamentos,
  ano,
}: {
  lancamentos: Lancamento[];
  ano: number;
}) {
  const [open, setOpen] = useState(true);
  const data = useMemo(() => resumoMensal(lancamentos, ano), [lancamentos, ano]);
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
            <>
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
                        width={68}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={formatBRLCompact}
                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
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
                      <td>{formatMoney(d.custo)}</td>
                      <td>{formatMoney(d.receita)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ))}
      </div>
    </section>
  );
}
