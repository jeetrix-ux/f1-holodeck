from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import logging
from services import f1_data, analysis

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="F1 Telemetry Holodeck API",
    description="API for fetching and analyzing F1 telemetry data",
    version="1.0.0"
)

# Allow CORS for Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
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
    data: List[Dict[str, Any]]

class BrakingZonesResponse(BaseModel):
    count: int
    data: List[Dict[str, Any]]

class HealthResponse(BaseModel):
    status: str
    message: str = "F1 Telemetry Holodeck Backend is running!"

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
    data = f1_data.get_session_info(session_key)
    
    if not data:
        logger.warning(f"Session not found for session_key={session_key}")
        raise HTTPException(status_code=404, detail="Session not found")
    
    return data

@app.get("/api/telemetry/{session_key}/{driver_number}", response_model=TelemetryResponse)
def get_driver_telemetry(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int] = Query(None, description="Specific lap number to fetch (optional)")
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
        data = f1_data.get_telemetry(session_key, driver_number, lap_number)
        
        if not data:
            logger.warning(f"No telemetry data found for session_key={session_key}, driver_number={driver_number}")
            raise HTTPException(
                status_code=404,
                detail=f"No telemetry data found for driver {driver_number} in session {session_key}"
            )
        
        return TelemetryResponse(count=len(data), data=data)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching telemetry: {e}")
        raise HTTPException(status_code=500, detail="Internal server error while fetching telemetry")

@app.get("/api/analysis/braking/{session_key}/{driver_number}", response_model=BrakingZonesResponse)
def get_braking_zones(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int] = Query(None, description="Specific lap number to analyze (optional)")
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
    
    logger.info(f"Analyzing braking zones for session_key={session_key}, driver_number={driver_number}, lap_number={lap_number}")
    
    try:
        # 1. Fetch raw data for the SAME lap
        raw_data = f1_data.get_telemetry(session_key, driver_number, lap_number)
        
        if not raw_data:
            logger.warning(f"No telemetry data available for braking analysis")
            raise HTTPException(
                status_code=404,
                detail=f"No telemetry data found for driver {driver_number} in session {session_key}"
            )
        
        # 2. Run ML Analysis
        braking_zones = analysis.analyze_braking_zones(raw_data)
        
        return BrakingZonesResponse(count=len(braking_zones), data=braking_zones)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error analyzing braking zones: {e}")
        raise HTTPException(status_code=500, detail="Internal server error during braking zone analysis")

