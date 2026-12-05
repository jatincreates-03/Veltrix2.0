import { useId, useState, type ReactNode } from 'react';
import { cn } from '../lib/utils';

export const CHART_COLORS = [
  '#9d8fff',
  '#4ae3a2',
  '#ffc857',
  '#63c7ff',
  '#ff8a8a',
  '#b7acff',
];

export interface ChartSeries {
  label: string;
  values: number[];
  color: string;
  dashed?: boolean;
}

interface AxisScale {
  min: number;
  max: number;
}

function truncateLabel(label: string, max = 10): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

function scaleFor(series: ChartSeries[]): AxisScale {
  const all = series.flatMap((item) => item.values).filter((value) => Number.isFinite(value));
  const rawMax = all.length > 0 ? Math.max(...all) : 1;
  const rawMin = all.length > 0 ? Math.min(...all) : 0;
  const min = Math.min(0, rawMin);
  const max = rawMax === min ? min + 1 : rawMax * 1.08;
  return { min, max };
}

function useChartHover(count: number): {
  hover: number | null;
  onMove: (event: React.PointerEvent<SVGSVGElement>, width: number, left: number, innerWidth: number) => void;
  onLeave: () => void;
} {
  const [hover, setHover] = useState<number | null>(null);
  return {
    hover,
    onMove: (event, width, left, innerWidth) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const svgX = ((event.clientX - rect.left) / rect.width) * width;
      const ratio = (svgX - left) / Math.max(1, innerWidth);
      const index = Math.round(ratio * Math.max(0, count - 1));
      setHover(Math.max(0, Math.min(count - 1, index)));
    },
    onLeave: () => setHover(null),
  };
}

