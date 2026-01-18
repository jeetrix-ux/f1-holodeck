'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { useRaceStore } from '@/stores/race-data';
import Track from './Track';
import Car from './Car';
import BrakingMarkers from './BrakingMarkers';
import Effects from './Effects';
import Dashboard from './Dashboard';
import Controls from './Controls';
import TrackModel from './TrackModel';
import * as THREE from 'three';

// Helper component to run the game loop (since useFrame must be inside Canvas)
function GameLoop({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const { isPlaying, playbackSpeed, telemetry } = useRaceStore();

  // We need total duration to calculate delta progress
  // But telemetry might not be loaded yet. 
  // Simplified: Assume 90 seconds (1:30) for a lap if unknown? 
  // Better: Calculate from telemetry if available.

  const duration = useMemo(() => {
    if (!telemetry || telemetry.length < 2) return 90000; // default 90s ms
    const start = new Date(telemetry[0].date).getTime();
    const end = new Date(telemetry[telemetry.length - 1].date).getTime();
    return end - start;
  }, [telemetry]);

  useFrame((state, delta) => {
    if (!isPlaying) return;

    // Advance progress
    // delta is in seconds. duration is in ms.
    // We want to advance (delta * 1000 * speed) ms.
    // fraction = (delta * 1000 * speed) / duration

    const advance = (delta * 1000 * playbackSpeed) / duration;
    progressRef.current = (progressRef.current + advance) % 1;
  });

  return null;
}

// Loading component
function LoadingOverlay() {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-white text-lg font-mono">Loading telemetry data...</p>
      </div>
    </div>
  );
}

// Error component
function ErrorOverlay({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm">
      <div className="text-center max-w-md p-6 bg-red-900/20 border border-red-500/50 rounded-xl">
        <div className="text-red-500 text-5xl mb-4">⚠</div>
        <h2 className="text-white text-xl font-bold mb-2">Error Loading Data</h2>
        <p className="text-red-300 mb-4 font-mono text-sm">{error}</p>
        <button
          onClick={onRetry}
          className="px-6 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-lg transition-colors"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

export default function Scene() {
  const { fetchTelemetry, fetchBrakingZones, telemetry, isLoading, error, clearError } = useRaceStore();

  // Dashboard Refs
  const speedRef = useRef<HTMLSpanElement>(null);
  const rpmRef = useRef<HTMLSpanElement>(null);
  const gearRef = useRef<HTMLSpanElement>(null);

  // Playback Ref (0 to 1) - Shared source of truth for Time
  const progressRef = useRef(0);

  useEffect(() => {
    // Australian GP 2024 - Race session (Melbourne)
    // Session 9488 = 2024 Australian Grand Prix Race at Melbourne
    fetchTelemetry(9488, 1, 5); // Fetch Lap 5 of Verstappen
    fetchBrakingZones(9488, 1);
  }, [fetchTelemetry, fetchBrakingZones]);

  const handleRetry = () => {
    clearError();
    fetchTelemetry(9488, 1, 5);
    fetchBrakingZones(9488, 1);
  };

  const { center, scale, validPoints } = useMemo(() => {
    if (!telemetry || telemetry.length === 0) return { center: new THREE.Vector3(), scale: 1, validPoints: [] };
    const valid = telemetry.filter(p => p.x !== undefined && p.y !== undefined);
    if (valid.length === 0) return { center: new THREE.Vector3(), scale: 1, validPoints: [] };

    const c = new THREE.Vector3();
    valid.forEach(p => c.add(new THREE.Vector3(p.x!, p.z || 0, p.y!)));
    c.divideScalar(valid.length);
    const s = 0.01;
    return { center: c, scale: s, validPoints: valid };
  }, [telemetry]);

  const trackPoints = useMemo(() => {
    // Flip the track by inverting the Y coordinate (Z in 3D space)
    return validPoints.map(p =>
      new THREE.Vector3((p.x! - center.x) * scale, 0, -(p.y! - center.z) * scale)
    );
  }, [validPoints, center, scale]);

  return (
    <div className="h-screen w-full bg-black relative">
      {isLoading && <LoadingOverlay />}
      {error && <ErrorOverlay error={error} onRetry={handleRetry} />}

      <Canvas>
        <PerspectiveCamera makeDefault position={[0, 100, 100]} />
        {/* maxPolarAngle limits camera to above ground (prevents going under the map) */}
        <OrbitControls minDistance={10} maxDistance={300} maxPolarAngle={Math.PI / 2 - 0.05} />

        {/* Global Post-Processing Effects */}
        <Effects />

        {/* Lighting adjustments for dark mode */}
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={0.5} />

        {/* Reference Grid */}
        <gridHelper args={[500, 50, 0x444444, 0x222222]} position={[0, -0.1, 0]} />

        {/* Game Loop Logic */}
        <GameLoop progressRef={progressRef} />

        {trackPoints.length > 0 && (
          <>
            <Track points={trackPoints} />
            <Car
              data={validPoints}
              center={center}
              scale={scale}
              speedRef={speedRef}
              rpmRef={rpmRef}
              gearRef={gearRef}
              progressRef={progressRef}
            />
            <BrakingMarkers trackCenter={center} scale={scale} />
          </>
        )}
        {/* Track model disabled - using real telemetry data instead */}
        {/* <TrackModel scale={scale} /> */}

        <Environment preset="city" background={false} />
      </Canvas>

      <Dashboard speedRef={speedRef} rpmRef={rpmRef} gearRef={gearRef} />
      <Controls progressRef={progressRef} />
    </div>
  );
}
