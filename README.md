# F1 Telemetry Holodeck

F1 Telemetry Holodeck is a full-stack Formula 1 telemetry analysis app. It uses live OpenF1 data to load a session, driver, and lap, then renders the lap as an interactive 3D playback with synced charts, braking analysis, and comparison tools.

The app is designed for demo use: the 3D scene appears quickly, data loads progressively, upstream OpenF1 failures are handled clearly, and the UI includes retry paths for transient errors.

## Features

- 3D lap playback from real OpenF1 car and location telemetry.
- Season, session, driver, and lap selection with latest-completed-lap defaults.
- Track Focus mode for a clean scene-only presentation.
- Live telemetry HUD with speed, RPM, gear, playback mode, and lap progress.
- Playback controls for play, pause, scrubbing, and speed changes.
- Synced telemetry charts for speed, throttle, brake, RPM, and gear.
- Braking analysis panel with zone summaries and highlighted 3D markers.
- Comparison mode for same-driver different-lap and same-session different-driver analysis.
- Backend point limiting and caching for responsive demos.
- Retry-aware frontend error handling for transient backend or OpenF1 failures.

## Architecture

```text
User
  -> Next.js UI
  -> Zustand race-data store
  -> FastAPI backend
  -> OpenF1 API
  -> FastAPI normalization, caching, and analysis
  -> Zustand store
  -> Scene, HUD, charts, braking panel, comparison panel
```

### Backend

- `backend/main.py`: FastAPI routes, response models, CORS, and API error mapping.
- `backend/services/f1_data.py`: OpenF1 requests, query encoding, timeouts, caching, telemetry merge/downsampling.
- `backend/services/analysis.py`: Braking zone detection and analysis helpers.
- `backend/tests/`: Unit and API tests for data fetching, analysis, caching, and error handling.

### Frontend

- `frontend/app/page.tsx`: Page shell, hero copy, and layout.
- `frontend/components/Scene.tsx`: 3D canvas composition, progressive scene loading, HUD/panel placement.
- `frontend/components/SelectionPanel.tsx`: Season/session/driver/lap selection.
- `frontend/components/TelemetryCharts.tsx`: Playback-synced telemetry charts.
- `frontend/components/BrakingAnalysisPanel.tsx`: Braking zone summary and zone selection.
- `frontend/components/ComparisonPanel.tsx`: Comparison controls, charts, and delta metrics.
- `frontend/stores/race-data.ts`: Zustand state, API calls, retry policy, and comparison state.
- `frontend/lib/`: Shared frontend analysis and formatting helpers.

## Project Structure

```text
predictgpx/
|-- backend/
|   |-- main.py
|   |-- requirements.txt
|   |-- services/
|   |   |-- __init__.py
|   |   |-- analysis.py
|   |   `-- f1_data.py
|   |-- tests/
|   |   |-- test_analysis.py
|   |   |-- test_api.py
|   |   `-- test_f1_data.py
|   `-- verify_ml.py
|-- docs/
|   `-- demo-assets/
|-- frontend/
|   |-- app/
|   |-- components/
|   |-- lib/
|   |-- public/
|   |   `-- car.glb
|   |-- stores/
|   `-- package.json
|-- DEMO.md
|-- README.md
`-- TESTING.md
```

## Prerequisites

- Python 3.11+
- Node.js 20+ recommended for Next.js 16
- npm
- Internet access to `https://api.openf1.org`

No API key is required for OpenF1.

## Environment Variables

### Frontend

`NEXT_PUBLIC_API_BASE_URL`

The public URL for the FastAPI backend. Local default is `http://localhost:8000`.

Example:

```powershell
$env:NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000"
```

### Backend

No required environment variables for local development. The backend calls OpenF1 directly.

For production, set `ALLOWED_ORIGINS` to a comma-separated list of frontend URLs that may call the API.

Example:

```bash
ALLOWED_ORIGINS=https://your-f1-dashboard.vercel.app
```

## Local Setup

### Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Backend URL: `http://127.0.0.1:8000`

### Frontend

```powershell
cd frontend
npm install
$env:NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000"
npm run dev
```

Frontend URL: `http://127.0.0.1:3000`

## API Endpoints

