'use client';
import { TabTrack, MotionPanel } from '@/components/ui/navigation-motion';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { LayoutDashboard, ArrowRightLeft } from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import type { Phase } from '@/lib/production';
import { useProduction } from '@/lib/hooks/useProduction';
import FeedCostChart from '@/components/Financeiro/FeedCostChart';
import RevenueDistribution from '@/components/Financeiro/RevenueDistribution';
import TankFinancialTable from '@/components/Financeiro/TankFinancialTable';

const loading = () => (
  <div className="h-80 rounded-2xl bg-muted animate-pulse" aria-label="Carregando dados" />
);
const FishCountChart = dynamic(() => import('@/components/Financeiro/FishCountChart'), {
  ssr: false,
  loading,
});
const TransfersTimeline = dynamic(() => import('@/components/Financeiro/TransfersTimeline'), {
  ssr: false,
  loading,
});
const AdjustmentsHistory = dynamic(() => import('@/components/Financeiro/AdjustmentsHistory'), {
  ssr: false,
  loading,
});

export default function FinanceiroPage() {
  const { rows, groups, totals } = useProduction();
  const [history, setHistory] = useState(false);
  const [phase, setPhase] = useState<Phase | 'todos'>('todos');
  const selected = rows.filter((r) => phase === 'todos' || phase === r.phase);
  return (
    <div className="mx-auto max-w-[1600px] min-w-0 px-4 py-5 lg:px-10 md:py-7 space-y-5">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Dados de produção</h1>
        <TabTrack
          label="Dados de produção"
          tone="solid"
          className="flex border bg-card p-1 rounded-xl shadow-xs max-sm:w-full"
        >
          {[
            { label: 'Visão geral', icon: LayoutDashboard, value: false },
            { label: 'Movimentações', icon: ArrowRightLeft, value: true },
          ].map(({ label, icon: Icon, value }) => (
            <button
              key={label}
              aria-pressed={history === value}
              onClick={() => setHistory(value)}
              className="flex flex-1 justify-center items-center gap-2 whitespace-nowrap rounded-lg px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-primary aria-pressed:text-white"
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </TabTrack>
      </div>
      <MotionPanel className="space-y-5" step={Number(history)}>
        {history ? (
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
            <ErrorBoundary>
              <TransfersTimeline />
            </ErrorBoundary>
            <ErrorBoundary>
              <AdjustmentsHistory />
            </ErrorBoundary>
          </div>
        ) : (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <ErrorBoundary>
                <RevenueDistribution groups={groups} total={totals.weight} />
              </ErrorBoundary>
              <ErrorBoundary>
                <FeedCostChart groups={groups} total={totals.feed} />
              </ErrorBoundary>
            </div>
            <ErrorBoundary>
              <FishCountChart rows={selected} phase={phase} onPhaseChange={setPhase} />
            </ErrorBoundary>
            <ErrorBoundary>
              <TankFinancialTable rows={selected} phase={phase} />
            </ErrorBoundary>
          </>
        )}
      </MotionPanel>
    </div>
  );
}
