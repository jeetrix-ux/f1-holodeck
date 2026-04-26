'use client';

import { type ChangeEvent, useEffect, useState } from 'react';
import { type DriverSummary, type LapSummary, type SessionSummary, useRaceStore } from '@/stores/race-data';

const AVAILABLE_YEARS = [2025, 2024, 2023, 2022];

function formatSessionLabel(session: SessionSummary) {
  const sessionDate = new Date(session.date_start);
  const dateLabel = Number.isNaN(sessionDate.getTime())
    ? session.date_start
    : sessionDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

  return `${session.location} ${session.session_name} | ${dateLabel}`;
}

function formatDriverLabel(driver: DriverSummary) {
  const numberLabel = `#${driver.driver_number}`;
  const teamLabel = driver.team_name ? ` | ${driver.team_name}` : '';
  return `${numberLabel} ${driver.full_name}${teamLabel}`;
}

function formatLapDuration(duration?: number | null) {
  if (!duration) {
    return 'No time';
  }

  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;
  return `${minutes}:${seconds.toFixed(3).padStart(6, '0')}`;
}

function formatLapLabel(lap: LapSummary, defaultLapNumber: number | null) {
  const status = lap.lap_duration ? 'Complete' : 'Incomplete';
  const defaultLabel = lap.lap_number === defaultLapNumber ? ' | Default' : '';
  return `Lap ${lap.lap_number} | ${formatLapDuration(lap.lap_duration)} | ${status}${defaultLabel}`;
}

