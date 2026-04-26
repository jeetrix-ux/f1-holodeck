'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useRaceStore } from '@/stores/race-data';
import Track from './Track';
import Car from './Car';
import BrakingMarkers from './BrakingMarkers';
import Effects from './Effects';
import Dashboard from './Dashboard';
import Controls from './Controls';
import TelemetryCharts from './TelemetryCharts';
import BrakingAnalysisPanel from './BrakingAnalysisPanel';
import ComparisonPanel from './ComparisonPanel';
import { buildBrakingZoneSummaries } from '@/lib/braking-analysis';
import * as THREE from 'three';

function GameLoop({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const { isPlaying, playbackSpeed, telemetry } = useRaceStore();

  const duration = useMemo(() => {
    if (!telemetry || telemetry.length < 2) return 90000;
    const start = new Date(telemetry[0].date).getTime();
    const end = new Date(telemetry[telemetry.length - 1].date).getTime();
    return Math.max(end - start, 1);
  }, [telemetry]);

  useFrame((_, delta) => {
    if (!isPlaying) return;
    const advance = (delta * 1000 * playbackSpeed) / duration;
    progressRef.current = (progressRef.current + advance) % 1;
  });

  return null;
}

function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md border border-cyan-300/25 bg-[#060a10]/88 p-6 text-white shadow-[0_24px_90px_rgba(0,0,0,0.55)]">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.24em] text-cyan-200/70">Telemetry Sync</p>
            <p className="mt-1 text-xl font-semibold">Loading lap data</p>
          </div>
          <div className="h-10 w-10 animate-spin border-2 border-cyan-300 border-t-transparent" />
        </div>
        <div className="h-1.5 overflow-hidden bg-white/10">
          <div className="h-full w-2/3 bg-gradient-to-r from-cyan-300 via-emerald-300 to-red-500" />
        </div>
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-cyan-100/75">{message || 'Preparing scene shell'}</p>
      </div>
    </div>
  );
}

