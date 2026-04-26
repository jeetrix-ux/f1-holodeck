# F1 Telemetry Holodeck Demo Guide

Use this guide to run a smooth final demo or submission walkthrough.

## Before the Demo

Start the backend:

```powershell
cd backend
venv\Scripts\activate
python -m uvicorn main:app --reload
```

Start the frontend:

```powershell
cd frontend
$env:NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000"
npm run dev
```

Open:

```text
http://127.0.0.1:3000
```

Quick health checks:

```powershell
Invoke-WebRequest -Uri http://127.0.0.1:8000/health -UseBasicParsing
Invoke-WebRequest -Uri http://127.0.0.1:3000 -UseBasicParsing
```

## Recommended Demo Data

Primary reliable example:

- Season: `2024`
- Session: `Spa-Francorchamps Race | Jul 28`
- Driver: `#16 Charles Leclerc`
- Lap: `44`
- Expected telemetry: about `387` points with `point_limit=1200`
- Expected braking markers: about `30` marker points

Comparison examples:

- Same driver, different lap: Charles Leclerc lap `44` vs lap `43`
- Same session, different driver: Charles Leclerc lap `44` vs another driver with a completed lap
- Alternate session: 2024 Yas Island Race, Max Verstappen, lap `58` if available from OpenF1

Because OpenF1 is live external data, counts may vary slightly if upstream data changes.

## Demo Flow

1. Open the app and point out the immediate scene shell.
2. Explain that the app is loading live OpenF1 telemetry through the FastAPI backend.
3. Show the session control panel: season, session, driver, and lap.
4. Let the default Spa Leclerc lap load and identify the lap summary card.
5. Press Play and show the car moving along the reconstructed telemetry line.
6. Change playback speed and scrub lap progress.
7. Highlight the live HUD: speed, RPM, gear, mode, and lap progress.
8. Open telemetry charts and explain that the chart cursor is synced to playback.
9. Open braking analysis and select a braking zone to show marker highlighting.
10. Toggle comparison mode and compare lap `44` against lap `43`.
11. Show comparison deltas for top speed, average speed, braking, lap time, and braking zones.
12. Toggle Track Focus mode to show a clean track-only presentation.
13. Turn Track Focus off and close by showing retry/error resilience if needed.

## Presenter Notes

Suggested wording:

```text
This is a live F1 telemetry dashboard. The frontend renders a 3D lap reconstruction, while the backend normalizes OpenF1 car and location data, caches expensive calls, and runs braking-zone analysis. The controls let us move from a presentation view into deeper analysis: charts, braking events, and lap or driver comparison.
```

For comparison mode:

```text
Comparison mode keeps the 3D car focused on the primary lap, then aligns the comparison telemetry by normalized lap progress. That keeps the feature readable without rendering a second car or overcomplicating the scene.
```

For reliability:

```text
The app is demo-safe against common live-data failures. Slow OpenF1 calls time out, upstream errors map to clear API statuses, and the frontend retries only transient failures instead of looping forever.
```

## Backup Plan

If OpenF1 is slow or unavailable:

1. Keep the backend and frontend running.
2. Use the Retry button once for transient `5xx` or timeout errors.
3. Switch to another 2024 race/session if the selected event returns no data.
4. Use the saved QA screenshots in `docs/demo-assets/` as visual evidence if live data cannot be reached.
5. Explain that offline sample-data fallback is listed as a future improvement, not part of this final feature set.

## Deployment Checklist

- Backend host has installed dependencies from `backend/requirements.txt`.
- Backend start command is `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- Backend `ALLOWED_ORIGINS` includes the deployed frontend URL.
- Frontend `NEXT_PUBLIC_API_BASE_URL` points to the deployed backend URL.
- Both frontend and backend use HTTPS in production.

## What Not To Demo Yet

- Do not promise offline mode; it is not implemented.
- Do not present braking detection as a race-team-grade model.
- Do not claim exact time/distance alignment for comparison; it currently uses normalized lap progress.
- Do not render two cars; comparison is chart and metric based.

## Final Verification Commands

```powershell
backend\venv\Scripts\python.exe -m pytest backend\tests -q
cd frontend
npm run lint
npm run build
```
