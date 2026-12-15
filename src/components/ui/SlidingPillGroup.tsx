import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface SlidingPillOption<T extends string> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
  title?: string;
}

interface SlidingPillGroupProps<T extends string> {
  options: Array<SlidingPillOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'accent' | 'dark-pill' | 'dark-track';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable Invelo-style segmented pill group with a smooth sliding indicator.
 * Respects prefers-reduced-motion via motion-reduce:transition-none.
 */
export function SlidingPillGroup<T extends string>({
  options,
  value,
  onChange,
  variant = 'accent',
  size = 'md',
  fullWidth = false,
  className = '',
  ariaLabel,
}: SlidingPillGroupProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasured = useRef(false);
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const sync = () => {
      const el = itemRefs.current[activeIndex];
      if (!el || el.offsetWidth === 0) return;
      setPill({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: hasMeasured.current,
      });
      hasMeasured.current = true;
    };

    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [activeIndex, options.length]);

  const trackClass =
    variant === 'dark-track' ? 'bg-[var(--panel-2)]' : 'bg-[var(--well)]';

  const indicatorClass =
    variant === 'dark-pill'
      ? 'bg-[var(--panel)]'
      : 'bg-[var(--accent)]';

  const activeTextClass =
    variant === 'dark-pill'
      ? 'text-white'
      : 'text-[var(--accent-ink)]';

  const inactiveTextClass =
    variant === 'dark-track'
      ? 'text-[var(--panel-muted)] hover:text-white'
      : 'text-[var(--muted)] hover:text-[var(--ink)]';

  const buttonPadding = size === 'sm' ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative rounded-full p-1 font-semibold ${trackClass} ${
        fullWidth ? 'grid' : 'inline-flex items-center'
      } ${className}`}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {pill.width > 0 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full motion-reduce:transition-none ${indicatorClass} ${
            pill.ready
              ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
              : ''
          }`}
          style={{
            width: pill.width,
            transform: `translate3d(${pill.left}px, 0, 0)`,
          }}
        />
      )}

      {options.map((opt, idx) => {
        const active = idx === activeIndex;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={opt.ariaLabel}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 inline-flex items-center justify-center rounded-full transition-colors duration-200 ${buttonPadding} ${
              active ? activeTextClass : inactiveTextClass
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
