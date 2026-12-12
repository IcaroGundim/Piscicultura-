import { Wheat } from 'lucide-react';
import { PHASE_LABELS } from '@/lib/types';
import type { PhaseSummary } from '@/lib/hooks/useProduction';
import { format } from '@/lib/production';

export default function FeedCostChart({
  groups,
  total,
}: {
  groups: PhaseSummary[];
  total: number;
}) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6 shadow-xs flex flex-col">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="flex gap-2.5 items-center text-lg font-semibold tracking-tight">
          <Wheat className="text-primary" size={20} />
          Consumo de ração
        </h2>
        <span className="text-sm text-primary font-semibold">{format(total)} sacos/mês</span>
      </div>
      <div className="flex flex-col flex-1 justify-between gap-4 mt-5">
        {groups.map((g) => {
          const share = total ? (100 * g.feed) / total : 0;
          return (
            <div key={g.phase}>
              <div className="flex items-center justify-between gap-1 text-sm flex-wrap">
                <div className="font-medium">
                  {PHASE_LABELS[g.phase]}{' '}
                  <span className="text-xs ml-1 text-muted-foreground font-normal">
                    · {g.lots} {g.lots === 1 ? 'lote' : 'lotes'}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">
                  {format(g.feed)} sc/mês{' '}
                  <span className="text-xs text-muted-foreground font-normal inline-block text-right min-w-12">
                    {format(share, 1)}%
                  </span>
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="feed-bar h-full rounded-full"
                  style={{ background: g.color, width: share + '%' }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                {format(g.cycle)} sacos no ciclo
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
