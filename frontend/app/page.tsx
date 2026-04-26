'use client';

import Scene from '@/components/Scene';
import SelectionPanel from '@/components/SelectionPanel';
import { useRaceStore } from '@/stores/race-data';
import { useState } from 'react';

function formatSessionDate(dateStart?: string) {
  if (!dateStart) {
    return 'Live timing source';
  }

  const sessionDate = new Date(dateStart);
  if (Number.isNaN(sessionDate.getTime())) {
    return dateStart;
  }

  return sessionDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Home() {
  const [focusMode, setFocusMode] = useState(false);
  const selectedLapNumber = useRaceStore((state) => state.selectedLapNumber);
  const sessions = useRaceStore((state) => state.sessions);
  const drivers = useRaceStore((state) => state.drivers);
  const driversSessionKey = useRaceStore((state) => state.driversSessionKey);
  const sessionKey = useRaceStore((state) => state.sessionKey);
  const driverNumber = useRaceStore((state) => state.driverNumber);
  const telemetry = useRaceStore((state) => state.telemetry);
  const brakingZones = useRaceStore((state) => state.brakingZones);
  const isLoading = useRaceStore((state) => state.isLoading);
  const isBrakingLoading = useRaceStore((state) => state.isBrakingLoading);
  const currentSession = sessions.find((session) => session.session_key === sessionKey);
  const currentDriver =
    driversSessionKey === sessionKey ? drivers.find((driver) => driver.driver_number === driverNumber) : undefined;
  const driverLabel = currentDriver ? currentDriver.full_name : `Driver ${driverNumber}`;
  const driverMeta = currentDriver?.team_name ? `#${driverNumber} | ${currentDriver.team_name}` : `#${driverNumber}`;
  const lapLabel = selectedLapNumber ? `Lap ${selectedLapNumber}` : isLoading ? 'Resolving lap' : 'Latest completed lap';

  return (
    <main className="relative min-h-screen">
      <button
        type="button"
        onClick={() => setFocusMode((isFocused) => !isFocused)}
        aria-pressed={focusMode}
        className="absolute right-4 top-4 z-[70] border border-cyan-200/30 bg-[#05070a]/88 px-3 py-2 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-cyan-100 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:border-cyan-100 hover:bg-cyan-300 hover:text-black sm:right-5 sm:top-5"
      >
        {focusMode ? 'Show HUD' : 'Track Focus'}
      </button>

      {!focusMode && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-50 px-4 pt-4 sm:px-5">
          <div className="mx-auto flex max-w-[1500px] flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="pointer-events-auto w-full border border-white/10 bg-[#070a0f]/78 p-4 text-white shadow-[0_22px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl md:flex-1 xl:max-w-2xl sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-2 w-8 bg-red-500" aria-hidden="true" />
                <p className="font-mono text-[0.68rem] uppercase tracking-[0.28em] text-cyan-200/80">F1 Telemetry Holodeck</p>
                <span className="ml-auto border border-emerald-400/25 bg-emerald-400/10 px-2 py-1 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-emerald-200">
                  {isLoading ? 'Syncing' : 'Live Data'}
                </span>
              </div>

              <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/45">
                    {currentSession ? `${currentSession.country_name} | ${formatSessionDate(currentSession.date_start)}` : `Session ${sessionKey}`}
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-normal sm:text-3xl">
                    {currentSession ? `${currentSession.location} ${currentSession.session_name}` : `Session ${sessionKey}`}
                  </h1>
                  <p className="mt-2 text-sm text-slate-300">
                    <span className="font-medium text-white">{driverLabel}</span>
                    <span className="mx-2 text-white/25">/</span>
                    <span>{driverMeta}</span>
                  </p>
                </div>

                <div className="grid min-w-52 grid-cols-3 border border-white/10 bg-white/[0.04] text-center font-mono">
                  <div className="border-r border-white/10 px-3 py-2">
                    <p className="text-[0.62rem] uppercase tracking-[0.18em] text-white/40">Lap</p>
                    <p className="mt-1 text-base font-semibold text-white">{lapLabel.replace('Lap ', '')}</p>
                  </div>
                  <div className="border-r border-white/10 px-3 py-2">
                    <p className="text-[0.62rem] uppercase tracking-[0.18em] text-white/40">Points</p>
                    <p className="mt-1 text-base font-semibold text-cyan-200">{telemetry.length || '-'}</p>
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-[0.62rem] uppercase tracking-[0.18em] text-white/40">Braking</p>
                    <p className="mt-1 text-base font-semibold text-red-300">
                      {isBrakingLoading ? '...' : brakingZones.length || '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pointer-events-auto w-full md:w-auto">
              <SelectionPanel />
            </div>
          </div>
        </div>
      )}
      <Scene focusMode={focusMode} />
    </main>
  );
}