function ErrorOverlay({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 px-4 backdrop-blur-sm">
      <div className="max-w-md border border-red-400/45 bg-[#140609]/88 p-6 text-white shadow-[0_24px_90px_rgba(0,0,0,0.6)]">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center border border-red-300/40 bg-red-500/15 font-mono text-lg text-red-200">!</span>
          <div>
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.22em] text-red-200/70">Data Link Interrupted</p>
            <h2 className="text-xl font-semibold">Unable to load this lap</h2>
          </div>
        </div>
        <p className="mb-5 border border-red-300/15 bg-red-950/30 p-3 font-mono text-sm text-red-100">{error}</p>
        <button
          onClick={onRetry}
          className="border border-cyan-200/40 bg-cyan-300 px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-black transition-colors hover:bg-white"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

function CarFallback() {
  return (
    <mesh position={[0, 0.75, 0]}>
      <boxGeometry args={[2.4, 0.6, 4.5]} />
      <meshStandardMaterial color="#4fd1c5" transparent opacity={0.65} />
    </mesh>
  );
}

interface SceneProps {
  focusMode?: boolean;
}

interface SelectedBrakingZoneState {
  id: number;
  sessionKey: number;
  driverNumber: number;
  lapNumber: number | null;
}

export default function Scene({ focusMode = false }: SceneProps) {
  const {
    sessionKey,
    driverNumber,
    selectedLapNumber,
    loadRaceData,
    fetchBrakingZones,
    telemetry,
    brakingZones,
    isLoading,
    isBrakingLoading,
    brakingError,
    loadingMessage,
    error,
    clearError,
  } = useRaceStore();

  const speedRef = useRef<HTMLSpanElement>(null);
  const rpmRef = useRef<HTMLSpanElement>(null);
  const gearRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);
  const [selectedBrakingZoneState, setSelectedBrakingZoneState] = useState<SelectedBrakingZoneState | null>(null);

  useEffect(() => {
    void loadRaceData(sessionKey, driverNumber);
  }, [driverNumber, loadRaceData, sessionKey]);

  useEffect(() => {
    progressRef.current = 0;
  }, [driverNumber, selectedLapNumber, sessionKey]);

  const handleRetry = () => {
    clearError();
    void loadRaceData(sessionKey, driverNumber, selectedLapNumber ?? undefined);
  };

  const handleBrakingRetry = () => {
    if (selectedLapNumber === null) {
      return;
    }

    void fetchBrakingZones(sessionKey, driverNumber, selectedLapNumber);
  };

  const { center, scale, validPoints } = useMemo(() => {
    if (!telemetry || telemetry.length === 0) return { center: new THREE.Vector3(), scale: 1, validPoints: [] };
    const valid = telemetry.filter((point) => point.x !== undefined && point.y !== undefined);
    if (valid.length === 0) return { center: new THREE.Vector3(), scale: 1, validPoints: [] };

    const totals = valid.reduce(
      (acc, point) => {
        acc.x += point.x!;
        acc.y += point.y!;
        return acc;
      },
      { x: 0, y: 0 }
    );

    return {
      center: new THREE.Vector3(totals.x / valid.length, 0, totals.y / valid.length),
      scale: 0.01,
      validPoints: valid,
    };
  }, [telemetry]);

  const trackPoints = useMemo(
    () =>
      validPoints.map(
        (point) => new THREE.Vector3((point.x! - center.x) * scale, 0, -(point.y! - center.z) * scale)
      ),
    [validPoints, center, scale]
  );
  const brakingZoneSummaries = useMemo(
    () => buildBrakingZoneSummaries(validPoints, brakingZones),
    [brakingZones, validPoints]
  );
  const selectedBrakingZoneId =
    selectedBrakingZoneState?.sessionKey === sessionKey &&
    selectedBrakingZoneState.driverNumber === driverNumber &&
    selectedBrakingZoneState.lapNumber === selectedLapNumber
      ? selectedBrakingZoneState.id
      : null;
  const selectedBrakingZone = brakingZoneSummaries.find((zone) => zone.id === selectedBrakingZoneId) ?? null;

  function handleSelectBrakingZone(zoneId: number | null) {
    setSelectedBrakingZoneState(
      zoneId === null
        ? null
        : {
            id: zoneId,
            sessionKey,
            driverNumber,
            lapNumber: selectedLapNumber,
          }
    );
  }

  return (
    <div className="relative h-screen w-full bg-black">
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_42%,transparent_0%,transparent_38%,rgba(0,0,0,0.62)_82%)]" />
      {isLoading && <LoadingOverlay message={loadingMessage} />}
      {error && <ErrorOverlay error={error} onRetry={handleRetry} />}

      <Canvas>
        <PerspectiveCamera makeDefault position={[0, 100, 100]} />
        <OrbitControls minDistance={10} maxDistance={300} maxPolarAngle={Math.PI / 2 - 0.05} />

        <Effects />
        <ambientLight intensity={0.35} />
        <pointLight position={[10, 10, 10]} intensity={0.8} />
        <gridHelper args={[500, 50, 0x444444, 0x222222]} position={[0, -0.1, 0]} />
        <GameLoop progressRef={progressRef} />

        {trackPoints.length > 0 ? (
          <>
            <Track points={trackPoints} />
            <Suspense fallback={<CarFallback />}>
              <Car
                data={validPoints}
                center={center}
                scale={scale}
                speedRef={speedRef}
                rpmRef={rpmRef}
                gearRef={gearRef}
                progressRef={progressRef}
              />
            </Suspense>
            <BrakingMarkers trackCenter={center} scale={scale} selectedZone={selectedBrakingZone} />
          </>
        ) : (
          <CarFallback />
        )}

        <Environment preset="city" background={false} />
      </Canvas>

      {isBrakingLoading && !isLoading && !focusMode && (
        <div className="absolute bottom-36 right-4 z-40 border border-cyan-500/30 bg-[#071018]/84 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] text-cyan-200 shadow-lg backdrop-blur">
          Analyzing braking zones...
        </div>
      )}

      {brakingError && !isLoading && !isBrakingLoading && !focusMode && (
        <div className="absolute bottom-36 right-4 z-40 max-w-sm border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 shadow-lg backdrop-blur">
          <p>{brakingError}</p>
          {selectedLapNumber !== null && (
            <button
              type="button"
              onClick={handleBrakingRetry}
              className="mt-3 border border-amber-200/35 px-3 py-1.5 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-amber-100 transition hover:bg-amber-200 hover:text-black"
            >
              Retry braking scan
            </button>
          )}
        </div>
      )}

      {!focusMode && (
        <>
          <Dashboard speedRef={speedRef} rpmRef={rpmRef} gearRef={gearRef} />
          <ComparisonPanel primaryBrakingZoneCount={brakingZoneSummaries.length} />
          <BrakingAnalysisPanel
            zones={brakingZoneSummaries}
            selectedZoneId={selectedBrakingZoneId}
            isLoading={isBrakingLoading}
            error={brakingError}
            onSelectZone={handleSelectBrakingZone}
          />
          <TelemetryCharts data={validPoints} progressRef={progressRef} />
          <Controls progressRef={progressRef} />
        </>
      )}
    </div>
  );
}
