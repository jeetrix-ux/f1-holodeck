# F1 Telemetry Holodeck Frontend

Next.js 16 frontend for the F1 Telemetry Holodeck. It renders OpenF1 telemetry in a 3D scene, with session/driver/lap selection, playback controls, telemetry charts, braking analysis, comparison mode, and Track Focus mode.

## Requirements

- Node.js 20+ recommended
- npm
- Running backend API

## Environment

`NEXT_PUBLIC_API_BASE_URL` controls which backend the browser calls.

Local example:

```powershell
$env:NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000"
```

If unset, the app falls back to `http://localhost:8000`.

## Development

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

## Production Build

```powershell
npm run lint
npm run build
```

In restricted shells, `next build` may fail with `spawn EPERM` while spawning worker processes. Run the same command in a normal shell if that happens.

## Key Files

- `app/page.tsx`: Page shell and product layout.
- `components/Scene.tsx`: Canvas, 3D scene, loading/error overlays, HUD and panel composition.
- `components/SelectionPanel.tsx`: Season, session, driver, and lap selectors.
- `components/TelemetryCharts.tsx`: Playback-synced telemetry traces.
- `components/BrakingAnalysisPanel.tsx`: Braking zone details and selection.
- `components/ComparisonPanel.tsx`: Comparison controls, charts, and metrics.
- `stores/race-data.ts`: Zustand state, API calls, retry behavior, and comparison state.
- `lib/`: Shared frontend helpers.
