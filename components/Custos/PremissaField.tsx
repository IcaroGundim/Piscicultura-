'use client';

import { useId, useState } from 'react';
import { parseAmount } from '@/lib/lancamentos';

interface Props {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
  hideLabel?: boolean;
}

export default function PremissaField({ label, unit, value, onChange, hideLabel }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const amount = draft === null ? value : parseAmount(draft);
  const invalid =
    draft !== null && draft.trim() !== '' && amount === 0 && !/^0+([,.]0*)?$/.test(draft.trim());
  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: unit === 'R$/kg' ? 2 : 0,
    maximumFractionDigits: 10,
  });
  return (
    <label className="block min-w-0">
      <span className={hideLabel ? 'sr-only' : 'block mb-1.5 text-sm font-medium'}>{label}</span>
      <span className="flex items-center gap-1.5 rounded-lg border border-input bg-background/60 px-3 h-11 transition-colors hover:border-primary/50 focus-within:bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 has-[input[aria-invalid=true]]:border-red-500">
        <input
          type="text"
          inputMode="decimal"
          aria-label={label}
          aria-invalid={invalid}
          aria-describedby={id}
          value={draft ?? formatted}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              e.preventDefault();
              setDraft(null);
            }
          }}
          onBlur={() => {
            if (draft !== null && draft.trim() && !invalid && amount !== value) onChange(amount);
            setDraft(null);
          }}
          className="min-w-0 w-full flex-1 font-semibold tabular-nums text-base outline-none"
        />
        <span id={id} className="shrink-0 text-xs text-muted-foreground">
          {unit}
        </span>
      </span>
      {invalid && (
        <span className="text-xs text-red-700" role="alert">
          Informe um número válido.
        </span>
      )}
    </label>
  );
}
