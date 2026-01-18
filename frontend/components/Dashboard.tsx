import { RefObject } from 'react';

interface DashboardProps {
    speedRef: RefObject<HTMLSpanElement | null>;
    rpmRef: RefObject<HTMLSpanElement | null>;
    gearRef: RefObject<HTMLSpanElement | null>;
}

export default function Dashboard({ speedRef, rpmRef, gearRef }: DashboardProps) {
    return (
        <div className="absolute bottom-4 left-4 z-50 text-white font-mono bg-black/80 p-6 rounded-xl border border-white/10 backdrop-blur-md w-80">
            <div className="flex justify-between items-baseline mb-2">
                <span className="text-sm opacity-50">SPEED</span>
                <div>
                    <span ref={speedRef} className="text-4xl font-bold text-cyan-400">0</span>
                    <span className="text-sm ml-1 opacity-70">KM/H</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <span className="text-xs opacity-50 block mb-1">GEAR</span>
                    <span ref={gearRef} className="text-2xl font-bold text-yellow-400">N</span>
                </div>
                <div>
                    <span className="text-xs opacity-50 block mb-1">RPM</span>
                    <span ref={rpmRef} className="text-2xl font-bold">0</span>
                </div>
            </div>

            {/* Decorative Bar */}
            <div className="w-full h-1 bg-gray-800 mt-4 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 w-full animate-pulse opacity-50"></div>
            </div>
        </div>
    );
}
