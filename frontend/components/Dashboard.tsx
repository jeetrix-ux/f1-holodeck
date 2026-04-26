import { RefObject } from 'react';

interface DashboardProps {
    speedRef: RefObject<HTMLSpanElement | null>;
    rpmRef: RefObject<HTMLSpanElement | null>;
    gearRef: RefObject<HTMLSpanElement | null>;
}

export default function Dashboard({ speedRef, rpmRef, gearRef }: DashboardProps) {
    return (
        <div className="absolute bottom-4 left-4 z-50 w-[min(22rem,calc(100vw-2rem))] border border-white/10 bg-[#05070a]/88 p-4 font-mono text-white shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-5">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                    <p className="text-[0.65rem] uppercase tracking-[0.22em] text-white/45">Telemetry</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-cyan-200">Live HUD</p>
                </div>
                <div className="h-2 w-12 bg-red-500" aria-hidden="true" />
            </div>

            <div className="mb-4 grid grid-cols-[1fr_auto] items-end gap-4">
                <div>
                    <p className="text-[0.65rem] uppercase tracking-[0.2em] text-white/45">Speed</p>
                    <div className="mt-1 flex items-baseline gap-2">
                        <span ref={speedRef} className="text-5xl font-semibold leading-none text-cyan-200">0</span>
                        <span className="text-xs uppercase tracking-[0.16em] text-white/50">km/h</span>
                    </div>
                </div>
                <div className="border border-white/10 bg-white/[0.04] px-4 py-3 text-center">
                    <p className="text-[0.62rem] uppercase tracking-[0.18em] text-white/45">Gear</p>
                    <span ref={gearRef} className="mt-1 block text-3xl font-semibold leading-none text-yellow-300">N</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div className="border border-white/10 bg-white/[0.035] p-3">
                    <span className="mb-1 block text-[0.62rem] uppercase tracking-[0.18em] text-white/45">RPM</span>
                    <span ref={rpmRef} className="text-2xl font-semibold">0</span>
                </div>
                <div className="border border-white/10 bg-white/[0.035] p-3">
                    <span className="mb-1 block text-[0.62rem] uppercase tracking-[0.18em] text-white/45">Mode</span>
                    <span className="text-2xl font-semibold text-emerald-200">RUN</span>
                </div>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden bg-white/10">
                <div className="h-full w-3/4 bg-gradient-to-r from-emerald-400 via-cyan-300 to-red-500" />
            </div>
        </div>
    );
}
