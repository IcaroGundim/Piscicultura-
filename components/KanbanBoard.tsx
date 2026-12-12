'use client';

import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight, LayoutGrid } from 'lucide-react';
import TankDetailPanel from './TankDetailPanel';
import { useStore } from '@/lib/store';
import { PHASE_LABELS, type TankPhase } from '@/lib/types';
import KanbanColumn from './KanbanColumn';

const phases: TankPhase[] = ['bercario', 'recria', 'engorda', 'vazio'];
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function KanbanBoard({
  selected,
  setSelected,
  query,
  onCreated,
}: {
  selected: number | null;
  setSelected: (id: number | null) => void;
  query: string;
  onCreated: () => void;
}) {
  const tanks = useStore((s) => s.activeTanks);
  const nursery = useStore((s) => s.activeBercarioLotes);
  const growing = useStore((s) => s.activeRecriaLotes);
  const finishing = useStore((s) => s.activeEngordaLotes);
  const previousScroll = useRef(0);
  const board = useRef<HTMLDivElement>(null);

  const search = normalize(query);
  const matches = tanks.filter(
    (t) =>
      normalize(
        'Tanque ' +
          String(t.id).padStart(2, '0') +
          ' ' +
          PHASE_LABELS[t.phase] +
          ' ' +
          (t.subfase ?? '')
      ).includes(search) || normalize('Tanque ' + t.id).includes(search)
  );
  const columns = phases
    .map((phase) => ({ phase, tanks: matches.filter((t) => t.phase === phase) }))
    .filter((c) => c.tanks.length || (!search && c.phase !== 'vazio'));

  const order = columns.flatMap((c) => c.tanks);
  const index = order.findIndex((t) => t.id === selected);
  const tank = order[index];
  function select(id: number | null) {
    const root = board.current;
    if (!root) return;
    const opening = !tank;
    const closing = id === null;
    if (opening) previousScroll.current = window.scrollY;
    const card = (n: number) => root.querySelector<HTMLElement>('[data-tank-id="' + n + '"]');
    const panel = () => root.querySelector<HTMLElement>('[data-expanded-tank]');
    const from = tank ? panel() : card(id!);
    const animate =
      !!document.startViewTransition &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const change = () => {
      flushSync(() => setSelected(id));
      const to = closing ? card(tank.id) : panel();
      if (!to) return;
      if (animate && from) to.style.viewTransitionName = 'tank-detail';
      if (closing) window.scrollTo({ top: previousScroll.current, behavior: 'instant' });
      const rect = to.getBoundingClientRect();
      const top = (document.querySelector('header')?.getBoundingClientRect().bottom ?? 72) + 14;
      if (rect.top < top || rect.bottom > window.innerHeight - 12) {
        const offset = closing ? (window.innerHeight - rect.height) / 2 : top;
        window.scrollBy({ top: rect.top - Math.max(top, offset), behavior: 'instant' });
      }
      to.focus({ preventScroll: true });
    };
    if (!animate || !from) {
      change();
      return;
    }
    from.style.viewTransitionName = 'tank-detail';
    const transition = document.startViewTransition(change);
    void transition.finished.finally(() => {
      const current = closing ? card(tank.id) : panel();
      current?.style.removeProperty('view-transition-name');
    });
  }
  if (tank)
    return (
      <div ref={board} className="mt-5 md:mt-7">
        <article
          key={tank.id}
          tabIndex={-1}
          data-expanded-tank
          aria-label={'Detalhes do tanque ' + tank.id}
          className="rounded-2xl overflow-hidden bg-card shadow-sm border outline-none"
          onKeyDown={(e) => {
            if (
              e.key === 'Escape' &&
              !e.defaultPrevented &&
              e.currentTarget.contains(e.target as Node) &&
              !e.currentTarget.querySelector('[aria-expanded=true]')
            )
              select(null);
          }}
        >
          <TankDetailPanel
            tank={tank}
            bercarioLote={nursery.find((l) => l.tankId === tank.id)}
            recriaLote={growing.find((l) => l.tankId === tank.id)}
            engordaLote={finishing.find((l) => l.tankId === tank.id)}
            onClose={() => select(null)}
          />
          <nav
            aria-label="Navegar entre tanques"
            className="flex flex-wrap gap-1 px-2 py-3 sm:px-6 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:justify-items-start border-t items-center justify-between text-sm font-medium"
          >
            <button
              disabled={index === 0}
              className="flex items-center gap-2 rounded-lg py-2 px-2 sm:px-3 hover:bg-muted disabled:opacity-40"
              onClick={() => select(order[index - 1].id)}
            >
              <ArrowLeft size={16} />
              Anterior
            </button>
            <span
              className="text-muted-foreground text-xs sm:text-sm tabular-nums"
              aria-live="polite"
            >
              {index + 1} de {order.length}
            </span>
            <div className="flex items-center gap-2 sm:justify-self-end">
              <button
                disabled={index === order.length - 1}
                onClick={() => select(order[index + 1].id)}
                className="flex items-center gap-2 rounded-lg py-2 px-2 sm:px-3 hover:bg-muted disabled:opacity-40"
              >
                Próximo
                <ArrowRight size={16} />
              </button>
              <button
                onClick={() => select(null)}
                aria-label="Todos os tanques"
                className="flex items-center gap-2 rounded-lg bg-accent text-primary p-2.5 sm:px-4 hover:bg-teal-100"
              >
                <LayoutGrid size={16} />
                <span className="hidden sm:inline">Todos os tanques</span>
              </button>
            </div>
          </nav>
        </article>
      </div>
    );
  if (!columns.length)
    return (
      <p role="status" className="py-16 text-center text-muted-foreground">
        Nenhum tanque encontrado. Tente outro número ou fase.
      </p>
    );
  return (
    <div ref={board} className="mt-5 md:mt-7">
      <nav aria-label="Ir para fase" className="md:hidden flex mb-4 gap-1">
        {columns.map((c) => (
          <a
            className="text-xs flex-1 bg-white border text-center py-2.5 rounded-lg"
            href={'#' + c.phase}
            key={c.phase}
          >
            {PHASE_LABELS[c.phase]} · {c.tanks.length}
          </a>
        ))}
      </nav>
      <div
        className={
          'grid gap-4 xl:gap-6 ' +
          (columns.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3')
        }
      >
        {columns.map((c) => (
          <KanbanColumn onCreated={onCreated} key={c.phase} {...c} onSelectTank={select} />
        ))}
      </div>
    </div>
  );
}
