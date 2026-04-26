from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, Dict, List, Optional
import logging
import os
from copy import deepcopy
from functools import lru_cache
from services import f1_data, analysis

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def get_allowed_origins() -> List[str]:
    """Read comma-separated CORS origins while keeping local defaults for development."""
    configured_origins = os.getenv("ALLOWED_ORIGINS", "")
    origins = [
        origin.strip()
        for origin in configured_origins.split(",")
        if origin.strip()
    ]
    return origins or [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

app = FastAPI(
    title="F1 Telemetry Holodeck API",
    description="API for fetching and analyzing F1 telemetry data",
    version="1.0.0"
)

# Allow CORS for Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Response Models
class TelemetryPoint(BaseModel):
    date: str
    driver_number: int
    session_key: int
    speed: float
    rpm: float
    throttle: float
    brake: float
    n_gear: int
    x: Optional[float] = None
    y: Optional[float] = None
    z: Optional[float] = None

class TelemetryResponse(BaseModel):
    count: int
    data: List[TelemetryPoint]

class BrakingZonesResponse(BaseModel):
    count: int
    data: List[TelemetryPoint]

class LapsResponse(BaseModel):
    count: int
    default_lap_number: Optional[int]
    data: List[Dict[str, Any]]

class SessionsResponse(BaseModel):
    count: int
    data: List[Dict[str, Any]]

class DriversResponse(BaseModel):
    count: int
    data: List[Dict[str, Any]]

class HealthResponse(BaseModel):
    status: str
    message: str = "F1 Telemetry Holodeck Backend is running!"


def raise_openf1_http_error(error: f1_data.OpenF1Error) -> None:
    """Map upstream OpenF1 failures to clear, retry-aware API responses."""
    if isinstance(error, f1_data.OpenF1Timeout):
        raise HTTPException(status_code=504, detail=str(error)) from error
    if isinstance(error, f1_data.OpenF1MalformedData):
        raise HTTPException(status_code=502, detail=str(error)) from error
    raise HTTPException(status_code=503, detail=str(error)) from error


@lru_cache(maxsize=128)
def _get_cached_braking_zones(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int],
    point_limit: int,
) -> Optional[List[Dict[str, Any]]]:
    raw_data = f1_data.get_telemetry(session_key, driver_number, lap_number, point_limit=point_limit)
    if not raw_data:
        return None
    return analysis.analyze_braking_zones(raw_data)

@app.get("/", response_model=HealthResponse)
def read_root():
    logger.info("Root endpoint accessed")
    return HealthResponse(status="ok")

@app.get("/health", response_model=HealthResponse)
def health_check():
    logger.info("Health check endpoint accessed")
    return HealthResponse(status="healthy")

@app.get("/api/session/{session_key}")
def get_session(session_key: int):
    """
    Get session information for a specific F1 session.
    
    Args:
        session_key: Unique identifier for the F1 session (e.g., 9165 for Australian GP 2023)
    """
    if session_key <= 0:
        logger.warning(f"Invalid session_key received: {session_key}")
        raise HTTPException(status_code=400, detail="session_key must be a positive integer")
    
    logger.info(f"Fetching session info for session_key={session_key}")
    try:
        data = f1_data.get_session_info(session_key)
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    
    if not data:
        logger.warning(f"Session not found for session_key={session_key}")
        raise HTTPException(status_code=404, detail="Session not found")
    
    return data

@app.get("/api/laps/{session_key}/{driver_number}", response_model=LapsResponse)
def get_driver_laps(session_key: int, driver_number: int):
    """Return available laps and a sensible default completed lap for playback."""
    if session_key <= 0:
        raise HTTPException(status_code=400, detail="session_key must be a positive integer")
    if driver_number <= 0 or driver_number > 99:
        raise HTTPException(status_code=400, detail="driver_number must be between 1 and 99")

    try:
        laps = f1_data.get_laps(session_key, driver_number)
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    if not laps:
        raise HTTPException(
            status_code=404,
            detail=f"No laps found for driver {driver_number} in session {session_key}"
        )

    completed_laps = [lap for lap in laps if lap.get("lap_duration")]
    if not completed_laps:
        raise HTTPException(
            status_code=404,
            detail=f"No completed laps found for driver {driver_number} in session {session_key}"
        )
    default_lap = completed_laps[-1]["lap_number"]

    return LapsResponse(count=len(laps), default_lap_number=default_lap, data=laps)

