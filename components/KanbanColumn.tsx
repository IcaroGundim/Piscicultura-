'use client';

import TankPopover from './TankPopover';
import type { Tank, TankPhase } from '@/lib/types';
import { PHASE_LABELS } from '@/lib/types';

import TankCard from './TankCard';
import { Inbox } from 'lucide-react';

interface KanbanColumnProps {
  onCreated: () => void;
  phase: TankPhase;
  tanks: Tank[];

  onSelectTank: (id: number | null) => void;
}

export default function KanbanColumn({
  phase,
  tanks,

  onSelectTank,
  onCreated,
}: KanbanColumnProps) {
  return (
    <section
      id={phase}
      aria-label={PHASE_LABELS[phase]}
      className="min-w-0 scroll-mt-32 rounded-2xl bg-[#eaf0f3] p-3 xl:p-3.5"
    >
      <div className="flex items-center gap-2.5 mb-3 pl-1.5">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: 'var(--phase-' + phase + ')' }}
        />
        <h2 className="font-semibold">{PHASE_LABELS[phase]}</h2>
        <span className="mr-auto rounded-md bg-white/80 px-2 py-0.5 text-xs text-slate-600 font-semibold">
          {tanks.length}
        </span>
        <TankPopover onCreated={onCreated} initialPhase={phase} compact />
      </div>
      <div className="space-y-3">
        {tanks.map((tank) => (
          <TankCard key={tank.id} tank={tank} onClick={() => onSelectTank(tank.id)} />
        ))}
        {!tanks.length && (
          <div className="py-10 text-sm text-center text-muted-foreground">
            <Inbox className="mx-auto mb-2" />
            Nenhum tanque
          </div>
        )}
      </div>
    </section>
  );
}
