'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './popover';
import { cn } from '@/lib/utils';

export function toggleFilter<T>(values: T[], item: T) {
  return values.includes(item) ? values.filter((v) => v !== item) : [...values, item];
}

export function CheckboxFilter<T extends string>({
  label,
  allLabel,
  plural,
  value,
  onChange,
  options,
  icon,
  className,
}: {
  label: string;
  allLabel: string;
  plural: string;
  value: T[];
  onChange: (value: T[]) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  icon?: ReactNode;
  className?: string;
}) {
  const summary =
    !value.length || value.length === options.length
      ? allLabel
      : value.length === 1
        ? options.find((o) => o.value === value[0])?.label
        : value.length + ' ' + plural;
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label + ' · ' + summary}
        className={cn(
          'flex items-center h-10 max-sm:w-full gap-2 px-3 text-sm rounded-lg border border-input bg-card shadow-xs hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-primary data-popup-open:ring-3 data-popup-open:ring-primary/10 data-popup-open:[&>svg:last-child]:rotate-180 [&_svg]:size-4 [&_svg]:shrink-0',
          className
        )}
      >
        {icon}
        <span className="flex-1 text-left truncate">{summary}</span>
        <ChevronDown className="text-muted-foreground transition-transform" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={label}
        className="w-max min-w-(--anchor-width) max-w-[calc(100vw-1.5rem)] max-h-[min(24rem,var(--available-height))] overflow-y-auto bg-card p-1.5"
      >
        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 rounded-lg font-semibold text-primary hover:bg-muted has-checked:bg-accent">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={!value.length || value.length === options.length}
            onChange={() => onChange([])}
          />
          {allLabel}
        </label>
        <div className="mt-1 border-t pt-1">
          {options.map((o) => (
            <label
              key={o.value}
              className="flex cursor-pointer items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-muted has-checked:bg-accent has-checked:text-primary has-checked:font-medium [&_svg]:size-4"
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-primary"
                checked={value.includes(o.value)}
                onChange={() => onChange(toggleFilter(value, o.value))}
              />
              {o.icon}
              {o.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
