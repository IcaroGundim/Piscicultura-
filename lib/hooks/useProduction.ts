import { useMemo } from 'react';
import { useStore } from '@/lib/store';
import { productionRows, summarize, phases } from '../production';
export type PhaseSummary = ReturnType<typeof useProduction>['groups'][number];
export function useProduction() {
  const tanks = useStore((s) => s.activeTanks);
  const bercario = useStore((s) => s.activeBercarioLotes);
  const recria = useStore((s) => s.activeRecriaLotes);
  const engorda = useStore((s) => s.activeEngordaLotes);
  const colors = useStore((s) => s.phaseColors);
  return useMemo(() => {
    const rows = productionRows(tanks, { bercario, recria, engorda });
    const groups = phases.map((phase) => ({
      phase,
      color: colors[phase],
      ...summarize(rows.filter((row) => row.phase === phase)),
    }));
    return {
      tanks,
      rows,
      totals: summarize(rows),
      area: tanks.reduce((a, t) => a + t.area_m2, 0),
      groups,
    };
  }, [tanks, bercario, recria, engorda, colors]);
}
