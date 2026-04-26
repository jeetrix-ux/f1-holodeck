'use client';

import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import { buildBrakingZoneSummaries } from '@/lib/braking-analysis';
import type { TelemetryPoint } from '@/stores/race-data';
import { useRaceStore } from '@/stores/race-data';

interface ComparisonPanelProps {
  primaryBrakingZoneCount: number;
}

interface ChartDefinition {
  key: keyof Pick<TelemetryPoint, 'speed' | 'throttle' | 'brake' | 'rpm' | 'n_gear'>;
  label: string;
  min?: number;
  max?: number;
}

interface MetricSummary {
  label: string;
  value: string;
}

const CHART_WIDTH = 520;
const CHART_HEIGHT = 46;
const MAX_RENDERED_POINTS = 180;

const CHARTS: ChartDefinition[] = [
  { key: 'speed', label: 'Speed', min: 0 },
  { key: 'throttle', label: 'Throttle', min: 0, max: 100 },
  { key: 'brake', label: 'Brake', min: 0, max: 100 },
  { key: 'rpm', label: 'RPM', min: 0 },
  { key: 'n_gear', label: 'Gear', min: 0, max: 8 },
];

function formatLapDuration(duration?: number | null) {
  if (!duration) {
    return 'No time';
  }

  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;
  return `${minutes}:${seconds.toFixed(3).padStart(6, '0')}`;
}

