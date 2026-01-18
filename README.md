# F1 Telemetry Holodeck

A high-performance web application visualizing F1 race data in 3D with machine learning-powered analysis.

## Features

- **3D Track Visualization**: Real-time rendering of F1 tracks using React Three Fiber
- **Live Telemetry Playback**: Replay driver telemetry data with adjustable playback speed
- **ML-Powered Analysis**: K-Means clustering to identify hard braking zones
- **Interactive Dashboard**: Real-time speed, RPM, and gear display
- **Beautiful UI**: Dark mode with glassmorphism effects and smooth animations

## Prerequisites

- **Python**: 3.11 or higher
- **Node.js**: 18.0 or higher
- **npm**: 9.0 or higher

## Project Structure

```
predictgpx/
├── backend/          # FastAPI Python backend
│   ├── services/     # Data fetching and ML analysis
│   ├── main.py       # API endpoints
│   └── requirements.txt
└── frontend/         # Next.js React frontend
    ├── app/          # Next.js app router pages
    ├── components/   # React Three Fiber 3D components
    └── stores/       # Zustand state management
```

## Setup Instructions

### Backend Setup

1. **Navigate to backend directory**:
   ```bash
   cd backend
   ```

2. **Create and activate virtual environment**:
   ```bash
   # On Windows
   python -m venv venv
   venv\Scripts\activate

   # On macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Start the backend server**:
   ```bash
   uvicorn main:app --reload
   ```

   The backend will be available at `http://localhost:8000`

5. **Verify backend is running**:
   ```bash
   curl http://localhost:8000/health
   # Expected: {"status":"healthy","message":"F1 Telemetry Holodeck Backend is running!"}
   ```

### Frontend Setup

1. **Navigate to frontend directory** (in a new terminal):
   ```bash
   cd frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

   The frontend will be available at `http://localhost:3000`

4. **Open in browser**:
   Navigate to `http://localhost:3000` to see the application

## API Endpoints

### Health Check
```
GET /health
Response: {"status": "healthy"}
```

### Session Information
```
GET /api/session/{session_key}
Example: /api/session/9165
Returns: Session metadata for Australian GP 2023
```

### Telemetry Data
```
GET /api/telemetry/{session_key}/{driver_number}?lap_number={lap}
Example: /api/telemetry/9165/1?lap_number=5
Returns: Telemetry data for driver #1, lap 5
```

### Braking Zones Analysis
```
GET /api/analysis/braking/{session_key}/{driver_number}
Example: /api/analysis/braking/9165/1
Returns: ML-analyzed hard braking zones
```

### Interactive API Documentation
Visit `http://localhost:8000/docs` for Swagger UI documentation

## Usage

1. **Start both servers** (backend and frontend)
2. **Open the application** in your browser
3. **Use playback controls**:
   - Play/Pause button to control playback
   - Slider to seek through the lap
   - Speed buttons (1x, 5x, 10x, 20x) for faster playback
4. **Explore the 3D view**:
   - Click and drag to rotate camera
   - Scroll to zoom in/out
   - Red spheres indicate hard braking zones

## Troubleshooting

### Backend Issues

**Problem**: `ModuleNotFoundError: No module named 'fastapi'`
- **Solution**: Ensure virtual environment is activated and dependencies are installed
  ```bash
  pip install -r requirements.txt
  ```

**Problem**: `Address already in use` error
- **Solution**: Port 8000 is occupied. Kill the process or use a different port:
  ```bash
  uvicorn main:app --reload --port 8001
  ```

**Problem**: Deprecated pandas warning
- **Solution**: This has been fixed in the latest version. Update your code from git.

### Frontend Issues

**Problem**: `Cannot connect to backend server`
- **Solution**: Ensure backend is running on `http://localhost:8000`
- Check CORS settings in `backend/main.py`

**Problem**: `Module not found` errors
- **Solution**: Delete `node_modules` and reinstall:
  ```bash
  rm -rf node_modules package-lock.json
  npm install
  ```

**Problem**: 3D scene not rendering
- **Solution**: Check browser console for WebGL errors. Ensure your browser supports WebGL 2.0

**Problem**: Car model not loading
- **Solution**: Ensure `car.glb` and `track.glb` files exist in `frontend/public/`

## Development

### Running Tests

Backend tests (coming soon):
```bash
cd backend
pytest tests/ -v
```

### Code Quality

Check Python code:
```bash
cd backend
pylint services/*.py main.py
mypy services/*.py main.py
```

Build frontend (type checking):
```bash
cd frontend
npm run build
```

## Technology Stack

### Backend
- **FastAPI**: Modern Python web framework
- **Pandas**: Data manipulation and analysis
- **Scikit-learn**: Machine learning (K-Means clustering)
- **Uvicorn**: ASGI server
- **Pydantic**: Data validation

### Frontend
- **Next.js 16**: React framework with App Router
- **React Three Fiber**: 3D rendering with Three.js
- **Zustand**: State management
- **Tailwind CSS**: Styling
- **TypeScript**: Type safety

## Data Source

Telemetry data is fetched from the [OpenF1 API](https://openf1.org/), which provides real-time and historical F1 data.

## License

This project is for educational purposes.

## Contributing

Contributions are welcome! Please ensure:
- Code follows existing style
- Type hints are included (Python)
- TypeScript types are properly defined
- Tests are added for new features