### `GET /health`

Returns backend health.

```json
{
  "status": "healthy",
  "message": "F1 Telemetry Holodeck Backend is running!"
}
```

### `GET /api/session/{session_key}`

Returns metadata for one OpenF1 session.

### `GET /api/sessions?year=2024&session_type=Race`

Returns session options for the season/session picker.

### `GET /api/drivers/{session_key}`

Returns drivers available in a session.

### `GET /api/laps/{session_key}/{driver_number}`

Returns laps for the selected driver and a backend-selected default completed lap.

```json
{
  "count": 44,
  "default_lap_number": 44,
  "data": []
}
```

### `GET /api/telemetry/{session_key}/{driver_number}?lap_number=44&point_limit=1200`

Returns merged car-data and location telemetry for a selected lap.

Query params:

- `lap_number`: optional positive integer lap filter.
- `point_limit`: maximum points returned, from `100` to `5000`.

### `GET /api/analysis/braking/{session_key}/{driver_number}?lap_number=44&point_limit=1200`

Returns braking zone marker points for the same selected lap.

## Caching and Resilience

- OpenF1 requests use bounded timeouts so slow upstream calls do not hang the app indefinitely.
- Sessions, drivers, laps, telemetry, and braking analysis use small in-process LRU caches.
- Failed OpenF1 calls are not cached, so a later retry can recover after a transient outage.
- Backend error mapping is intentional:
- `400`: invalid request parameters.
- `404`: valid request, but no matching sessions, drivers, completed laps, telemetry, or data.
- `502`: malformed or incomplete upstream OpenF1 payload.
- `503`: upstream unavailable, rate-limited, or returning server errors.
- `504`: upstream timeout.
- The frontend retries only network errors and `5xx` responses. It does not retry `4xx` responses.
- Retry buttons are scoped to the affected view, such as primary lap load, braking analysis, or comparison data.

## Testing

Run backend tests:

```powershell
backend\venv\Scripts\python.exe -m pytest backend\tests -q
```

Run frontend checks:

```powershell
cd frontend
npm run lint
npm run build
```

If `next build` fails with `spawn EPERM` in a restricted sandbox, rerun it in a normal shell. The build uses worker processes during the TypeScript/static generation phase.

## Deployment Guidance

### Frontend on Vercel

1. Deploy `frontend/` as the Next.js project root.
2. Set `NEXT_PUBLIC_API_BASE_URL` to the deployed backend URL, for example `https://your-api.onrender.com`.
3. Use the default build command:

```bash
npm run build
```

4. Use the default install command:

```bash
npm install
```

### Backend on Render, Railway, or Fly.io

1. Deploy `backend/` as the Python service root.
2. Install dependencies from `requirements.txt`.
3. Start the API with:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

4. Set `ALLOWED_ORIGINS` to include the production frontend URL.
5. Confirm the deployed backend can reach `https://api.openf1.org`.

This repo includes `render.yaml` for Render blueprints. Set `ALLOWED_ORIGINS` in Render after the Vercel frontend URL exists.

### Production CORS Checklist

- Frontend `NEXT_PUBLIC_API_BASE_URL` points to the backend public URL.
- Backend CORS includes the frontend public URL.
- Browser requests are not mixed-content blocked. Use HTTPS for both services in production.

## Demo

See [DEMO.md](DEMO.md) for the recommended presentation flow, sample sessions, and fallback plan.

## Known Limitations

- Caches are in-process only and reset when the backend restarts.
- OpenF1 availability controls whether live data can be loaded.
- There is no bundled offline sample-data mode yet.
- Comparison charts align by normalized lap progress, not exact GPS distance or sector microtiming.
- The 3D scene renders one primary car; comparison mode currently compares charts and metrics only.
- Braking analysis is heuristic and intended as an explainable demo signal, not a certified race-engineering model.

## Future Improvements

- Add an optional offline sample-data mode for demos without internet access.
- Add deployment-time configurable CORS origins through environment variables.
- Add persistent caching with Redis or a hosted cache for production.
- Add distance-based comparison alignment and sector overlays.
- Add CI for backend tests plus frontend lint/build.
- Add richer telemetry exports for charts and analysis panels.
