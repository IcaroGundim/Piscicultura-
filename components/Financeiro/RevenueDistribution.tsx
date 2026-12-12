import { ChartPie } from 'lucide-react';
import { PHASE_LABELS } from '@/lib/types';
import type { PhaseSummary } from '@/lib/hooks/useProduction';
import { format } from '@/lib/production';

export default function RevenueDistribution({
  groups,
  total,
}: {
  groups: PhaseSummary[];
  total: number;
}) {
  const segments = groups.filter((g) => g.weight > 0);
  return (
    <section className="@container rounded-2xl border bg-card p-5 sm:p-6 shadow-xs">
      <h2 className="flex items-center gap-2.5 font-semibold text-lg tracking-tight">
        <ChartPie className="text-primary" size={20} />
        Biomassa por fase
      </h2>
      <div className="flex flex-col @min-[440px]:flex-row items-center gap-6 @min-[520px]:gap-10 mt-5">
        <div className="relative grid place-items-center size-48 @min-[440px]:size-42 @min-[520px]:size-48 shrink-0">
          <svg
            className="absolute inset-0 size-full -rotate-90"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            <circle cx="50" cy="50" r="44" stroke="var(--muted)" strokeWidth="11" fill="none" />
            {segments.map((g, i) => {
              const start = (segments.slice(0, i).reduce((s, x) => s + x.weight, 0) / total) * 100;
              const share = (g.weight / total) * 100;
              const gap = segments.length === 1 ? 0 : Math.min(0.65, share / 3);
              return (
                <circle
                  key={g.phase}
                  cx="50"
                  cy="50"
                  r="44"
                  className="biomass-segment"
                  pathLength={100}
                  stroke={g.color}
                  strokeWidth="11"
                  strokeDasharray={`${share - gap} 100`}
                  strokeDashoffset={-start}
                  fill="none"
                />
              );
            })}
          </svg>
          <div className="text-center">
            <strong className="block text-xl tracking-tight">{format(total)}</strong>
            <span className="text-xs text-muted-foreground">kg no total</span>
          </div>
        </div>
        <ul className="w-full divide-y">
          {groups.map((g) => (
            <li
              key={g.phase}
              className="py-2.5 flex justify-between gap-2 items-center text-sm tabular-nums"
            >
              <div>
                <div className="flex gap-2 items-center font-medium">
                  <span className="size-2.5 rounded-full" style={{ background: g.color }} />
                  {PHASE_LABELS[g.phase]}
                </div>
                <div className="pl-[18px] mt-0.5 text-xs text-muted-foreground">
                  {format(g.fish)} peixes
                </div>
              </div>
              <div className="text-right">
                <strong className="font-semibold">{format(g.weight)} kg</strong>
                <div className="mt-0.5 text-muted-foreground text-xs">
                  {format(total ? (100 * g.weight) / total : 0, 1)}%
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
