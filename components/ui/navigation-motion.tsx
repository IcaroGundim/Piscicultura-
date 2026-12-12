'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useLinkStatus } from 'next/link';
import { useStore } from '@/lib/store';

export const routes = ['/', '/financeiro', '/custos'] as const;

export function PendingLink() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="pending-link" /> : null;
}

// Keep the links and buttons themselves in place, including keyboard focus.
export function TabTrack({
  children,
  className,
  tone = 'surface',
  label,
}: {
  children: ReactNode;
  className: string;
  tone?: 'nav' | 'solid' | 'surface';
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const place = () => {
      const item = group.querySelector<HTMLElement>(
        ':scope > [aria-current="page"], :scope > [aria-pressed="true"]'
      );
      if (!item || !item.offsetWidth) {
        delete group.dataset.ready;
        return;
      }
      group.style.setProperty('--tab-x', item.offsetLeft + 'px');
      group.style.setProperty('--tab-y', item.offsetTop + 'px');
      group.style.setProperty('--tab-w', item.offsetWidth + 'px');
      group.style.setProperty('--tab-h', item.offsetHeight + 'px');
      group.dataset.ready = 'true';
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(group);
    for (const item of group.children) observer.observe(item);
    return () => observer.disconnect();
  }, [children]);
  return (
    <div
      role={tone === 'nav' ? 'navigation' : 'group'}
      aria-label={label}
      ref={ref}
      className={'tab-track ' + className}
      data-tone={tone}
    >
      {children}
    </div>
  );
}

// Changing a filter should not remount the view or clear its inputs.
export function MotionPanel({
  children,
  step,
  scope = '',
  className,
}: {
  children: ReactNode;
  step: number;
  scope?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);
  useLayoutEffect(() => {
    const direction = Math.sign(step - (last.current ?? step));
    const initial = last.current === null;
    last.current = step;
    const el = ref.current;
    if (initial || !el || !el.animate) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return;
    const x = direction * (el.clientWidth < 640 ? 12 : 22);
    const animation = el.animate(
      [
        { opacity: 0.25, transform: 'translate3d(' + x + 'px,' + (direction ? 0 : 8) + 'px,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' },
      ],
      { duration: 310, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
    const stop = () => animation.cancel();
    reduce.addEventListener('change', stop);
    return () => {
      stop();
      reduce.removeEventListener('change', stop);
    };
  }, [step, scope]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function PageMotion({ children }: { children: ReactNode }) {
  const path = usePathname();
  const location = useStore((s) => s.activeLocation);
  return (
    <MotionPanel step={routes.findIndex((href) => href === path)} scope={location}>
      {children}
    </MotionPanel>
  );
}
