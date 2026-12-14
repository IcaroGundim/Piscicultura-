'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Table2 } from 'lucide-react';
import { PHASE_LABELS } from '@/lib/types';
import { format, summarize, type ProductionRow, type Phase } from '@/lib/production';

const columns = [
  ['id', 'Tanque'],
  ['phase', 'Fase'],
  ['fish', 'Peixes'],
  ['weight', 'Biomassa (kg)'],
  ['density', 'Densidade (kg/m³)'],
  ['feed', 'Ração (sc/mês)'],
] as const;
type Key = (typeof columns)[number][0];
export default function TankFinancialTable({
  rows,
  phase,
}: {
  rows: ProductionRow[];
  phase: Phase[];
}) {
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: 'id', asc: true });
  const sorted = [...rows].sort((a, b) => {
    const k = sort.key;
    const diff =
      k === 'phase'
        ? PHASE_LABELS[a.phase].localeCompare(PHASE_LABELS[b.phase], 'pt-BR')
        : a[k] - b[k];
    return sort.asc ? diff : -diff;
  });
  const totals = summarize(rows);
  return (
    <section className="rounded-2xl border bg-card shadow-xs overflow-hidden">
      <div className="flex flex-wrap gap-2 items-center justify-between p-5">
        <h2 className="flex items-center gap-2.5 font-semibold tracking-tight text-lg">
          <Table2 size={20} className="text-primary" />
          Detalhamento por tanque
        </h2>
        <span className="text-sm text-muted-foreground">
          {!phase.length ? 'Todas as fases' : phase.map((p) => PHASE_LABELS[p]).join(' · ')} ·{' '}
          {rows.length} {rows.length === 1 ? 'tanque' : 'tanques'}
        </span>
      </div>
      <div className="overflow-auto max-h-[580px]">
        <table
          className="w-full text-right text-sm whitespace-nowrap tabular-nums [&_td]:px-5 [&_td]:py-3"
          aria-label="Detalhamento por tanque"
        >
          <thead className="sticky top-0 bg-muted z-10">
            <tr>
              {columns.map(([key, label], i) => {
                const active = sort.key === key;
                const Icon = active ? (sort.asc ? ArrowUp : ArrowDown) : ArrowUpDown;
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={active ? (sort.asc ? 'ascending' : 'descending') : 'none'}
                    className={
                      i === 0
                        ? 'sticky left-0 bg-muted text-left'
                        : i === 1
                          ? 'text-left'
                          : 'text-right'
                    }
                  >
                    <button
                      onClick={() => setSort({ key, asc: active ? !sort.asc : i < 2 })}
                      className="inline-flex gap-2 items-center font-medium text-muted-foreground px-5 py-3 hover:text-primary"
                    >
                      {label}
                      <Icon size={14} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id} className="group border-b hover:bg-accent/40">
                <th scope="row" className="sticky left-0 text-left px-5 bg-card font-semibold">
                  Tanque {String(r.id).padStart(2, '0')}
                </th>
                <td className="text-left">
                  <span
                    className="inline-block size-2 rounded-full mr-2"
                    style={{ background: 'var(--phase-' + r.phase + ')' }}
                  />
                  {PHASE_LABELS[r.phase]}
                </td>
                {(['fish', 'weight', 'density', 'feed'] as const).map((k) => (
                  <td key={k}>{r.hasLot ? format(r[k], k === 'density' ? 3 : 2) : '—'}</td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={6} className="text-center">
                  Nenhum tanque nesta fase.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0 bg-accent font-semibold">
            <tr>
              <td colSpan={2} className="text-left">
                Total
              </td>
              <td>{format(totals.fish)}</td>
              <td>{format(totals.weight)}</td>
              <td>—</td>
              <td>{format(totals.feed)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
