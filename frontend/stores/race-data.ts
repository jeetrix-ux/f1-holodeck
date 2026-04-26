import { create } from 'zustand';

export interface TelemetryPoint {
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

export interface SessionSummary {
    session_key: number;
    session_name: string;
    session_type: string;
    location: string;
    country_name: string;
    date_start: string;
    year: number;
}

export interface DriverSummary {
    driver_number: number;
    full_name: string;
    name_acronym?: string;
    team_name?: string;
    team_colour?: string;
}

export interface LapSummary {
    lap_number: number;
    lap_duration?: number | null;
    date_start?: string;
    is_pit_out_lap?: boolean;
}

export interface ComparisonDataSet {
    sessionKey: number;
    driverNumber: number;
    lapNumber: number;
    telemetry: TelemetryPoint[];
    brakingZones: TelemetryPoint[];
    lapDuration: number | null;
}

interface RaceStore {
    selectedYear: number;
    sessionKey: number;
    driverNumber: number;
    selectedLapNumber: number | null;
    telemetry: TelemetryPoint[];
    brakingZones: TelemetryPoint[];
    brakingError: string | null;
    sessions: SessionSummary[];
    drivers: DriverSummary[];
    driversSessionKey: number | null;
    laps: LapSummary[];
    lapsSessionKey: number | null;
    lapsDriverNumber: number | null;
    defaultLapNumber: number | null;
    comparisonMode: boolean;
    comparisonDriverNumber: number | null;
    comparisonLapNumber: number | null;
    comparisonLaps: LapSummary[];
    comparisonLapsDriverNumber: number | null;
    comparisonData: ComparisonDataSet | null;
    isLoading: boolean;
    isBrakingLoading: boolean;
    isSelectionLoading: boolean;
    isLapsLoading: boolean;
    isComparisonLoading: boolean;
    isComparisonLapsLoading: boolean;
    loadingMessage: string;
    error: string | null;
    selectionError: string | null;
    comparisonError: string | null;
    setSelectedYear: (year: number) => void;
    loadRaceData: (sessionKey?: number, driverNumber?: number, lapNumber?: number) => Promise<void>;
    fetchTelemetry: (sessionKey: number, driverNumber: number, lapNumber: number) => Promise<TelemetryPoint[]>;
    fetchBrakingZones: (sessionKey: number, driverNumber: number, lapNumber: number) => Promise<void>;
    fetchSessions: (year?: number) => Promise<SessionSummary[]>;
    fetchDrivers: (sessionKey: number) => Promise<DriverSummary[]>;
    fetchLaps: (sessionKey: number, driverNumber: number) => Promise<{ laps: LapSummary[]; defaultLapNumber: number | null }>;
    setSelection: (sessionKey: number, driverNumber: number) => void;
    setComparisonMode: (enabled: boolean) => void;
    setComparisonDriverNumber: (driverNumber: number | null) => void;
    setComparisonLapNumber: (lapNumber: number | null) => void;
    fetchComparisonLaps: (sessionKey: number, driverNumber: number) => Promise<{ laps: LapSummary[]; defaultLapNumber: number | null }>;
    loadComparisonData: (sessionKey?: number, driverNumber?: number, lapNumber?: number) => Promise<void>;
    isPlaying: boolean;
    playbackSpeed: number;
    togglePlay: () => void;
    setPlaybackSpeed: (speed: number) => void;
    clearError: () => void;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, '');
const DEFAULT_YEAR = 2024;
const DEFAULT_SESSION_KEY = 9574;
const DEFAULT_DRIVER_NUMBER = 16;
const INITIAL_POINT_LIMIT = 1200;

class HttpError extends Error {
    status: number;

