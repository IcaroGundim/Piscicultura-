'use client';

import { useState } from 'react';
import { Fish, Scan, Scale, Waves, Search } from 'lucide-react';
import { useStore } from '@/lib/store';
import { useProduction } from '@/lib/hooks/useProduction';
import KanbanBoard from '@/components/KanbanBoard';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import TankPopover from '@/components/TankPopover';

function Summary() {
  const {
    tanks,
    area,
    totals: { fish, weight },
  } = useProduction();
  const metrics = [
    { label: 'Total de tanques', icon: Waves, value: tanks.length },
    { label: 'Total de peixes', icon: Fish, value: fish },
    { label: 'Biomassa total', icon: Scale, value: weight, unit: 'kg' },
    { label: 'Área total', icon: Scan, value: area / 10000, unit: 'ha' },
  ];
  return (
    <section
      aria-label="Resumo da unidade"
      className="rounded-2xl overflow-hidden bg-[#094859] text-white md:bg-[url('/lago.svg')] bg-right bg-no-repeat bg-[length:auto_100%]"
    >
      <dl className="grid grid-cols-2 md:grid-cols-4 py-4 md:py-7 gap-y-4 md:mr-[12%] lg:mr-[20%] xl:mr-[25%] md:bg-linear-to-r md:from-[#094859] md:from-80% md:to-transparent">
        {metrics.map(({ label, icon: Icon, value, unit }) => (
          <div
            key={label}
            className="px-4 lg:px-7 xl:px-9 even:border-l md:not-first:border-l border-white/20"
          >
            <dt className="flex items-center gap-2 text-xs lg:text-sm text-[#d2e9eb]">
              <Icon className="text-[#7de3d0]" size={17} />
              {label}
            </dt>
            <dd className="mt-1 md:mt-2 text-xl md:text-2xl lg:text-[28px] font-semibold tracking-tight">
              {value.toLocaleString('pt-BR', { maximumFractionDigits: unit === 'ha' ? 4 : 2 })}{' '}
              <span className="text-sm lg:text-lg font-medium text-[#c1e4e3]">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Dashboard() {
  const location = useStore((s) => s.activeLocation);
  return <TankDashboard key={location} />;
}
function TankDashboard() {
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 lg:px-10 md:py-7">
      <div className="flex flex-wrap items-center gap-3 mb-5 md:mb-6">
        <h1 className="mr-auto text-2xl md:text-3xl tracking-tight font-semibold">Tanques</h1>
        <label className="flex items-center gap-2.5 px-3.5 h-10 bg-card rounded-lg border text-muted-foreground shadow-xs focus-within:ring-2 ring-primary/40 max-sm:order-last max-sm:w-full">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setSelected(null);
              setQuery(e.target.value);
            }}
            className="text-sm flex-1 outline-none text-foreground placeholder:text-muted-foreground"
            placeholder="Buscar tanque..."
            aria-label="Buscar tanque"
          />
        </label>
        <TankPopover
          onCreated={() => {
            setSelected(null);
            setQuery('');
          }}
        />
      </div>
      <Summary />
      <ErrorBoundary>
        <KanbanBoard
          selected={selected}
          setSelected={setSelected}
          query={query}
          onCreated={() => setQuery('')}
        />
      </ErrorBoundary>
    </div>
  );
}
