import { useRaceStore } from '@/stores/race-data';
import { RefObject, useEffect, useState } from 'react';

interface ControlsProps {
    progressRef: RefObject<number>; // 0 to 1
}

export default function Controls({ progressRef }: ControlsProps) {
    const { isPlaying, togglePlay, playbackSpeed, setPlaybackSpeed } = useRaceStore();
    const [sliderValue, setSliderValue] = useState(0);

    // Sync slider with progressRef (optional: update every frame or just periodically?)
    // Real-time update of React state for a slider at 60fps is bad.
    // Better: Update only when NOT dragging.
    // For now, let's just update it every 100ms so user sees progress.
    useEffect(() => {
        const interval = setInterval(() => {
            if (progressRef.current !== null && isPlaying) {
                setSliderValue(progressRef.current * 100);
            }
        }, 100);
        return () => clearInterval(interval);
    }, [progressRef, isPlaying]);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseFloat(e.target.value);
        setSliderValue(val);
        if (progressRef.current !== null) {
            // @ts-ignore - assigning to readonly prop usually but for refs it's fine if mutable
            progressRef.current = val / 100;
        }
    };

    return (
        <div className="absolute bottom-4 right-4 z-50 flex flex-col items-end gap-2 w-80">
            {/* Playback Bar */}
            <div className="w-full bg-black/80 backdrop-blur-md p-4 rounded-xl border border-white/10">
                <div className="flex items-center gap-4 mb-2">
                    <button
                        onClick={togglePlay}
                        className="w-10 h-10 flex items-center justify-center rounded-full bg-cyan-500 hover:bg-cyan-400 text-black font-bold transition-colors"
                    >
                        {isPlaying ? '||' : '▶'}
                    </button>

                    <div className="flex-1">
                        <input
                            type="range"
                            min="0"
                            max="100"
                            step="0.1"
                            value={sliderValue}
                            onChange={handleSeek}
                            className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                    </div>
                </div>

                <div className="flex justify-between text-xs text-white/50 font-mono">
                    <span>PLAYBACK SPEED</span>
                    <div className="flex gap-2">
                        {[1, 5, 10, 20].map(speed => (
                            <button
                                key={speed}
                                onClick={() => setPlaybackSpeed(speed)}
                                className={`px-2 py-1 rounded ${playbackSpeed === speed ? 'bg-white/20 text-white' : 'hover:bg-white/10'}`}
                            >
                                {speed}x
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
