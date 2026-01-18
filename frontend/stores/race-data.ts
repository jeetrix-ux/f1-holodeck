import { create } from 'zustand';

interface TelemetryPoint {
    date: string;
    driver_number: number;
    session_key: number;
    speed: number;
    rpm: number;
    throttle: number;
    brake: number;
    n_gear: number;
    x?: number;
    y?: number;
    z?: number;
}

interface RaceStore {
    sessionKey: number;
    telemetry: TelemetryPoint[];
    brakingZones: TelemetryPoint[];
    isLoading: boolean;
    error: string | null;
    fetchTelemetry: (sessionKey: number, driverNumber: number, lapNumber?: number) => Promise<void>;
    fetchBrakingZones: (sessionKey: number, driverNumber: number) => Promise<void>;
    isPlaying: boolean;
    playbackSpeed: number;
    togglePlay: () => void;
    setPlaybackSpeed: (speed: number) => void;
    clearError: () => void;
}

// Helper function for exponential backoff retry
async function fetchWithRetry(
    url: string,
    maxRetries: number = 3,
    initialDelay: number = 1000
): Promise<Response> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const response = await fetch(url);
            if (response.ok) {
                return response;
            }
            // If not ok, throw to trigger retry
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        } catch (error) {
            lastError = error as Error;

            // Don't retry on last attempt
            if (attempt < maxRetries - 1) {
                const delay = initialDelay * Math.pow(2, attempt);
                console.warn(`Fetch attempt ${attempt + 1} failed, retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }

    throw lastError || new Error('Failed to fetch after retries');
}

export const useRaceStore = create<RaceStore>((set) => ({
    sessionKey: 9488, // 2024 Australian Grand Prix - Melbourne
    telemetry: [],
    brakingZones: [],
    isLoading: false,
    error: null,
    isPlaying: true,
    playbackSpeed: 1, // 1 = Realtime (approx), will multiply in loop
    togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
    setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
    clearError: () => set({ error: null }),

    fetchTelemetry: async (sessionKey, driverNumber, lapNumber = 5) => { // Default to Lap 5
        set({ isLoading: true, error: null });
        try {
            // Fetch from our Python Backend, appending lap_number if provided
            let url = `http://localhost:8000/api/telemetry/${sessionKey}/${driverNumber}`;
            if (lapNumber) url += `?lap_number=${lapNumber}`;

            const response = await fetchWithRetry(url);
            const data = await response.json();

            if (!data.data || data.data.length === 0) {
                throw new Error('No telemetry data available for this session/driver/lap');
            }

            set({ telemetry: data.data, isLoading: false, error: null });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            console.error(`Failed to fetch telemetry from http://localhost:8000/api/telemetry/${sessionKey}/${driverNumber}`, error);

            if (error instanceof TypeError || errorMessage.includes('fetch')) {
                set({
                    error: "Cannot connect to backend server. Please ensure the backend is running on http://localhost:8000",
                    isLoading: false
                });
            } else {
                set({
                    error: `Failed to load telemetry data: ${errorMessage}`,
                    isLoading: false
                });
            }
        }
    },

    fetchBrakingZones: async (sessionKey, driverNumber) => {
        try {
            const response = await fetchWithRetry(`http://localhost:8000/api/analysis/braking/${sessionKey}/${driverNumber}`);
            const data = await response.json();
            set({ brakingZones: data.data || [] });
        } catch (error) {
            console.error("Failed to fetch braking zones:", error);
            // Don't set error for braking zones as it's not critical
            set({ brakingZones: [] });
        }
    }
}));
