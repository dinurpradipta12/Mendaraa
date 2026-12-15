import { useEffect, useId, useRef, useState } from 'react';

export interface SplineSeriesPoint {
  label: string;
  primary: number;
  secondary: number;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Invelo-style Dual-Series Spline Area Chart:
 * Solid tangerine (#ec6428) area curve + dashed navy (#24496e) comparison curve.
 */
export function SplineAreaChart({
  data,
  primaryLabel = 'Visits',
  secondaryLabel = 'RSVPs',
}: {
  data: SplineSeriesPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const gradId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(860);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const height = 220;
  const padL = 30;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const innerW = Math.max(120, width - padL - padR);
  const innerH = height - padT - padB;

  const maxVal = Math.max(10, ...data.flatMap((d) => [d.primary, d.secondary]));
  const niceMax = Math.ceil(maxVal / 10) * 10;
  const gridSteps = [0, 0.25, 0.5, 0.75, 1];

  const mapPoints = (selector: (d: SplineSeriesPoint) => number) =>
    data.map((d, idx) => ({
      x: padL + (data.length > 1 ? (idx / (data.length - 1)) * innerW : innerW / 2),
      y: padT + innerH - (selector(d) / niceMax) * innerH,
    }));

  const primaryPts = mapPoints((d) => d.primary);
  const secondaryPts = mapPoints((d) => d.secondary);
  const primaryLine = buildSmoothPath(primaryPts);
  const secondaryLine = buildSmoothPath(secondaryPts);
  const areaPath =
    primaryPts.length > 0
      ? `${primaryLine} L ${primaryPts[primaryPts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${primaryPts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  return (
    <div ref={wrapperRef} className="w-full">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full overflow-visible"
        role="img"
        aria-label={`${primaryLabel} and ${secondaryLabel} trend chart`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridSteps.map((ratio) => {
          const y = padT + innerH * (1 - ratio);
          const val = Math.round(niceMax * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="var(--line)"
                strokeDasharray={ratio === 0 ? undefined : '3 4'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[var(--muted)] text-[10px] font-medium"
              >
                {val}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {secondaryLine && (
          <path
            d={secondaryLine}
            fill="none"
            stroke="var(--accent-2)"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        )}
        {primaryLine && (
          <path
            d={primaryLine}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}

        {data.map((d, idx) => {
          const x = padL + (data.length > 1 ? (idx / (data.length - 1)) * innerW : innerW / 2);
          const showLabel = data.length <= 7 || idx % 2 === 0 || idx === data.length - 1;
          if (!showLabel) return null;
          return (
            <text
              key={`${d.label}-${idx}`}
              x={x}
              y={height - 6}
              textAnchor="middle"
              className="fill-[var(--muted)] text-[10.5px] font-medium"
            >
              {d.label}
            </text>
          );
        })}
      </svg>

      <div className="mt-2 flex items-center gap-5 text-xs font-medium text-[var(--muted)]">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-4 rounded-full bg-[var(--accent)]" />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 border-t-2 border-dashed border-[var(--accent-2)]" />
          {secondaryLabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Invelo-style 124×124 Circular Progress Ring (Studio / Invitation Health).
 */
export function CircularHealthRing({
  score,
  subtitle = 'of 100',
}: {
  score: number;
  subtitle?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const size = 124;
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative flex h-[124px] w-[124px] shrink-0 items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--well)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold leading-none tracking-tight text-[var(--ink)]">
          {clamped}
        </span>
        <span className="mt-1 text-[11px] font-medium text-[var(--muted)]">{subtitle}</span>
      </div>
    </div>
  );
}

/**
 * Invelo-style 3-Segment Donut Chart (Attendance Breakdown).
 */
export function SegmentedDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  centerValue: string | number;
  centerLabel: string;
}) {
  const size = 156;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0)
  );

  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative flex h-[156px] w-[156px] shrink-0 items-center justify-center">
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--well)"
            strokeWidth={stroke}
          />
          {segments.map((seg) => {
            if (seg.value <= 0) return null;
            const fraction = seg.value / total;
            const dash = Math.max(0, fraction * circumference - 4);
            const offset = -cumulative * circumference;
            cumulative += fraction;
            return (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-[var(--ink)]">{centerValue}</span>
          <span className="text-[11px] font-medium text-[var(--muted)]">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 text-xs">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink-2)]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-semibold text-[var(--ink)]">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Invelo-style Capsule Bar Chart for Device / Traffic Breakdown.
 */
export function CapsuleBarChart({
  items,
}: {
  items: Array<{ label: string; value: number; color: string }>;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="grid grid-cols-3 gap-4 pt-2">
      {items.map((item) => {
        const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="flex flex-col items-center gap-2">
            <div className="text-xs font-bold text-[var(--ink)]">{item.value}</div>
            <div className="flex h-32 w-10 items-end overflow-hidden rounded-full bg-[var(--well)] p-1">
              <div
                className="w-full rounded-full transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
            <div className="text-[11px] font-semibold text-[var(--muted)]">{item.label}</div>
          </div>
        );
      })}
    </div>
  );
}