    constructor(status: number, statusText: string, detail?: string) {
        super(detail ? `HTTP ${status}: ${detail}` : `HTTP ${status}: ${statusText}`);
        this.name = 'HttpError';
        this.status = status;
    }
}

function getErrorDetail(payload: unknown) {
    if (!payload || typeof payload !== 'object' || !('detail' in payload)) {
        return undefined;
    }

    const detail = (payload as { detail: unknown }).detail;
    if (typeof detail === 'string') {
        return detail;
    }

    try {
        return JSON.stringify(detail);
    } catch {
        return undefined;
    }
}

async function fetchJsonWithRetry<T>(
    url: string,
    maxRetries: number = 2,
    initialDelay: number = 500
): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                let detail: string | undefined;
                try {
                    detail = getErrorDetail(await response.clone().json());
                } catch {
                    detail = undefined;
                }
                throw new HttpError(response.status, response.statusText, detail);
            }
            return await response.json() as T;
        } catch (error) {
            lastError = error as Error;
            const isRetryableHttpError = error instanceof HttpError && error.status >= 500;
            const isNetworkError = !(error instanceof HttpError);
            const shouldRetry = isRetryableHttpError || isNetworkError;

            if (!shouldRetry) {
                break;
            }

            if (attempt < maxRetries - 1) {
                const delay = initialDelay * Math.pow(2, attempt);
                await new Promise((resolve) => setTimeout(resolve, delay));
            }
        }
    }

    throw lastError ?? new Error('Failed to fetch after retries');
}

function pickComparisonLap(laps: LapSummary[], primaryLapNumber: number | null, defaultLapNumber: number | null) {
    const completedLaps = laps.filter((lap) => lap.lap_duration);
    const alternateCompletedLap = [...completedLaps]
        .reverse()
        .find((lap) => lap.lap_number !== primaryLapNumber);

    return alternateCompletedLap?.lap_number ?? defaultLapNumber ?? laps.at(-1)?.lap_number ?? null;
}