export default function SelectionPanel() {
  const selectedYear = useRaceStore((state) => state.selectedYear);
  const sessionKey = useRaceStore((state) => state.sessionKey);
  const driverNumber = useRaceStore((state) => state.driverNumber);
  const selectedLapNumber = useRaceStore((state) => state.selectedLapNumber);
  const sessions = useRaceStore((state) => state.sessions);
  const drivers = useRaceStore((state) => state.drivers);
  const driversSessionKey = useRaceStore((state) => state.driversSessionKey);
  const laps = useRaceStore((state) => state.laps);
  const lapsSessionKey = useRaceStore((state) => state.lapsSessionKey);
  const lapsDriverNumber = useRaceStore((state) => state.lapsDriverNumber);
  const defaultLapNumber = useRaceStore((state) => state.defaultLapNumber);
  const isSelectionLoading = useRaceStore((state) => state.isSelectionLoading);
  const isLapsLoading = useRaceStore((state) => state.isLapsLoading);
  const isLoading = useRaceStore((state) => state.isLoading);
  const selectionError = useRaceStore((state) => state.selectionError);
  const fetchSessions = useRaceStore((state) => state.fetchSessions);
  const fetchDrivers = useRaceStore((state) => state.fetchDrivers);
  const loadRaceData = useRaceStore((state) => state.loadRaceData);
  const setSelectedYear = useRaceStore((state) => state.setSelectedYear);
  const setSelection = useRaceStore((state) => state.setSelection);

  const [yearValue, setYearValue] = useState(String(selectedYear));
  const [sessionValue, setSessionValue] = useState(String(sessionKey));
  const [driverValue, setDriverValue] = useState(String(driverNumber));
  const [lapValue, setLapValue] = useState(selectedLapNumber ? String(selectedLapNumber) : '');

  useEffect(() => {
    setYearValue(String(selectedYear));
  }, [selectedYear]);

  useEffect(() => {
    setSessionValue(String(sessionKey));
  }, [sessionKey]);

  useEffect(() => {
    setDriverValue(String(driverNumber));
  }, [driverNumber]);

  useEffect(() => {
    setLapValue(selectedLapNumber ? String(selectedLapNumber) : '');
  }, [selectedLapNumber]);

  useEffect(() => {
    let isCancelled = false;

    async function initializeSelection() {
      const { selectedYear: initialYear, sessionKey: initialSessionKey, driverNumber: initialDriverNumber } =
        useRaceStore.getState();

      const loadedSessions = await fetchSessions(initialYear);
      if (isCancelled || loadedSessions.length === 0) {
        return;
      }

      const nextSession =
        loadedSessions.find((session) => session.session_key === initialSessionKey) ?? loadedSessions[0];
      setSessionValue(String(nextSession.session_key));

      const loadedDrivers = await fetchDrivers(nextSession.session_key);
      if (isCancelled || loadedDrivers.length === 0) {
        return;
      }

      const nextDriver =
        loadedDrivers.find((driver) => driver.driver_number === initialDriverNumber) ?? loadedDrivers[0];
      setDriverValue(String(nextDriver.driver_number));

      if (nextSession.session_key !== initialSessionKey || nextDriver.driver_number !== initialDriverNumber) {
        setSelection(nextSession.session_key, nextDriver.driver_number);
      }
    }

    void initializeSelection();

    return () => {
      isCancelled = true;
    };
  }, [fetchDrivers, fetchSessions, setSelection]);

  async function applySessionSelection(nextSessionKey: number, preferredDriverNumber?: number) {
    setSessionValue(String(nextSessionKey));
    setLapValue('');

    const loadedDrivers = await fetchDrivers(nextSessionKey);
    if (loadedDrivers.length === 0) {
      setDriverValue('');
      return;
    }

    const nextDriver =
      loadedDrivers.find((driver) => driver.driver_number === preferredDriverNumber) ?? loadedDrivers[0];

    setDriverValue(String(nextDriver.driver_number));
    setSelection(nextSessionKey, nextDriver.driver_number);
  }

  async function handleYearChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextYear = Number(event.target.value);
    setYearValue(String(nextYear));
    setSelectedYear(nextYear);

    const loadedSessions = await fetchSessions(nextYear);
    if (loadedSessions.length === 0) {
      setSessionValue('');
      setDriverValue('');
      setLapValue('');
      return;
    }

    await applySessionSelection(loadedSessions[0].session_key);
  }

  async function handleSessionChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextSessionKey = Number(event.target.value);
    await applySessionSelection(nextSessionKey, driverNumber);
  }

  function handleDriverChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextDriverNumber = Number(event.target.value);
    setDriverValue(String(nextDriverNumber));
    setLapValue('');
    setSelection(sessionKey, nextDriverNumber);
  }

  function handleLapChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextLapValue = event.target.value;
    const nextLapNumber = nextLapValue ? Number(nextLapValue) : undefined;
    setLapValue(nextLapValue);
    void loadRaceData(sessionKey, driverNumber, nextLapNumber);
  }

  const activeDrivers = driversSessionKey === Number(sessionValue) ? drivers : [];
  const activeLaps =
    lapsSessionKey === Number(sessionValue) && lapsDriverNumber === Number(driverValue) ? laps : [];
  const currentLap = activeLaps.find((lap) => lap.lap_number === Number(lapValue));
  const hasValidSelection = Boolean(sessionValue && driverValue);
  const lapStatusLabel = isLapsLoading
    ? 'Loading laps'
    : currentLap
      ? `${formatLapDuration(currentLap.lap_duration)} | ${currentLap.lap_duration ? 'Complete' : 'Incomplete'}`
      : defaultLapNumber
        ? `Auto lap ${defaultLapNumber}`
        : 'Auto latest';

  return (
    <aside className="w-full border border-white/10 bg-[#070a0f]/82 p-4 text-white shadow-[0_22px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl md:w-[390px] xl:w-[520px]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.28em] text-cyan-200/80">Session Control</p>
          <h2 className="mt-1 text-base font-semibold tracking-normal">Load a live OpenF1 lap</h2>
        </div>
        <div className="hidden border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-1 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-cyan-100 xl:block">
          {isSelectionLoading ? 'Syncing' : 'Ready'}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[0.72fr_1.28fr]">
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-white/45">Season</span>
          <select
            value={yearValue}
            onChange={handleYearChange}
            className="h-11 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {AVAILABLE_YEARS.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-white/45">Session</span>
          <select
            value={sessionValue}
            onChange={handleSessionChange}
            disabled={sessions.length === 0 || isSelectionLoading}
            className="h-11 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sessions.length === 0 ? (
              <option value="">No sessions available</option>
            ) : (
              sessions.map((session) => (
                <option key={session.session_key} value={session.session_key}>
                  {formatSessionLabel(session)}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-white/45">Driver</span>
          <select
            value={driverValue}
            onChange={handleDriverChange}
            disabled={activeDrivers.length === 0 || isSelectionLoading}
            className="h-11 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activeDrivers.length === 0 ? (
              <option value="">No drivers available</option>
            ) : (
              activeDrivers.map((driver) => (
                <option key={driver.driver_number} value={driver.driver_number}>
                  {formatDriverLabel(driver)}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-white/45">Lap</span>
          <select
            value={lapValue}
            onChange={handleLapChange}
            disabled={!hasValidSelection || activeLaps.length === 0 || isLapsLoading || isLoading}
            className="h-11 w-full min-w-0 border border-white/10 bg-[#111725] px-3 text-sm text-white outline-none transition focus:border-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activeLaps.length === 0 ? (
              <option value="">{isLapsLoading ? 'Loading laps...' : 'Auto latest completed'}</option>
            ) : (
              <>
                <option value="">Auto latest completed</option>
                {activeLaps.map((lap) => (
                  <option key={lap.lap_number} value={lap.lap_number}>
                    {formatLapLabel(lap, defaultLapNumber)}
                  </option>
                ))}
              </>
            )}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-300">
        <p className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-white/40">Lap Mode</p>
        <p className={`font-mono text-[0.65rem] uppercase tracking-[0.18em] ${hasValidSelection ? 'text-cyan-100' : 'text-amber-200'}`}>
          {hasValidSelection ? `S ${sessionValue} | D ${driverValue} | ${lapStatusLabel}` : 'Waiting for valid input'}
        </p>
      </div>

      {selectionError && (
        <div className="mt-4 border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {selectionError}
        </div>
      )}
    </aside>
  );
}
