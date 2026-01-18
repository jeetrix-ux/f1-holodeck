'use client';

import Scene from '@/components/Scene';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between">
      <div className="z-10 w-full items-center justify-between text-sm lg:flex">
        <div className="absolute top-4 left-4 z-50 text-white font-mono">
          <h1 className="text-2xl font-bold">F1 TELEMETRY HOLODECK</h1>
          <p className="opacity-70">Driver: Max Verstappen (Red Bull Racing) | Australian GP 2024</p>
        </div>
      </div>
      <Scene />
    </main>
  );
}