export const useRaceStore = create<RaceStore>((set, get) => ({
    selectedYear: DEFAULT_YEAR,
    sessionKey: DEFAULT_SESSION_KEY,
    driverNumber: DEFAULT_DRIVER_NUMBER,
    selectedLapNumber: null,
    telemetry: [],
    brakingZones: [],
    brakingError: null,
    sessions: [],
    drivers: [],
    driversSessionKey: null,
    laps: [],
    lapsSessionKey: null,
    lapsDriverNumber: null,
    defaultLapNumber: null,
    comparisonMode: false,
    comparisonDriverNumber: null,
    comparisonLapNumber: null,
    comparisonLaps: [],
    comparisonLapsDriverNumber: null,
    comparisonData: null,
    isLoading: true,
    isBrakingLoading: false,
    isSelectionLoading: false,
    isLapsLoading: false,
    isComparisonLoading: false,
    isComparisonLapsLoading: false,
    loadingMessage: 'Preparing telemetry session...',
    error: null,
    selectionError: null,
    comparisonError: null,
    isPlaying: true,
    playbackSpeed: 1,
    togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
    setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
    clearError: () => set({ error: null }),
    setSelectedYear: (selectedYear) => set({ selectedYear }),
    setSelection: (sessionKey, driverNumber) =>
        set((state) => {
            const selectionChanged = state.sessionKey !== sessionKey || state.driverNumber !== driverNumber;

            return {
                sessionKey,
                driverNumber,
                selectedLapNumber: selectionChanged ? null : state.selectedLapNumber,
                telemetry: selectionChanged ? [] : state.telemetry,
                brakingZones: selectionChanged ? [] : state.brakingZones,
                brakingError: selectionChanged ? null : state.brakingError,
                laps: selectionChanged ? [] : state.laps,
                lapsSessionKey: selectionChanged ? null : state.lapsSessionKey,
                lapsDriverNumber: selectionChanged ? null : state.lapsDriverNumber,
                defaultLapNumber: selectionChanged ? null : state.defaultLapNumber,
                comparisonDriverNumber: selectionChanged ? null : state.comparisonDriverNumber,
                comparisonLapNumber: selectionChanged ? null : state.comparisonLapNumber,
                comparisonLaps: selectionChanged ? [] : state.comparisonLaps,
                comparisonLapsDriverNumber: selectionChanged ? null : state.comparisonLapsDriverNumber,
                comparisonData: selectionChanged ? null : state.comparisonData,
                comparisonError: selectionChanged ? null : state.comparisonError,
                selectionError: null,
            };
        }),

    setComparisonMode: (comparisonMode) =>
        set((state) => ({
            comparisonMode,
            comparisonDriverNumber: comparisonMode ? (state.comparisonDriverNumber ?? state.driverNumber) : state.comparisonDriverNumber,
            comparisonLapNumber: state.comparisonLapNumber,
            comparisonData: comparisonMode ? state.comparisonData : null,
            isComparisonLoading: comparisonMode ? state.isComparisonLoading : false,
            comparisonError: null,
        })),

    setComparisonDriverNumber: (comparisonDriverNumber) =>
        set({
            comparisonDriverNumber,
            comparisonLapNumber: null,
            comparisonLaps: [],
            comparisonLapsDriverNumber: null,
            comparisonData: null,
            comparisonError: null,
        }),

    setComparisonLapNumber: (comparisonLapNumber) =>
        set({
            comparisonLapNumber,
            comparisonData: null,
            comparisonError: null,
        }),

    fetchTelemetry: async (sessionKey, driverNumber, lapNumber) => {
        const payload = await fetchJsonWithRetry<{ data?: TelemetryPoint[] }>(
            `${API_BASE_URL}/api/telemetry/${sessionKey}/${driverNumber}?lap_number=${lapNumber}&point_limit=${INITIAL_POINT_LIMIT}`
        );

        if (!payload.data || payload.data.length === 0) {
            throw new Error('No telemetry data available for this session, driver, and lap');
        }

        return payload.data;
    },

    fetchBrakingZones: async (sessionKey, driverNumber, lapNumber) => {
        set({ isBrakingLoading: true, brakingError: null });
        try {
            const payload = await fetchJsonWithRetry<{ data?: TelemetryPoint[] }>(
                `${API_BASE_URL}/api/analysis/braking/${sessionKey}/${driverNumber}?lap_number=${lapNumber}&point_limit=${INITIAL_POINT_LIMIT}`
            );
            set({ brakingZones: payload.data ?? [], brakingError: null, isBrakingLoading: false });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                brakingZones: [],
                brakingError: `Braking analysis unavailable: ${errorMessage}`,
                isBrakingLoading: false,
            });
        }
    },

    fetchLaps: async (sessionKey, driverNumber) => {
        set({
            isLapsLoading: true,
            selectionError: null,
            lapsSessionKey: sessionKey,
            lapsDriverNumber: driverNumber,
        });

        try {
            const payload = await fetchJsonWithRetry<{
                data?: LapSummary[];
                default_lap_number?: number | null;
            }>(`${API_BASE_URL}/api/laps/${sessionKey}/${driverNumber}`);
            const laps = payload.data ?? [];
            const defaultLapNumber = payload.default_lap_number ?? null;

            set({
                laps,
                lapsSessionKey: sessionKey,
                lapsDriverNumber: driverNumber,
                defaultLapNumber,
                isLapsLoading: false,
            });

            return { laps, defaultLapNumber };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                laps: [],
                lapsSessionKey: sessionKey,
                lapsDriverNumber: driverNumber,
                defaultLapNumber: null,
                isLapsLoading: false,
                selectionError: `Failed to load laps: ${errorMessage}`,
            });
            return { laps: [], defaultLapNumber: null };
        }
    },

    fetchComparisonLaps: async (sessionKey, driverNumber) => {
        set({
            isComparisonLapsLoading: true,
            comparisonError: null,
            comparisonLapsDriverNumber: driverNumber,
        });

        try {
            const payload = await fetchJsonWithRetry<{
                data?: LapSummary[];
                default_lap_number?: number | null;
            }>(`${API_BASE_URL}/api/laps/${sessionKey}/${driverNumber}`);
            const laps = payload.data ?? [];
            const defaultLapNumber = payload.default_lap_number ?? null;
            const state = get();
            const currentComparisonLap = state.comparisonLapNumber;
            const shouldPickAlternateLap =
                !currentComparisonLap ||
                (driverNumber === state.driverNumber && currentComparisonLap === state.selectedLapNumber);
            const nextComparisonLap = shouldPickAlternateLap
                ? pickComparisonLap(laps, driverNumber === state.driverNumber ? state.selectedLapNumber : null, defaultLapNumber)
                : currentComparisonLap;

            set({
                comparisonLaps: laps,
                comparisonLapsDriverNumber: driverNumber,
                comparisonLapNumber: nextComparisonLap,
                isComparisonLapsLoading: false,
            });

            return { laps, defaultLapNumber };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                comparisonLaps: [],
                comparisonLapsDriverNumber: driverNumber,
                comparisonLapNumber: null,
                isComparisonLapsLoading: false,
                comparisonError: `Failed to load comparison laps: ${errorMessage}`,
            });
            return { laps: [], defaultLapNumber: null };
        }
    },

    loadComparisonData: async (sessionKey, driverNumber, lapNumber) => {
        const resolvedSessionKey = sessionKey ?? get().sessionKey;
        const resolvedDriverNumber = driverNumber ?? get().comparisonDriverNumber ?? get().driverNumber;

        set({
            isComparisonLoading: true,
            comparisonDriverNumber: resolvedDriverNumber,
            comparisonData: null,
            comparisonError: null,
        });

        try {
            let resolvedLapNumber = lapNumber ?? get().comparisonLapNumber ?? null;

            if (!resolvedLapNumber) {
                const currentState = get();
                const hasMatchingComparisonLaps =
                    currentState.comparisonLapsDriverNumber === resolvedDriverNumber &&
                    currentState.comparisonLaps.length > 0;
                const lapResult = hasMatchingComparisonLaps
                    ? {
                        laps: currentState.comparisonLaps,
                        defaultLapNumber: pickComparisonLap(
                            currentState.comparisonLaps,
                            resolvedDriverNumber === currentState.driverNumber ? currentState.selectedLapNumber : null,
                            currentState.comparisonLaps.at(-1)?.lap_number ?? null
                        ),
                    }
                    : await get().fetchComparisonLaps(resolvedSessionKey, resolvedDriverNumber);
                resolvedLapNumber = lapResult.defaultLapNumber;
            }

            if (!resolvedLapNumber) {
                throw new Error('No comparison lap is available for this driver');
            }

            const state = get();
            const matchesPrimary =
                resolvedSessionKey === state.sessionKey &&
                resolvedDriverNumber === state.driverNumber &&
                resolvedLapNumber === state.selectedLapNumber &&
                state.telemetry.length > 0;

            const telemetry = matchesPrimary
                ? state.telemetry
                : await get().fetchTelemetry(resolvedSessionKey, resolvedDriverNumber, resolvedLapNumber);

            let brakingZonesForComparison: TelemetryPoint[] = [];
            if (matchesPrimary) {
                brakingZonesForComparison = state.brakingZones;
            } else {
                const payload = await fetchJsonWithRetry<{ data?: TelemetryPoint[] }>(
                    `${API_BASE_URL}/api/analysis/braking/${resolvedSessionKey}/${resolvedDriverNumber}?lap_number=${resolvedLapNumber}&point_limit=${INITIAL_POINT_LIMIT}`
                );
                brakingZonesForComparison = payload.data ?? [];
            }

            const availableLaps =
                state.comparisonLapsDriverNumber === resolvedDriverNumber ? state.comparisonLaps : [];
            const lapDuration = availableLaps.find((lap) => lap.lap_number === resolvedLapNumber)?.lap_duration ?? null;

            set({
                comparisonLapNumber: resolvedLapNumber,
                comparisonData: {
                    sessionKey: resolvedSessionKey,
                    driverNumber: resolvedDriverNumber,
                    lapNumber: resolvedLapNumber,
                    telemetry,
                    brakingZones: brakingZonesForComparison,
                    lapDuration,
                },
                isComparisonLoading: false,
                comparisonError: null,
            });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                comparisonData: null,
                isComparisonLoading: false,
                comparisonError: `Failed to load comparison data: ${errorMessage}`,
            });
        }
    },

    loadRaceData: async (sessionKey, driverNumber, lapNumber) => {
        const resolvedSessionKey = sessionKey ?? get().sessionKey;
        const resolvedDriverNumber = driverNumber ?? get().driverNumber;
        const hasExplicitLap = lapNumber !== undefined;

        set({
            sessionKey: resolvedSessionKey,
            driverNumber: resolvedDriverNumber,
            telemetry: [],
            brakingZones: [],
            brakingError: null,
            selectedLapNumber: hasExplicitLap ? lapNumber : null,
            isLoading: true,
            isBrakingLoading: false,
            loadingMessage: hasExplicitLap ? `Loading lap ${lapNumber} telemetry...` : 'Resolving latest completed lap...',
            error: null,
        });

        try {
            let resolvedLapNumber = lapNumber ?? null;

            if (!resolvedLapNumber) {
                const currentState = get();
                const hasMatchingLaps =
                    currentState.lapsSessionKey === resolvedSessionKey &&
                    currentState.lapsDriverNumber === resolvedDriverNumber &&
                    currentState.defaultLapNumber;

                resolvedLapNumber = hasMatchingLaps
                    ? currentState.defaultLapNumber
                    : (await get().fetchLaps(resolvedSessionKey, resolvedDriverNumber)).defaultLapNumber;
            }

            if (!resolvedLapNumber) {
                throw new Error('No completed laps are available for this session and driver');
            }

            set({ selectedLapNumber: resolvedLapNumber, loadingMessage: 'Loading telemetry data...' });

            const telemetry = await get().fetchTelemetry(resolvedSessionKey, resolvedDriverNumber, resolvedLapNumber);
            set({
                telemetry,
                isLoading: false,
                loadingMessage: '',
                error: null,
            });

            void get().fetchBrakingZones(resolvedSessionKey, resolvedDriverNumber, resolvedLapNumber);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                isLoading: false,
                isBrakingLoading: false,
                loadingMessage: '',
                error: `Failed to load telemetry data: ${errorMessage}`,
            });
        }
    },

    fetchSessions: async (year = DEFAULT_YEAR) => {
        set({ isSelectionLoading: true, selectedYear: year, selectionError: null });
        try {
            const payload = await fetchJsonWithRetry<{ data?: SessionSummary[] }>(`${API_BASE_URL}/api/sessions?year=${year}`);
            const sessions = payload.data ?? [];
            set({
                sessions,
                drivers: sessions.length === 0 ? [] : get().drivers,
                driversSessionKey: sessions.length === 0 ? null : get().driversSessionKey,
                isSelectionLoading: false,
            });
            return sessions;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                sessions: [],
                drivers: [],
                driversSessionKey: null,
                isSelectionLoading: false,
                selectionError: `Failed to load sessions: ${errorMessage}`,
            });
            return [];
        }
    },

    fetchDrivers: async (sessionKey) => {
        set({ isSelectionLoading: true, selectionError: null, drivers: [], driversSessionKey: sessionKey });
        try {
            const payload = await fetchJsonWithRetry<{ data?: DriverSummary[] }>(`${API_BASE_URL}/api/drivers/${sessionKey}`);
            const drivers = payload.data ?? [];
            set({ drivers, driversSessionKey: sessionKey, isSelectionLoading: false });
            return drivers;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            set({
                drivers: [],
                driversSessionKey: sessionKey,
                isSelectionLoading: false,
                selectionError: `Failed to load drivers: ${errorMessage}`,
            });
            return [];
        }
    },
}));
