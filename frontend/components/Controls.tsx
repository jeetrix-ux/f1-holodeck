import { useRaceStore } from '@/stores/race-data';
import { type MutableRefObject, useEffect, useState } from 'react';

interface ControlsProps {
    progressRef: MutableRefObject<number>;
}

export default function Controls({ progressRef }: ControlsProps) {
    const { isPlaying, togglePlay, playbackSpeed, setPlaybackSpeed } = useRaceStore();
    const [sliderValue, setSliderValue] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setSliderValue(progressRef.current * 100);
        }, 100);
        return () => clearInterval(interval);
    }, [progressRef]);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setSliderValue(value);
        progressRef.current = value / 100;
    };

    return (
        <div className="absolute bottom-4 right-4 z-50 flex w-[min(23rem,calc(100vw-2rem))] flex-col items-end gap-2">
            <div className="w-full border border-white/10 bg-[#05070a]/88 p-4 text-white shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
                <div className="mb-3 flex items-center gap-4">
                    <button
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Pause playback' : 'Resume playback'}
                        title={isPlaying ? 'Pause playback' : 'Resume playback'}
                        className="flex h-11 w-11 shrink-0 items-center justify-center border border-cyan-200/30 bg-cyan-300 font-mono text-lg font-semibold text-black transition-colors hover:bg-white"
                    >
                        {isPlaying ? 'II' : '>'}
                    </button>

                    <div className="flex-1">
                        <div className="mb-2 flex justify-between font-mono text-[0.62rem] uppercase tracking-[0.18em] text-white/45">
                            <span>Lap Progress</span>
                            <span>{sliderValue.toFixed(1)}%</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            step="0.1"
                            value={sliderValue}
                            onChange={handleSeek}
                            aria-label="Telemetry playback progress"
                            className="h-1.5 w-full cursor-pointer appearance-none bg-white/15 accent-cyan-300"
                        />
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 font-mono text-xs text-white/50">
                    <span className="uppercase tracking-[0.18em]">Playback Speed</span>
                    <div className="grid grid-cols-4 gap-1">
                        {[1, 5, 10, 20].map(speed => (
                            <button
                                key={speed}
                                onClick={() => setPlaybackSpeed(speed)}
                                className={`px-2.5 py-1.5 transition ${playbackSpeed === speed ? 'bg-red-500 text-white' : 'border border-white/10 text-white/60 hover:bg-white/10 hover:text-white'}`}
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
