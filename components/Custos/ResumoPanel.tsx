'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import type { Lancamento } from '@/lib/types';
import { composicaoPorCategoria, resumoAnual, resumoMensal } from '@/lib/lancamentos';

// Charts carregam o recharts (lib pesada) sob demanda e apenas no cliente —
// fora do bundle inicial e sem render no servidor (onde o ResponsiveContainer
// não tem dimensões e emite avisos de width/height -1).
const ChartSkeleton = () => (
  <div className="min-h-[300px] w-full animate-pulse rounded-2xl border border-border bg-muted/30" />
);

const ResultadoChart = dynamic(() => import('./charts/ResultadoChart'), {
  ssr: false,
  loading: ChartSkeleton,
});
const ComposicaoChart = dynamic(() => import('./charts/ComposicaoChart'), {
  ssr: false,
  loading: ChartSkeleton,
});
const TendenciaChart = dynamic(() => import('./charts/TendenciaChart'), {
  ssr: false,
  loading: ChartSkeleton,
});
const MargemChart = dynamic(() => import('./charts/MargemChart'), {
  ssr: false,
  loading: ChartSkeleton,
});

export type Granularidade = 'mensal' | 'anual';

interface ResumoPanelProps {
  lancamentos: Lancamento[];
  granularidade: Granularidade;
  ano: number;
}

export default function ResumoPanel({ lancamentos, granularidade, ano }: ResumoPanelProps) {
  const isMensal = granularidade === 'mensal';

  const serie = useMemo(
    () => (isMensal ? resumoMensal(lancamentos, ano) : resumoAnual(lancamentos)),
    [isMensal, lancamentos, ano]
  );

  // Composição: filtra pelo ano no modo mensal; agrega todos os anos no modo anual.
  const composicaoAno = isMensal ? ano : undefined;
  const custoFatias = useMemo(
    () => composicaoPorCategoria(lancamentos, 'custo', composicaoAno),
    [lancamentos, composicaoAno]
  );
  const receitaFatias = useMemo(
    () => composicaoPorCategoria(lancamentos, 'receita', composicaoAno),
    [lancamentos, composicaoAno]
  );

  const tendenciaLegenda = isMensal ? `ao longo de ${ano}` : 'por ano';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ResultadoChart data={serie} />
      <ComposicaoChart custo={custoFatias} receita={receitaFatias} />
      <TendenciaChart data={serie} legenda={tendenciaLegenda} />
      <MargemChart data={serie} legenda={tendenciaLegenda} />
    </div>
  );
}