function formatDelta(value: number | null, suffix = '') {
  if (value === null || Number.isNaN(value)) {
    return '--';
  }

  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}${suffix}`;
}

function getLapDuration(data: TelemetryPoint[]) {
  if (data.length < 2) {
    return null;
  }

  const start = new Date(data[0].date).getTime();
  const end = new Date(data[data.length - 1].date).getTime();
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, (end - start) / 1000) : null;
}

function average(values: number[]) {
  return values.length === 0 ? null : values.reduce((total, value) => total + value, 0) / values.length;
}

function max(values: number[]) {
  return values.length === 0 ? null : Math.max(...values);
}

function buildPath(data: TelemetryPoint[], definition: ChartDefinition, sharedMin: number, sharedMax: number) {
  if (data.length === 0) {
    return '';
  }

  const stride = Math.max(1, Math.ceil(data.length / MAX_RENDERED_POINTS));
  const sampled = data
    .map((point, index) => ({ point, index }))
    .filter(({ index }) => index % stride === 0 || index === data.length - 1);
  const range = Math.max(sharedMax - sharedMin, 1);

  return sampled
    .map(({ point, index: pointIndex }, pathIndex) => {
      const progress = data.length > 1 ? pointIndex / (data.length - 1) : 0;
      const value = Number(point[definition.key]);
      const normalizedValue = Math.max(0, Math.min(1, (value - sharedMin) / range));
      const x = progress * CHART_WIDTH;
      const y = CHART_HEIGHT - normalizedValue * CHART_HEIGHT;
      return `${pathIndex === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

function buildMetricSummaries(
  primaryTelemetry: TelemetryPoint[],
  comparisonTelemetry: TelemetryPoint[],
  primaryLapDuration: number | null,
  comparisonLapDuration: number | null,
  primaryBrakingZoneCount: number,
  comparisonBrakingZoneCount: number
): MetricSummary[] {
  const primaryTopSpeed = max(primaryTelemetry.map((point) => point.speed));
  const comparisonTopSpeed = max(comparisonTelemetry.map((point) => point.speed));
  const primaryAverageSpeed = average(primaryTelemetry.map((point) => point.speed));
  const comparisonAverageSpeed = average(comparisonTelemetry.map((point) => point.speed));
  const primaryMaxBrake = max(primaryTelemetry.map((point) => point.brake));
  const comparisonMaxBrake = max(comparisonTelemetry.map((point) => point.brake));

  return [
    {
      label: 'Top Speed',
      value:
        primaryTopSpeed !== null && comparisonTopSpeed !== null
          ? formatDelta(comparisonTopSpeed - primaryTopSpeed, ' km/h')
          : '--',
    },
    {
      label: 'Avg Speed',
      value:
        primaryAverageSpeed !== null && comparisonAverageSpeed !== null
          ? formatDelta(comparisonAverageSpeed - primaryAverageSpeed, ' km/h')
          : '--',
    },
    {
      label: 'Max Brake',
      value:
        primaryMaxBrake !== null && comparisonMaxBrake !== null
          ? formatDelta(comparisonMaxBrake - primaryMaxBrake, '%')
          : '--',
    },
    {
      label: 'Lap Time',
      value:
        primaryLapDuration !== null && comparisonLapDuration !== null
          ? formatDelta(comparisonLapDuration - primaryLapDuration, 's')
          : '--',
    },
    {
      label: 'Brake Zones',
      value: formatDelta(comparisonBrakingZoneCount - primaryBrakingZoneCount),
    },
  ];
}

export default function ComparisonPanel({ primaryBrakingZoneCount }: ComparisonPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const comparisonMode = useRaceStore((state) => state.comparisonMode);
  const sessionKey = useRaceStore((state) => state.sessionKey);
  const driverNumber = useRaceStore((state) => state.driverNumber);
  const selectedLapNumber = useRaceStore((state) => state.selectedLapNumber);
  const telemetry = useRaceStore((state) => state.telemetry);
  const laps = useRaceStore((state) => state.laps);
  const drivers = useRaceStore((state) => state.drivers);
  const comparisonDriverNumber = useRaceStore((state) => state.comparisonDriverNumber);
  const comparisonLapNumber = useRaceStore((state) => state.comparisonLapNumber);
  const comparisonLaps = useRaceStore((state) => state.comparisonLaps);
  const comparisonLapsDriverNumber = useRaceStore((state) => state.comparisonLapsDriverNumber);
  const comparisonData = useRaceStore((state) => state.comparisonData);
  const comparisonError = useRaceStore((state) => state.comparisonError);
  const isComparisonLoading = useRaceStore((state) => state.isComparisonLoading);
  const isComparisonLapsLoading = useRaceStore((state) => state.isComparisonLapsLoading);
  const setComparisonMode = useRaceStore((state) => state.setComparisonMode);
  const setComparisonDriverNumber = useRaceStore((state) => state.setComparisonDriverNumber);
  const setComparisonLapNumber = useRaceStore((state) => state.setComparisonLapNumber);
  const fetchComparisonLaps = useRaceStore((state) => state.fetchComparisonLaps);
  const loadComparisonData = useRaceStore((state) => state.loadComparisonData);

  const activeComparisonDriverNumber = comparisonDriverNumber ?? driverNumber;
  const activeComparisonLapNumber = comparisonLapNumber;
  const activeComparisonLaps =
    comparisonLapsDriverNumber === activeComparisonDriverNumber ? comparisonLaps : [];
  const primaryLapDuration =
    laps.find((lap) => lap.lap_number === selectedLapNumber)?.lap_duration ?? getLapDuration(telemetry);
  const comparisonLapDuration =
    comparisonData?.lapDuration ?? getLapDuration(comparisonData?.telemetry ?? []);

  useEffect(() => {
    if (!comparisonMode || !activeComparisonDriverNumber) {
      return;
    }

    void fetchComparisonLaps(sessionKey, activeComparisonDriverNumber);
  }, [activeComparisonDriverNumber, comparisonMode, fetchComparisonLaps, sessionKey]);

  useEffect(() => {
    if (!comparisonMode || !activeComparisonDriverNumber || !activeComparisonLapNumber || telemetry.length === 0) {
      return;
    }

    void loadComparisonData(sessionKey, activeComparisonDriverNumber, activeComparisonLapNumber);
  }, [
    activeComparisonDriverNumber,
    activeComparisonLapNumber,
    comparisonMode,
    loadComparisonData,
    sessionKey,
    telemetry.length,
  ]);

  const comparisonBrakingZones = useMemo(
    () => buildBrakingZoneSummaries(comparisonData?.telemetry ?? [], comparisonData?.brakingZones ?? []),
    [comparisonData]
  );
  const metricSummaries = useMemo(
    () =>
      buildMetricSummaries(
        telemetry,
        comparisonData?.telemetry ?? [],
        primaryLapDuration,
        comparisonLapDuration,
        primaryBrakingZoneCount,
        comparisonBrakingZones.length
      ),
    [
      comparisonBrakingZones.length,
      comparisonData,
      comparisonLapDuration,
      primaryBrakingZoneCount,
      primaryLapDuration,
      telemetry,
    ]
  );

  function handleModeToggle() {
    const nextMode = !comparisonMode;
    setComparisonMode(nextMode);
    if (nextMode) {
      setIsExpanded(true);
    }
  }

  function handleDriverChange(event: ChangeEvent<HTMLSelectElement>) {
    setComparisonDriverNumber(Number(event.target.value));
  }

  function handleLapChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextLapNumber = event.target.value ? Number(event.target.value) : null;
    setComparisonLapNumber(nextLapNumber);
  }

  function handleComparisonRetry() {
    if (!activeComparisonLapNumber) {
      return;
    }

    void loadComparisonData(sessionKey, activeComparisonDriverNumber, activeComparisonLapNumber);
  }

  return (
    <section className="absolute left-4 top-[20rem] z-50 w-[min(30rem,calc(100vw-2rem))] text-white md:left-5">
      <div className="border border-white/10 bg-[#05070a]/90 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <button type="button" onClick={() => setIsExpanded((expanded) => !expanded)} className="min-w-0 text-left">
            <span className="block font-mono text-[0.65rem] uppercase tracking-[0.22em] text-emerald-200/80">
              Comparison Mode
            </span>
            <span className="mt-1 block text-sm text-slate-300">
              {comparisonMode ? 'Primary vs comparison telemetry' : 'Compare another lap or driver'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleModeToggle}
            aria-pressed={comparisonMode}
            className={`shrink-0 border px-3 py-1 font-mono text-[0.65rem] uppercase tracking-[0.16em] transition ${
              comparisonMode
                ? 'border-emerald-200/40 bg-emerald-300 text-black'
                : 'border-emerald-200/25 bg-emerald-300/10 text-emerald-100 hover:bg-emerald-300 hover:text-black'
            }`}
          >
            {comparisonMode ? 'On' : 'Off'}
          </button>
        </div>

        {isExpanded && (
          <div className="max-h-[21rem] overflow-y-auto border-t border-white/10 px-4 pb-4">
            {!comparisonMode ? (
              <div className="mt-3 border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-300">
                Toggle comparison on to overlay telemetry traces against the current primary lap.
              </div>
            ) : (
              <>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex min-w-0 flex-col gap-2 text-sm">
                    <span className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-white/45">
                      Compare Driver
                    </span>
                    <select
                      value={String(activeComparisonDriverNumber)}
                      onChange={handleDriverChange}
                      className="h-10 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-emerald-300"
                    >
                      {drivers.map((driver) => (
                        <option key={driver.driver_number} value={driver.driver_number}>
                          #{driver.driver_number} {driver.full_name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex min-w-0 flex-col gap-2 text-sm">
                    <span className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-white/45">
                      Compare Lap
                    </span>
                    <select
                      value={activeComparisonLapNumber ? String(activeComparisonLapNumber) : ''}
                      onChange={handleLapChange}
                      disabled={activeComparisonLaps.length === 0 || isComparisonLapsLoading}
                      className="h-10 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {activeComparisonLaps.length === 0 ? (
                        <option value="">{isComparisonLapsLoading ? 'Loading laps...' : 'No laps available'}</option>
                      ) : (
                        activeComparisonLaps.map((lap) => (
                          <option key={lap.lap_number} value={lap.lap_number}>
                            Lap {lap.lap_number} | {formatLapDuration(lap.lap_duration)}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 font-mono text-[0.56rem] uppercase tracking-[0.1em]">
                  {metricSummaries.map((metric) => (
                    <div key={metric.label} className="border border-white/10 bg-white/[0.035] p-2">
                      <p className="text-white/35">{metric.label}</p>
                      <p className="mt-1 text-emerald-100">{metric.value}</p>
                    </div>
                  ))}
                </div>

                {comparisonError && (
                  <div className="mt-3 border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <p>{comparisonError}</p>
                    {activeComparisonLapNumber && (
                      <button
                        type="button"
                        onClick={handleComparisonRetry}
                        className="mt-3 border border-amber-200/35 px-3 py-1.5 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-amber-100 transition hover:bg-amber-200 hover:text-black"
                      >
                        Retry comparison
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between font-mono text-[0.62rem] uppercase tracking-[0.16em] text-white/45">
                  <span>Primary: D{driverNumber} / L{selectedLapNumber ?? '--'}</span>
                  <span>Compare: D{activeComparisonDriverNumber} / L{activeComparisonLapNumber ?? '--'}</span>
                </div>

                <div className="mt-3 grid gap-1.5">
                  {CHARTS.map((chart) => {
                    const primaryValues = telemetry.map((point) => Number(point[chart.key])).filter(Number.isFinite);
                    const comparisonValues = (comparisonData?.telemetry ?? [])
                      .map((point) => Number(point[chart.key]))
                      .filter(Number.isFinite);
                    const sharedMin = chart.min ?? Math.min(...primaryValues, ...comparisonValues);
                    const sharedMax = chart.max ?? Math.max(...primaryValues, ...comparisonValues);
                    const primaryPath = buildPath(telemetry, chart, sharedMin, sharedMax);
                    const comparisonPath = buildPath(comparisonData?.telemetry ?? [], chart, sharedMin, sharedMax);

                    return (
                      <div key={chart.key} className="grid grid-cols-[4.5rem_1fr] items-center gap-3 border border-white/10 bg-white/[0.035] p-1.5">
                        <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-white/45">
                          {chart.label}
                        </p>
                        <svg
                          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                          role="img"
                          aria-label={`${chart.label} comparison over normalized lap progress`}
                          className="h-9 w-full overflow-visible"
                          preserveAspectRatio="none"
                        >
                          <line x1="0" y1={CHART_HEIGHT} x2={CHART_WIDTH} y2={CHART_HEIGHT} stroke="rgba(255,255,255,0.12)" />
                          <line x1="0" y1={CHART_HEIGHT / 2} x2={CHART_WIDTH} y2={CHART_HEIGHT / 2} stroke="rgba(255,255,255,0.08)" />
                          <path d={primaryPath} fill="none" stroke="#8cf7ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                          <path d={comparisonPath} fill="none" stroke="#f8d94a" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeDasharray="5 4" />
                        </svg>
                      </div>
                    );
                  })}
                </div>

                {isComparisonLoading && (
                  <p className="mt-3 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-emerald-100">
                    Loading comparison telemetry...
                  </p>
                )}

                <div className="mt-3 flex items-center gap-4 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-white/45">
                  <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 bg-cyan-200" />Primary</span>
                  <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 border-t border-dashed border-yellow-200" />Comparison</span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
