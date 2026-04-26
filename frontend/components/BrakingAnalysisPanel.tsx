'use client';

import { useMemo, useState } from 'react';
import type { BrakingZoneSummary } from '@/lib/braking-analysis';

interface BrakingAnalysisPanelProps {
  zones: BrakingZoneSummary[];
  selectedZoneId: number | null;
  isLoading: boolean;
  error: string | null;
  onSelectZone: (zoneId: number | null) => void;
}

function formatSpeed(value: number | null) {
  return value === null ? '--' : `${Math.round(value)} km/h`;
}

function formatDelta(value: number | null) {
  return value === null ? '--' : `${Math.round(value)} km/h`;
}

function formatPercent(value: number | null) {
  return value === null ? '--' : `${Math.round(value)}%`;
}

function formatProgress(value: number | null) {
  return value === null ? '--' : `${Math.round(value * 100)}%`;
}

function formatSeconds(value: number | null) {
  return value === null ? '--' : `${value.toFixed(1)}s`;
}

function formatTimestamp(timestamp: string | null) {
  if (!timestamp) {
    return '--';
  }

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return date.toLocaleTimeString('en-US', {
    hour12: false,
    minute: '2-digit',
    second: '2-digit',
  });
}

function pickMaxZone(
  zones: BrakingZoneSummary[],
  selector: (zone: BrakingZoneSummary) => number | null
) {
  return zones.reduce<BrakingZoneSummary | null>((bestZone, zone) => {
    const value = selector(zone);
    const bestValue = bestZone ? selector(bestZone) : null;

    if (value === null) {
      return bestZone;
    }

    if (bestValue === null || value > bestValue) {
      return zone;
    }

    return bestZone;
  }, null);
}

export default function BrakingAnalysisPanel({
  zones,
  selectedZoneId,
  isLoading,
  error,
  onSelectZone,
}: BrakingAnalysisPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const metrics = useMemo(() => {
    const hardestZone = pickMaxZone(zones, (zone) => zone.maxBrakeIntensity);
    const longestZone = pickMaxZone(zones, (zone) => zone.durationSeconds);
    const highestSpeedZone = pickMaxZone(zones, (zone) => zone.highestSpeed);

    return { hardestZone, longestZone, highestSpeedZone };
  }, [zones]);

  const selectedZone = zones.find((zone) => zone.id === selectedZoneId) ?? null;
  const summaryLabel = isLoading ? 'Analyzing' : `${zones.length} zones`;

  return (
    <section className="absolute right-4 top-[20rem] z-50 w-[min(23rem,calc(100vw-2rem))] text-white md:right-5">
      <div className="border border-white/10 bg-[#05070a]/90 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-white/[0.04]"
          aria-expanded={isExpanded}
        >
          <span>
            <span className="block font-mono text-[0.65rem] uppercase tracking-[0.22em] text-red-200/80">
              Braking Analysis
            </span>
            <span className="mt-1 block text-sm text-slate-300">{summaryLabel}</span>
          </span>
          <span className="shrink-0 border border-red-200/25 bg-red-400/10 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-red-100">
            {isExpanded ? 'Hide' : 'Details'}
          </span>
        </button>

        {isExpanded && (
          <div className="border-t border-white/10 px-4 pb-4">
            {error && (
              <div className="mt-3 border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                {error}
              </div>
            )}

            {!error && zones.length === 0 && (
              <div className="mt-3 border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-300">
                {isLoading ? 'Scanning lap telemetry for braking zones...' : 'No hard braking zones detected for this lap.'}
              </div>
            )}

            {zones.length > 0 && (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[0.62rem] uppercase tracking-[0.14em]">
                  <div className="border border-white/10 bg-white/[0.035] p-2">
                    <p className="text-white/40">Hardest</p>
                    <p className="mt-1 text-red-200">
                      {metrics.hardestZone ? `Z${metrics.hardestZone.id} / ${formatPercent(metrics.hardestZone.maxBrakeIntensity)}` : '--'}
                    </p>
                  </div>
                  <div className="border border-white/10 bg-white/[0.035] p-2">
                    <p className="text-white/40">Longest</p>
                    <p className="mt-1 text-cyan-100">
                      {metrics.longestZone ? `Z${metrics.longestZone.id} / ${formatSeconds(metrics.longestZone.durationSeconds)}` : '--'}
                    </p>
                  </div>
                  <div className="border border-white/10 bg-white/[0.035] p-2">
                    <p className="text-white/40">Fastest</p>
                    <p className="mt-1 text-emerald-100">
                      {metrics.highestSpeedZone ? `Z${metrics.highestSpeedZone.id} / ${formatSpeed(metrics.highestSpeedZone.highestSpeed)}` : '--'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                  {zones.map((zone) => {
                    const isSelected = zone.id === selectedZoneId;

                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => onSelectZone(isSelected ? null : zone.id)}
                        className={`w-full border p-3 text-left transition ${
                          isSelected
                            ? 'border-red-300/70 bg-red-500/15 shadow-[0_0_24px_rgba(248,113,113,0.12)]'
                            : 'border-white/10 bg-white/[0.035] hover:border-red-200/35 hover:bg-red-500/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-red-100">
                            Zone {zone.id}
                          </p>
                          <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-white/45">
                            {formatProgress(zone.lapProgress)} lap / +{formatSeconds(zone.relativeTimeSeconds)}
                          </p>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <p className="font-mono uppercase tracking-[0.14em] text-white/35">Entry</p>
                            <p className="mt-1 text-slate-200">{formatSpeed(zone.speedBefore)}</p>
                          </div>
                          <div>
                            <p className="font-mono uppercase tracking-[0.14em] text-white/35">Exit</p>
                            <p className="mt-1 text-slate-200">{formatSpeed(zone.speedAfter)}</p>
                          </div>
                          <div>
                            <p className="font-mono uppercase tracking-[0.14em] text-white/35">Drop</p>
                            <p className="mt-1 text-red-200">{formatDelta(zone.speedDrop)}</p>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/45">
                          <span>Brake {formatPercent(zone.maxBrakeIntensity)}</span>
                          <span>{formatTimestamp(zone.timestamp)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedZone && (
                  <p className="mt-3 border border-red-300/20 bg-red-500/10 p-2 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-red-100">
                    Highlighting Zone {selectedZone.id} on the track markers.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
