import { type MutableRefObject, useEffect, useMemo, useState } from 'react';
import type { TelemetryPoint } from '@/stores/race-data';

interface TelemetryChartsProps {
  data: TelemetryPoint[];
  progressRef: MutableRefObject<number>;
}

interface ChartDefinition {
  key: keyof Pick<TelemetryPoint, 'speed' | 'throttle' | 'brake' | 'rpm' | 'n_gear'>;
  label: string;
  unit: string;
  color: string;
  min?: number;
  max?: number;
}

interface ChartPoint {
  x: number;
  y: number;
  value: number;
}

interface PreparedChart {
  definition: ChartDefinition;
  points: ChartPoint[];
  path: string;
  currentValue: number | null;
}

const CHART_WIDTH = 560;
const CHART_HEIGHT = 54;
const MAX_RENDERED_POINTS = 260;

const CHARTS: ChartDefinition[] = [
  { key: 'speed', label: 'Speed', unit: 'km/h', color: '#8cf7ff', min: 0 },
  { key: 'throttle', label: 'Throttle', unit: '%', color: '#7cf5a2', min: 0, max: 100 },
  { key: 'brake', label: 'Brake', unit: '%', color: '#ff4b55', min: 0, max: 100 },
  { key: 'rpm', label: 'RPM', unit: 'rpm', color: '#f8d94a', min: 0 },
  { key: 'n_gear', label: 'Gear', unit: '', color: '#c7d2fe', min: 0, max: 8 },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function formatValue(value: number | null, unit: string) {
  if (value === null || Number.isNaN(value)) {
    return '--';
  }

  const roundedValue = unit === 'rpm' ? Math.round(value).toLocaleString('en-US') : Math.round(value).toString();
  return unit ? `${roundedValue} ${unit}` : roundedValue;
}

function buildPath(points: ChartPoint[]) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
}

function findCurrentIndex(data: TelemetryPoint[], progress: number) {
  if (data.length < 2) {
    return 0;
  }

  const start = new Date(data[0].date).getTime();
  const end = new Date(data[data.length - 1].date).getTime();
  const duration = Math.max(end - start, 1);
  const targetTime = start + clamp(progress, 0, 1) * duration;

  let low = 0;
  let high = data.length - 1;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const midTime = new Date(data[mid].date).getTime();
    if (midTime < targetTime) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return clamp(low, 0, data.length - 1);
}

function prepareCharts(data: TelemetryPoint[], progress: number): PreparedChart[] {
  if (data.length === 0) {
    return [];
  }

  const start = new Date(data[0].date).getTime();
  const end = new Date(data[data.length - 1].date).getTime();
  const duration = Math.max(end - start, 1);
  const stride = Math.max(1, Math.ceil(data.length / MAX_RENDERED_POINTS));
  const sampled = data.filter((_, index) => index % stride === 0 || index === data.length - 1);
  const currentIndex = findCurrentIndex(data, progress);

  return CHARTS.map((definition) => {
    const values = data
      .map((point) => Number(point[definition.key]))
      .filter((value) => Number.isFinite(value));
    const fallbackMin = Math.min(...values);
    const fallbackMax = Math.max(...values);
    const min = definition.min ?? fallbackMin;
    const max = definition.max ?? fallbackMax;
    const range = Math.max(max - min, 1);

    const points = sampled.map((point) => {
      const pointTime = new Date(point.date).getTime();
      const timeProgress = clamp((pointTime - start) / duration, 0, 1);
      const value = Number(point[definition.key]);
      const normalizedValue = clamp((value - min) / range, 0, 1);

      return {
        x: timeProgress * CHART_WIDTH,
        y: CHART_HEIGHT - normalizedValue * CHART_HEIGHT,
        value,
      };
    });

    return {
      definition,
      points,
      path: buildPath(points),
      currentValue: Number(data[currentIndex]?.[definition.key] ?? null),
    };
  });
}

export default function TelemetryCharts({ data, progressRef }: TelemetryChartsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isExpanded) {
      setProgress(progressRef.current);
      return;
    }

    let frameId = 0;
    let previousUpdate = 0;

    function update(timestamp: number) {
      if (timestamp - previousUpdate > 80) {
        setProgress(progressRef.current);
        previousUpdate = timestamp;
      }
      frameId = requestAnimationFrame(update);
    }

    frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [isExpanded, progressRef]);

  const preparedCharts = useMemo(() => prepareCharts(data, progress), [data, progress]);
  const cursorX = clamp(progress, 0, 1) * CHART_WIDTH;
  const currentPointLabel = data.length > 0 ? `${Math.round(clamp(progress, 0, 1) * 100)}% lap` : 'Awaiting telemetry';

  return (
    <section className="absolute bottom-36 left-1/2 z-50 w-[min(46rem,calc(100vw-2rem))] -translate-x-1/2 text-white">
      <div className="border border-white/10 bg-[#05070a]/90 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-white/[0.04]"
          aria-expanded={isExpanded}
        >
          <span>
            <span className="block font-mono text-[0.65rem] uppercase tracking-[0.22em] text-cyan-200/70">
              Telemetry Analysis
            </span>
            <span className="mt-1 block text-sm text-slate-300">Speed, throttle, brake, RPM, and gear traces</span>
          </span>
          <span className="shrink-0 border border-cyan-200/25 bg-cyan-300/10 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-cyan-100">
            {isExpanded ? 'Hide' : 'Charts'}
          </span>
        </button>

        {isExpanded && (
          <div className="border-t border-white/10 px-4 pb-4">
            <div className="mb-3 mt-3 flex items-center justify-between font-mono text-[0.65rem] uppercase tracking-[0.18em] text-white/45">
              <span>{data.length} telemetry points</span>
              <span>{currentPointLabel}</span>
            </div>

            {preparedCharts.length === 0 ? (
              <div className="border border-white/10 bg-white/[0.035] p-4 text-sm text-slate-300">
                Telemetry traces will appear once lap data is loaded.
              </div>
            ) : (
              <div className="grid gap-2">
                {preparedCharts.map((chart) => (
                  <div
                    key={chart.definition.key}
                    className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3 border border-white/10 bg-white/[0.035] p-2"
                  >
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-white/45">
                        {chart.definition.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{formatValue(chart.currentValue, chart.definition.unit)}</p>
                    </div>

                    <svg
                      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                      role="img"
                      aria-label={`${chart.definition.label} over lap progress`}
                      className="h-14 w-full overflow-visible"
                      preserveAspectRatio="none"
                    >
                      <line x1="0" y1={CHART_HEIGHT} x2={CHART_WIDTH} y2={CHART_HEIGHT} stroke="rgba(255,255,255,0.12)" />
                      <line x1="0" y1={CHART_HEIGHT / 2} x2={CHART_WIDTH} y2={CHART_HEIGHT / 2} stroke="rgba(255,255,255,0.08)" />
                      <path d={chart.path} fill="none" stroke={chart.definition.color} strokeWidth="2.25" vectorEffect="non-scaling-stroke" />
                      <line x1={cursorX} y1="0" x2={cursorX} y2={CHART_HEIGHT} stroke="rgba(255,255,255,0.82)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                    </svg>

                    <div className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/45">
                      <p>Min</p>
                      <p className="mt-1 text-white/70">{chart.points.length ? Math.round(Math.min(...chart.points.map((point) => point.value))) : '--'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
