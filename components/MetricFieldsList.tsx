'use client';

import { Pencil } from 'lucide-react';
import type { TankPhase } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  getDisplayedMetricValue,
  getLoteValue,
  type FieldDef,
  type LoteLike,
  type QuickEditState,
} from '@/lib/tankFields';

interface MetricFieldsListProps {
  fields: FieldDef[];
  phase: TankPhase;
  lote: LoteLike;
  quickEdit: QuickEditState | null;
  onEditField: (field: FieldDef, value: number) => void;
  onEditChange: (value: string) => void;
  onEditBlur: () => void;
  onEditKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

function formatValue(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

export function MetricFieldsList({
  fields,
  phase,
  lote,
  quickEdit,
  onEditField,
  onEditChange,
  onEditBlur,
  onEditKeyDown,
}: MetricFieldsListProps) {
  const renderRow = (field: FieldDef) => {
    const rawValue = getLoteValue(lote, field.key);
    const displayValue = getDisplayedMetricValue(phase, lote, field);
    const isEditing = quickEdit?.fieldKey === field.key;
    const editable = !field.computed;

    // No berçário o peso de entrada é editado por unidade.
    const editValue =
      phase === 'bercario' && field.key === 'peso_entrada_kg'
        ? displayValue / (field.scale ?? 1)
        : rawValue;

    const label =
      field.key === 'peso_entrada_kg'
        ? phase === 'bercario'
          ? 'Entrada por peixe'
          : 'Peso total de entrada'
        : field.key === 'peso_transferencia_kg'
          ? 'Transferência por peixe'
          : field.key === 'peso_final_kg_peixe'
            ? 'Abate por peixe'
            : field.key === 'racao_periodo_kg'
              ? 'Total do período'
              : field.key === 'racao_mes_sc'
                ? 'Consumo mensal'
                : field.key === 'racao_dia_sc'
                  ? 'Consumo diário'
                  : field.key === 'racao_total_sc'
                    ? 'Total em sacos'
                    : 'Conversão alimentar';
    const Row = editable && !isEditing ? 'button' : 'div';
    return (
      <Row
        key={field.key}
        type={Row === 'button' ? 'button' : undefined}
        aria-label={Row === 'button' ? 'Editar ' + label : undefined}
        onClick={Row === 'button' ? () => onEditField(field, editValue) : undefined}
        className={cn(
          'group flex items-center justify-between gap-2 text-sm text-left py-3 w-full min-h-12',
          editable && 'hover:text-primary'
        )}
      >
        <span className="text-muted-foreground group-hover:text-inherit">{label}</span>
        {isEditing ? (
          <input
            aria-label={label}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            type="number"
            min="0"
            step={field.step ?? '0.001'}
            value={quickEdit.inputValue}
            onChange={(e) => onEditChange(e.target.value)}
            onBlur={onEditBlur}
            onKeyDown={onEditKeyDown}
            className="w-24 rounded-md p-1 border border-primary ring-2 ring-accent text-right"
          />
        ) : (
          <span className="font-semibold tabular-nums flex items-center gap-1 shrink-0">
            {formatValue(displayValue)}{' '}
            <small className="text-xs font-normal text-muted-foreground">{field.unit}</small>
            {editable && (
              <Pencil size={13} className="ml-1.5 text-slate-400 group-hover:text-primary" />
            )}
          </span>
        )}
      </Row>
    );
  };
  return <div className="divide-y divide-muted">{fields.map(renderRow)}</div>;
}
