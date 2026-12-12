'use client';
import { TabTrack } from '@/components/ui/navigation-motion';
import { FilterSelect } from '@/components/ui/select';

import { useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { ChartColumn } from 'lucide-react';
import { PHASE_LABELS } from '@/lib/types';
import { useStore } from '@/lib/store';
import { format, phases, summarize, type ProductionRow, type Phase } from '@/lib/production';

const metrics = [
  { key: 'fish', label: 'Peixes', unit: 'peixes' },
  { key: 'weight', label: 'Biomassa', unit: 'kg' },
  { key: 'feed', label: 'Ração/mês', unit: 'sc/mês' },
] as const;
type Filter = Phase | 'todos';
export default function FishCountChart({
  rows,
  phase,
  onPhaseChange,
}: {
  rows: ProductionRow[];
  phase: Filter;
  onPhaseChange: (phase: Filter) => void;
}) {
  const colors = useStore((s) => s.phaseColors);
  const [metric, setMetric] = useState<(typeof metrics)[number]>(metrics[0]);
  const data = rows
    .map((r) => ({
      name: String(r.id).padStart(2, '0'),
      value: r[metric.key],
      fill: colors[r.phase],
      phase: r.phase,
    }))
    .sort((a, b) => b.value - a.value);
  const totals = summarize(rows);
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6 shadow-xs">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <ChartColumn size={20} className="text-primary" />
            Comparativo por tanque
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {format(totals[metric.key])} {metric.unit} em {rows.length}{' '}
            {rows.length === 1 ? 'tanque' : 'tanques'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
          <TabTrack
            label="Métrica por tanque"
            tone="surface"
            className="flex p-1 bg-muted rounded-lg max-sm:w-full"
          >
            {metrics.map((m) => (
              <button
                key={m.key}
                onClick={() => setMetric(m)}
                aria-pressed={metric === m}
                className="flex-1 whitespace-nowrap text-xs sm:text-sm font-medium px-2 sm:px-3 py-1.5 text-muted-foreground hover:text-primary rounded-md aria-pressed:bg-card aria-pressed:shadow-xs aria-pressed:text-primary"
              >
                {m.label}
              </button>
            ))}
          </TabTrack>
          <FilterSelect<Filter>
            label="Filtrar gráfico e tabela por fase"
            value={phase}
            onChange={onPhaseChange}
            className="data-[size=default]:h-10 sm:w-44"
            options={[
              { value: 'todos', label: 'Todas as fases' },
              ...phases.map((p) => ({ value: p, label: PHASE_LABELS[p] })),
            ]}
          />
        </div>
      </div>
      {data.length ? (
        <>
          <div className="mt-5 overflow-x-auto" tabIndex={0} aria-label="Gráfico por tanque">
            <div style={{ minWidth: data.length * 58 + 60 }}>
              <ResponsiveContainer
                width="100%"
                height={255}
                initialDimension={{ width: 640, height: 255 }}
              >
                <BarChart data={data} margin={{ top: 24, right: 6, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(n) => 'T' + n}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(v) => format(v)}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--muted)' }}
                    labelFormatter={(n) => 'Tanque ' + n}
                    formatter={(v) => [format(Number(v)) + ' ' + metric.unit, metric.label]}
                    contentStyle={{ borderRadius: 10, fontSize: 13 }}
                  />
                  <Bar
                    dataKey="value"
                    maxBarSize={42}
                    radius={[6, 6, 0, 0]}
                    isAnimationActive="auto"
                    animationDuration={420}
                    animationEasing="ease-out"
                  >
                    <LabelList
                      dataKey="value"
                      position="top"
                      fill="var(--foreground)"
                      fontSize={11}
                      fontWeight={500}
                      formatter={(v) => format(Number(v), 1)}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
            {phases.map((p) => {
              const group = rows.filter((r) => r.phase === p);
              return (
                group.length > 0 && (
                  <span
                    key={p}
                    className="inline-flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <span className="size-2.5 rounded-full" style={{ background: colors[p] }} />
                    {PHASE_LABELS[p]}{' '}
                    <strong className="font-semibold text-foreground">
                      {format(summarize(group)[metric.key])} {metric.unit}
                    </strong>
                  </span>
                )
              );
            })}
          </div>
        </>
      ) : (
        <p className="py-10 text-center text-muted-foreground">Nenhum tanque nesta fase.</p>
      )}
    </section>
  );
}
