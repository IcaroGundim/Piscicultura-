import { Fish, Route } from 'lucide-react';
import { PHASE_LABELS, type Premissas } from '@/lib/types';
import PremissaField from './PremissaField';

const phases = [
  {
    phase: 'bercario',
    weight: 'peso_transfer_bercario',
    period: null,
    description: 'Transferência para recria',
  },
  {
    phase: 'recria',
    weight: 'peso_transfer_recria',
    period: 'periodo_recria',
    description: 'Transferência para engorda',
  },
  {
    phase: 'engorda',
    weight: 'peso_final_engorda',
    period: 'periodo_engorda',
    description: 'Peso final de venda',
  },
] as const;

export default function PhaseFlow({
  premissas,
  onChange,
}: {
  premissas: Premissas;
  onChange: (key: keyof Premissas, value: number) => void;
}) {
  return (
    <section className="rounded-2xl border bg-card shadow-xs p-4 sm:p-6">
      <h2 className="flex gap-2.5 items-center font-semibold text-lg tracking-tight">
        <Route className="text-primary" size={20} />
        Ciclo de produção
      </h2>
      <div className="hidden sm:grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 mt-6 pb-3 text-xs font-medium text-muted-foreground border-b">
        <span>Fase</span>
        <span>Peso de saída</span>
        <span>Duração</span>
      </div>
      <ol className="divide-y divide-border/70">
        {phases.map(({ phase, weight, period, description }, i) => {
          const name = PHASE_LABELS[phase];
          return (
            <li
              key={phase}
              className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 sm:gap-4 py-4 last:pb-0"
            >
              <div className="flex items-center gap-3 col-span-2 sm:col-span-1">
                <span
                  className="grid place-items-center shrink-0 size-10 rounded-xl"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--phase-' + phase + ') 13%, white)',
                    color: 'color-mix(in srgb, var(--phase-' + phase + ') 72%, #163649)',
                  }}
                >
                  <Fish size={18 + i * 4} strokeWidth={1.8} />
                </span>
                <div>
                  <div className="font-semibold text-sm">{name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{description}</div>
                </div>
              </div>
              <div className={period ? '' : 'col-span-2 sm:col-span-1'}>
                <span className="sm:hidden text-xs text-muted-foreground mb-1.5 block">
                  Peso de saída
                </span>
                <PremissaField
                  hideLabel
                  label={'Peso de saída ' + (phase === 'bercario' ? 'do ' : 'da ') + name}
                  unit="kg/peixe"
                  value={premissas[weight]}
                  onChange={(v) => onChange(weight, v)}
                />
              </div>
              {period ? (
                <div>
                  <span className="sm:hidden text-xs text-muted-foreground mb-1.5 block">
                    Duração
                  </span>
                  <PremissaField
                    hideLabel
                    label={'Duração da ' + name}
                    unit="meses"
                    value={premissas[period]}
                    onChange={(v) => onChange(period, v)}
                  />
                </div>
              ) : (
                <span
                  className="hidden sm:block text-muted-foreground text-sm pl-3"
                  aria-label="Duração não cadastrada"
                >
                  —
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
