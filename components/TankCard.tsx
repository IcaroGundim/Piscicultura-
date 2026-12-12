'use client';

import { forwardRef, useState } from 'react';
import type { Tank, TankPhase } from '@/lib/types';
import { PHASE_LABELS } from '@/lib/types';
import { cn } from '@/lib/utils';
import PhaseChangeMenu from './PhaseChangeMenu';
import { Ellipsis, Fish, Scale, ArrowUpRight } from 'lucide-react';
import TankDeleteButton from './TankDeleteButton';
import { useStore } from '@/lib/store';

import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';

interface TankCardProps extends React.HTMLAttributes<HTMLDivElement> {
  tank: Tank;
  isSelected?: boolean;
  animationDelay?: number;
}

const TankCard = forwardRef<HTMLDivElement, TankCardProps>(function TankCard(
  { tank, isSelected, animationDelay = 0, ...rest },
  ref
) {
  const [isPhasePopoverOpen, setIsPhasePopoverOpen] = useState(false);

  const bercarioLotes = useStore((s) => s.activeBercarioLotes);
  const recriaLotes = useStore((s) => s.activeRecriaLotes);
  const engordaLotes = useStore((s) => s.activeEngordaLotes);
  const updateTankPhase = useStore((s) => s.updateTankPhase);

  const lote =
    tank.phase === 'bercario'
      ? bercarioLotes.find((l) => l.tankId === tank.id)
      : tank.phase === 'recria'
        ? recriaLotes.find((l) => l.tankId === tank.id)
        : tank.phase === 'engorda'
          ? engordaLotes.find((l) => l.tankId === tank.id)
          : undefined;

  const hasLote = !!lote;

  const handlePhaseChange = (newPhase: TankPhase) => {
    if (newPhase === tank.phase) {
      setIsPhasePopoverOpen(false);
      return;
    }

    if (newPhase === 'vazio' && hasLote) {
      const ok = window.confirm(
        'Mudar para Vazio encerrará o lote e registrará a saída de todo o saldo restante. Deseja continuar?'
      );
      if (!ok) return;
    } else if (hasLote) {
      const ok = window.confirm(
        `Mudar a fase para ${PHASE_LABELS[newPhase]} migrará o lote atual. Deseja continuar?`
      );
      if (!ok) return;
    }

    updateTankPhase(tank.id, newPhase);
    setIsPhasePopoverOpen(false);
  };

  return (
    <div className="relative @container">
      <div
        role="button"
        tabIndex={0}
        aria-label={'Abrir tanque ' + String(tank.id).padStart(2, '0')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.currentTarget.click();
          }
        }}
        ref={ref}
        data-tank-id={tank.id}
        className={cn(
          'group scroll-mt-32 @max-[265px]:p-3 cursor-pointer rounded-xl bg-card p-4 shadow-[0_1px_3px_#16344912] ring-1 ring-black/4 transition hover:ring-primary/40 hover:shadow-md focus-visible:ring-primary',
          isSelected && 'ring-primary'
        )}
        style={{ animationDelay: animationDelay + 'ms' }}
        {...rest}
      >
        <div className="flex items-center gap-3 pr-6">
          <div className="min-w-0">
            <h3 className="flex items-baseline gap-2 font-medium text-base">
              Tanque{' '}
              <span className="text-[30px] leading-none font-bold tracking-tight text-primary tabular-nums">
                {String(tank.id).padStart(2, '0')}
              </span>
            </h3>
            <p className="text-[13px] @max-[265px]:text-xs text-muted-foreground mt-0.5">
              {tank.area_m2.toLocaleString('pt-BR')} m²{' '}
              <span className="@max-[230px]:hidden">
                <span className="mx-1">·</span>{' '}
                {tank.area_ha.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} ha
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-x-4 @min-[320px]:gap-x-6 @max-[280px]:gap-x-2 @max-[280px]:text-xs gap-y-1 flex-wrap border-t border-muted mt-3.5 pt-3 text-sm font-semibold">
          {lote ? (
            <>
              <span className="inline-flex gap-1.5 items-center">
                <Fish size={17} className="text-primary" />
                {lote.qtd_peixes.toLocaleString('pt-BR')}{' '}
                <span className="font-normal text-muted-foreground">peixes</span>
              </span>
              <span className="inline-flex gap-1.5 items-center">
                <Scale size={16} className="text-primary" />
                {lote.peso_total_kg.toLocaleString('pt-BR')}{' '}
                <span className="font-normal text-muted-foreground">kg</span>
              </span>
            </>
          ) : (
            <span className="font-normal text-muted-foreground">Sem lote</span>
          )}
          <ArrowUpRight
            size={16}
            className="ml-auto @max-[280px]:hidden text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
          />
        </div>
      </div>
      <Popover open={isPhasePopoverOpen} onOpenChange={setIsPhasePopoverOpen}>
        <PopoverTrigger
          aria-label={'Ações do tanque ' + tank.id}
          className="absolute right-2.5 top-2.5 @max-[265px]:right-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <Ellipsis size={20} />
        </PopoverTrigger>
        <PopoverContent className="w-48 p-2">
          <PhaseChangeMenu currentPhase={tank.phase} onSelect={handlePhaseChange} />
          <div className="mt-1 pt-1 border-t">
            <TankDeleteButton tankId={tank.id} />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
});
export default TankCard;
