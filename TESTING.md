# Running Tests

## Backend Tests

### Install Test Dependencies

```bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Run All Tests

```bash
# Run all tests with verbose output
pytest tests/ -v

# Run with coverage report
pytest tests/ -v --cov=services --cov=main --cov-report=html

# Run specific test file
pytest tests/test_f1_data.py -v
pytest tests/test_analysis.py -v
pytest tests/test_api.py -v
```

### View Coverage Report

After running tests with coverage:
```bash
# Open the HTML coverage report
# On Windows:
start htmlcov/index.html

# On macOS:
open htmlcov/index.html

# On Linux:
xdg-open htmlcov/index.html
```

## Verify ML Model

Run the ML verification script:
```bash
cd backend
python verify_ml.py
```

Expected output:
```
Created 15 mock telemetry points.
Running K-Means Analysis on Mock Data...
Success! Model identified X points as 'Hard Braking Zones'.
Average Brake Pressure in identified zones: ~100 (Should be near 100)
VERDICT: Model is functional and correctly identifies heavy braking.
```

## Exploratory Data Analysis (EDA)

Run the EDA script to see summary statistics of the telemetry data:
```bash
cd backend
python eda.py
```

Expected output:
- Session info (Location, Country, etc.)
- Telemetry summary (Speed, RPM, Throttle, Brake)
- Gear usage breakdown
- Performance highlights (Max speed, Braking zones count)
- Track bounds (Meters)


## Frontend Tests

See [`frontend/TESTING.md`](frontend/TESTING.md) for the manual browser testing guide.

Quick verification:
1. Start backend: `cd backend && uvicorn main:app --reload`
2. Start frontend: `cd frontend && npm run dev`
3. Open `http://localhost:3000`
4. Verify the scene, selectors, charts, braking panel, comparison mode, and Track Focus mode

## Continuous Integration (Future)

To set up CI/CD with GitHub Actions, create `.github/workflows/test.yml`:

```yaml
name: Tests

on: [push, pull_request]

jobs:
  backend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: |
          cd backend
          pip install -r requirements.txt
      - name: Run tests
        run: |
          cd backend
          pytest tests/ -v --cov=services --cov=main

  frontend-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install dependencies
        run: |
          cd frontend
          npm install
      - name: Build
        run: |
          cd frontend
          npm run build
```