export function LineChart({
  labels,
  series,
  height = 250,
  formatValue = (value: number) => String(value),
  className,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  className?: string;
}): ReactNode {
  const width = 760;
  const padding = { top: 16, right: 14, bottom: 26, left: 56 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const { min, max } = scaleFor(series);
  const range = max - min || 1;
  const count = Math.max(1, labels.length);
  const { hover, onMove, onLeave } = useChartHover(count);
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (labels.length === 0 || series.length === 0) {
    return <ChartEmpty height={height} />;
  }

  const x = (index: number) =>
    padding.left + (count <= 1 ? innerWidth / 2 : (index / (count - 1)) * innerWidth);
  const y = (value: number) =>
    padding.top + innerHeight - ((value - min) / range) * innerHeight;

  const gridCount = 4;
  const gridValues = Array.from({ length: gridCount + 1 }, (_, index) =>
    min + (range / gridCount) * index,
  );

  const labelStep = Math.max(1, Math.ceil(count / 7));

  return (
    <div className={cn('relative w-full overflow-x-auto', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height }}
        onPointerMove={(event) => onMove(event, width, padding.left, innerWidth)}
        onPointerLeave={onLeave}
        role="img"
        aria-label="Line chart"
      >
        <defs>
          {series.map((item, index) => (
            <linearGradient
              key={item.label}
              id={`${gradientId}-area-${index}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={item.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={item.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {gridValues.map((value) => (
          <g key={value}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={y(value)}
              y2={y(value)}
              stroke="#1d2734"
              strokeWidth="1"
              strokeDasharray={value === 0 ? undefined : '3 5'}
            />
            <text
              x={padding.left - 10}
              y={y(value) + 3.5}
              textAnchor="end"
              fill="#7c8799"
              fontSize="10"
              fontFamily="Inter, sans-serif"
            >
              {formatValue(value)}
            </text>
          </g>
        ))}

        {series.map((item, seriesIndex) => {
          const line = item.values
            .map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(2)} ${y(value).toFixed(2)}`)
            .join(' ');
          const area = `${line} L ${x(count - 1)} ${y(min)} L ${x(0)} ${y(min)} Z`;
          return (
            <g key={item.label}>
              {seriesIndex === 0 ? (
                <path d={area} fill={`url(#${gradientId}-area-0)`} />
              ) : null}
              <path
                d={line}
                fill="none"
                stroke={item.color}
                strokeWidth={seriesIndex === 0 ? 2.4 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={item.dashed ? '5 5' : undefined}
              />
            </g>
          );
        })}

        {labels.map((label, index) => {
          if (index % labelStep !== 0 && index !== count - 1) return null;
          return (
            <text
              key={`${label}-${index}`}
              x={x(index)}
              y={height - 8}
              textAnchor={index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'}
              fill="#7c8799"
              fontSize="10"
              fontFamily="Inter, sans-serif"
            >
              {label}
            </text>
          );
        })}

        {hover !== null ? (
          <g>
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={padding.top}
              y2={height - padding.bottom}
              stroke="#4a566b"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {series.map((item) =>
              item.values[hover] !== undefined ? (
                <circle
                  key={item.label}
                  cx={x(hover)}
                  cy={y(item.values[hover])}
                  r="4"
                  fill="#070a10"
                  stroke={item.color}
                  strokeWidth="2"
                />
              ) : null,
            )}
          </g>
        ) : null}
      </svg>

      {hover !== null ? (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-[132px] -translate-x-1/2 rounded-lg border border-line-strong bg-ink-800/95 px-3 py-2 shadow-lift backdrop-blur"
          style={{ left: `${(x(hover) / width) * 100}%` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-mist-400">
            {labels[hover]}
          </p>
          <div className="mt-1.5 space-y-1">
            {series.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="flex items-center gap-1.5 text-mist-300">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="num font-medium text-mist-100">
                  {formatValue(item.values[hover] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-4 px-1">
        {series.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5 text-[11px] text-mist-400">
            <span className="h-1.5 w-3.5 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarChart({
  labels,
  series,
  height = 250,
  formatValue = (value: number) => String(value),
  className,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  className?: string;
}): ReactNode {
  const width = 760;
  const padding = { top: 16, right: 14, bottom: 26, left: 56 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const all = series.flatMap((item) => item.values);
  const max = Math.max(...all, 1) * 1.08;
  const count = Math.max(1, labels.length);
  const { hover, onMove, onLeave } = useChartHover(count);

  if (labels.length === 0 || series.length === 0) {
    return <ChartEmpty height={height} />;
  }

  const groupWidth = innerWidth / count;
  const groupPadding = Math.min(8, groupWidth * 0.2);
  const barCount = series.length;
  const available = groupWidth - groupPadding * 2;
  const barWidth = Math.max(2, (available / barCount) * 0.78);
  const gap = (available - barWidth * barCount) / Math.max(1, barCount - 1);
  const y = (value: number) => padding.top + innerHeight - (value / max) * innerHeight;
  const gridCount = 4;
  const labelStep = Math.max(1, Math.ceil(count / 6));

  return (
    <div className={cn('relative w-full overflow-x-auto', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height, minWidth: count >= 5 ? 720 : undefined }}
        onPointerMove={(event) => onMove(event, width, padding.left, innerWidth)}
        onPointerLeave={onLeave}
        role="img"
        aria-label="Bar chart"
      >
        {Array.from({ length: gridCount + 1 }, (_, index) => {
          const value = (max / gridCount) * index;
          return (
            <g key={value}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y(value)}
                y2={y(value)}
                stroke="#1d2734"
                strokeDasharray={index === 0 ? undefined : '3 5'}
              />
              <text
                x={padding.left - 10}
                y={y(value) + 3.5}
                textAnchor="end"
                fill="#7c8799"
                fontSize="10"
                fontFamily="Inter, sans-serif"
              >
                {formatValue(value)}
              </text>
            </g>
          );
        })}

        {hover !== null ? (
          <rect
            x={padding.left + hover * groupWidth}
            y={padding.top}
            width={groupWidth}
            height={innerHeight}
            fill="#ffffff"
            opacity="0.03"
          />
        ) : null}

        {labels.map((label, index) => {
          const groupStart =
            padding.left + index * groupWidth + groupPadding + Math.max(0, (available - (barWidth * barCount + gap * Math.max(0, barCount - 1))) / 2);
          return (
            <g key={`${label}-${index}`}>
              {series.map((item, seriesIndex) => {
                const value = item.values[index] ?? 0;
                const barHeight = Math.max(0, innerHeight - (y(value) - padding.top));
                return (
                  <rect
                    key={item.label}
                    x={groupStart + seriesIndex * (barWidth + gap)}
                    y={y(value)}
                    width={barWidth}
                    height={barHeight}
                    rx={Math.min(3, barWidth / 2)}
                    fill={item.color}
                    opacity={hover === null || hover === index ? 1 : 0.45}
                  />
                );
              })}
              {index % labelStep === 0 || index === count - 1 ? (
                <text
                  x={padding.left + index * groupWidth + groupWidth / 2}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#7c8799"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                >
                  <title>{label}</title>
                  {truncateLabel(label)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      {hover !== null ? (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-[140px] -translate-x-1/2 rounded-lg border border-line-strong bg-ink-800/95 px-3 py-2 shadow-lift backdrop-blur"
          style={{ left: `${((padding.left + hover * groupWidth + groupWidth / 2) / width) * 100}%` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-mist-400">
            {labels[hover]}
          </p>
          <div className="mt-1.5 space-y-1">
            {series.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="flex items-center gap-1.5 text-mist-300">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </span>
                <span className="num text-mist-100">{formatValue(item.values[hover] ?? 0)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-4 px-1">
        {series.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5 text-[11px] text-mist-400">
            <span className="h-1.5 w-3.5 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Sparkline({
  values,
  color = '#9d8fff',
  height = 38,
  className,
}: {
  values: number[];
  color?: string;
  height?: number;
  className?: string;
}): ReactNode {
  if (values.length === 0) return <div style={{ height }} />;
  const width = 120;
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = values.length <= 1 ? width / 2 : (index / (values.length - 1)) * width;
      const y = 4 + (height - 8) - ((value - min) / range) * (height - 8);
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ height, width: '100%' }}
      className={className}
      aria-hidden="true"
    >
      <path
        d={`${points} L ${width} ${height} L 0 ${height} Z`}
        fill={color}
        opacity="0.1"
      />
      <path d={points} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Donut({
  segments,
  size = 168,
  thickness = 16,
  centerValue,
  centerLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
}): ReactNode {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#18212f"
          strokeWidth={thickness}
        />
        {total > 0
          ? segments.map((segment) => {
              const fraction = Math.max(0, segment.value) / total;
              const dash = fraction * circumference;
              const circle = (
                <circle
                  key={segment.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += dash;
              return circle;
            })
          : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-xl font-semibold text-mist-50">{centerValue}</span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-mist-500">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

export function HBarList({
  items,
  formatValue,
  maxValue,
}: {
  items: Array<{ label: string; value: number; color?: string; detail?: string }>;
  formatValue: (value: number) => string;
  maxValue?: number;
}): ReactNode {
  const max = maxValue ?? Math.max(...items.map((item) => item.value), 1);
  return (
    <div className="space-y-3.5">
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate text-mist-300">{item.label}</span>
            <span className="num shrink-0 font-medium text-mist-100">
              {formatValue(item.value)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(2, (Math.max(0, item.value) / max) * 100)}%`,
                  backgroundColor: item.color ?? CHART_COLORS[index % CHART_COLORS.length],
                }}
              />
            </div>
            {item.detail ? (
              <span className="w-16 shrink-0 text-right text-[10px] text-mist-500">{item.detail}</span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Gauge({
  score,
  label,
  size = 170,
  tone,
}: {
  score: number;
  label?: string;
  size?: number;
  tone?: string;
}): ReactNode {
  const safeScore = Math.max(0, Math.min(100, score));
  const thickness = 12;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const color =
    tone ?? (safeScore >= 78 ? '#4ae3a2' : safeScore >= 52 ? '#ffc857' : '#ff8a8a');
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#18212f"
          strokeWidth={thickness}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={`${(safeScore / 100) * circumference} ${circumference}`}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[26px] font-semibold leading-none text-mist-50">{score}</span>
        <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-mist-500">
          {label ?? 'Health'}
        </span>
      </div>
    </div>
  );
}

export function ChartEmpty({ height = 200 }: { height?: number }): ReactNode {
  return (
    <div
      className="flex items-center justify-center rounded-xl border border-dashed border-line bg-ink-900/40 text-xs text-mist-500"
      style={{ height }}
    >
      No data for this view yet.
    </div>
  );
}