@app.get("/api/sessions", response_model=SessionsResponse)
def list_sessions(
    year: int = Query(2024, description="Season year to load"),
    session_type: str = Query("Race", description="Session type filter"),
):
    try:
        sessions = f1_data.get_sessions(year=year, session_type=session_type)
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    if not sessions:
        raise HTTPException(status_code=404, detail="No sessions found")
    return SessionsResponse(count=len(sessions), data=sessions)

@app.get("/api/drivers/{session_key}", response_model=DriversResponse)
def list_drivers(session_key: int):
    if session_key <= 0:
        raise HTTPException(status_code=400, detail="session_key must be a positive integer")

    try:
        drivers = f1_data.get_drivers(session_key)
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    if not drivers:
        raise HTTPException(status_code=404, detail=f"No drivers found for session {session_key}")
    return DriversResponse(count=len(drivers), data=drivers)

@app.get("/api/telemetry/{session_key}/{driver_number}", response_model=TelemetryResponse)
def get_driver_telemetry(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int] = Query(None, description="Specific lap number to fetch (optional)"),
    point_limit: int = Query(f1_data.DEFAULT_POINT_LIMIT, ge=100, le=5000, description="Maximum points to return"),
):
    """
    Get telemetry data for a specific driver in a session.
    
    Args:
        session_key: Unique identifier for the F1 session
        driver_number: Driver number (e.g., 1 for Verstappen)
        lap_number: Optional specific lap number to filter
    """
    # Validate inputs
    if session_key <= 0:
        raise HTTPException(status_code=400, detail="session_key must be a positive integer")
    if driver_number <= 0 or driver_number > 99:
        raise HTTPException(status_code=400, detail="driver_number must be between 1 and 99")
    if lap_number is not None and lap_number <= 0:
        raise HTTPException(status_code=400, detail="lap_number must be a positive integer")
    
    logger.info(f"Fetching telemetry for session_key={session_key}, driver_number={driver_number}, lap_number={lap_number}")
    
    try:
        data = f1_data.get_telemetry(session_key, driver_number, lap_number, point_limit=point_limit)
        
        if not data:
            logger.warning(f"No telemetry data found for session_key={session_key}, driver_number={driver_number}")
            raise HTTPException(
                status_code=404,
                detail=f"No telemetry data found for driver {driver_number} in session {session_key}"
            )
        
        return TelemetryResponse(count=len(data), data=data)
    
    except HTTPException:
        raise
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    except Exception as e:
        logger.error(f"Error fetching telemetry: {e}")
        raise HTTPException(status_code=500, detail="Internal server error while fetching telemetry")

@app.get("/api/analysis/braking/{session_key}/{driver_number}", response_model=BrakingZonesResponse)
def get_braking_zones(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int] = Query(None, description="Specific lap number to analyze (optional)"),
    point_limit: int = Query(f1_data.DEFAULT_POINT_LIMIT, ge=100, le=5000, description="Maximum telemetry points to analyze"),
):
    """
    Get ML-analyzed braking zones for a specific driver.
    
    Args:
        session_key: Unique identifier for the F1 session
        driver_number: Driver number
        lap_number: Optional specific lap number to analyze
    """
    # Validate inputs
    if session_key <= 0:
        raise HTTPException(status_code=400, detail="session_key must be a positive integer")
    if driver_number <= 0 or driver_number > 99:
        raise HTTPException(status_code=400, detail="driver_number must be between 1 and 99")
    if lap_number is not None and lap_number <= 0:
        raise HTTPException(status_code=400, detail="lap_number must be a positive integer")
    
    logger.info(f"Analyzing braking zones for session_key={session_key}, driver_number={driver_number}, lap_number={lap_number}")
    
    try:
        cached_braking_zones = _get_cached_braking_zones(session_key, driver_number, lap_number, point_limit)

        if cached_braking_zones is None:
            logger.warning(f"No telemetry data available for braking analysis")
            raise HTTPException(
                status_code=404,
                detail=f"No telemetry data found for driver {driver_number} in session {session_key}"
            )

        braking_zones = deepcopy(cached_braking_zones)
        return BrakingZonesResponse(count=len(braking_zones), data=braking_zones)
    
    except HTTPException:
        raise
    except f1_data.OpenF1Error as error:
        raise_openf1_http_error(error)
    except Exception as e:
        logger.error(f"Error analyzing braking zones: {e}")
        raise HTTPException(status_code=500, detail="Internal server error during braking zone analysis")

