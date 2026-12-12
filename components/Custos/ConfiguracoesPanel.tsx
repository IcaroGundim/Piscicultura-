'use client';

import type { ReactNode } from 'react';
import { ArrowUpRight, ChartPie, ReceiptText, Target, TrendingUp } from 'lucide-react';
import { composicaoPorCategoria, totalDespesasAnuais } from '@/lib/lancamentos';
import { formatMoney, formatPercent } from '@/lib/format';
import type { Custos, Premissas } from '@/lib/types';
import PremissaField from './PremissaField';
import PhaseFlow from './PhaseFlow';

interface Props {
  premissas: Premissas;
  custos: Custos;
  ano: number;
  yearPicker: ReactNode;
  onOpenEntries: () => void;
  onSetPremissa: (key: keyof Premissas, value: number) => void;
}

const fields = [
  ['producao_anual', 'Produção anual', 'kg/ano'],
  ['preco_venda', 'Preço de venda', 'R$/kg'],
  ['ciclos_ano', 'Ciclos por ano', 'ciclos'],
  ['conversao_alimentar', 'Conversão alimentar', 'kg/kg'],
] as const;

export default function ConfiguracoesPanel({
  premissas,
  custos,
  ano,
  yearPicker,
  onOpenEntries,
  onSetPremissa,
}: Props) {
  const costs = composicaoPorCategoria(custos.lancamentos, 'custo');
  const total = totalDespesasAnuais(custos.lancamentos);
  const revenue = premissas.producao_anual * premissas.preco_venda;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(340px,1fr)] items-start">
      <div className="min-w-0 space-y-5">
        <section className="rounded-2xl border shadow-xs bg-card p-4 sm:p-6">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <Target className="text-primary" size={20} />
            Planejamento anual
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            As premissas valem para toda a unidade, independentemente do ano selecionado.
          </p>
          <div className="mt-5 grid sm:grid-cols-2 gap-4 sm:gap-x-6">
            {fields.map(([key, label, unit]) => (
              <PremissaField
                key={key}
                label={label}
                unit={unit}
                value={premissas[key]}
                onChange={(v) => onSetPremissa(key, v)}
              />
            ))}
          </div>
        </section>
        <PhaseFlow premissas={premissas} onChange={onSetPremissa} />
      </div>
      <aside className="min-w-0 space-y-5">
        <section className="relative overflow-hidden rounded-2xl text-white bg-[#094859] p-5 sm:p-6">
          <div className="absolute inset-0 bg-[url('/lago.svg')] bg-right-bottom bg-no-repeat bg-[length:auto_100%] [mask-image:linear-gradient(to_right,transparent_35%,black)]" />
          <div className="relative">
            <h2 className="flex items-center gap-2 font-medium text-sm">
              <TrendingUp size={18} className="text-[#8be7d5]" />
              Receita bruta projetada
            </h2>
            <p
              key={revenue}
              className="results-in my-2 text-2xl xl:text-[28px] font-semibold tracking-tight tabular-nums break-words"
            >
              {formatMoney(revenue)}
            </p>
            <p className="text-sm text-teal-50">
              {premissas.producao_anual.toLocaleString('pt-BR')} kg/ano ×{' '}
              {formatMoney(premissas.preco_venda)}/kg
            </p>
          </div>
        </section>
        <section className="rounded-2xl border bg-card shadow-xs p-4 sm:p-6">
          <div className="flex items-center flex-wrap justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <ChartPie size={19} className="text-primary" />
              Custos por categoria
            </h2>
            {yearPicker}
          </div>
          <div className="mt-5 pb-4 border-b">
            <p className="text-sm text-muted-foreground">Total lançado em {ano}</p>
            <p className="mt-1 font-semibold text-2xl tracking-tight tabular-nums">
              {formatMoney(total)}
            </p>
          </div>
          {costs.length ? (
            <ul className="space-y-4 py-5">
              {costs.map((c) => {
                const percent = (c.valor / total) * 100;
                return (
                  <li key={c.categoria}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span>{c.label}</span>
                      <span className="text-right font-medium tabular-nums">
                        {formatMoney(c.valor)}{' '}
                        <span className="text-xs text-muted-foreground ml-1">
                          {formatPercent(percent)}
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="feed-bar h-full rounded-full"
                        style={{ width: percent + '%', backgroundColor: c.color }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-7 text-center">
              <div className="mx-auto grid place-items-center rounded-full bg-accent text-primary size-12 mb-3">
                <ReceiptText size={22} />
              </div>
              <h3 className="font-semibold text-sm">Nenhum custo em {ano}</h3>
              <p className="mt-1 text-sm text-muted-foreground mx-auto max-w-64">
                Registre uma despesa para acompanhar a divisão dos custos.
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenEntries}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-3 bg-accent text-primary hover:bg-teal-100 transition-colors text-sm font-semibold"
          >
            Ir para lançamentos <ArrowUpRight size={16} />
          </button>
        </section>
      </aside>
    </div>
  );
}
