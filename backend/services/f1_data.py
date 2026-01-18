import requests
import pandas as pd
import logging
from typing import Optional, List, Dict, Any

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

OPENF1_API_URL = "https://api.openf1.org/v1"

def get_session_info(session_key: int = 9165) -> Optional[Dict[str, Any]]:
    """
    Fetch basic info about a session. Default is a known race (e.g. 2023 something).
    9165 = Australian Grand Prix 2023 - Race
    """
    url = f"{OPENF1_API_URL}/sessions?session_key={session_key}"
    try:
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            data = response.json()
            return data[0] if data else None
    except requests.RequestException as e:
        logger.error(f"Error fetching session info for session_key={session_key}: {e}")
    except Exception as e:
        logger.error(f"Unexpected error in get_session_info: {e}")
    return None

def get_laps(session_key: int, driver_number: int) -> List[Dict[str, Any]]:
    """
    Fetch all laps for a driver in a session.
    """
    url = f"{OPENF1_API_URL}/laps?session_key={session_key}&driver_number={driver_number}"
    try:
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            return response.json()
    except requests.RequestException as e:
        logger.error(f"Error fetching laps for session_key={session_key}, driver_number={driver_number}: {e}")
    except Exception as e:
        logger.error(f"Unexpected error in get_laps: {e}")
    return []

def get_telemetry(session_key: int, driver_number: int, lap_number: Optional[int] = None) -> List[Dict[str, Any]]:
    """
    Fetch telemetry data (speed, throttle, brake, n_gear, rpm) AND location data (x, y, z)
    for a specific driver/session. 
    If lap_number is provided, filters data to that specific lap.
    """
    # 0. Get Lap Time Range if requested
    start_time = None
    end_time = None
    
    if lap_number:
        laps = get_laps(session_key, driver_number)
        target_lap = next((lap for lap in laps if lap['lap_number'] == lap_number), None)
        if target_lap:
            # Parse start time
            start_time = pd.to_datetime(target_lap['date_start'])
            if target_lap.get('lap_duration'):
                 end_time = start_time + pd.Timedelta(seconds=target_lap['lap_duration'])
    
    # 1. Fetch car data
    car_url = f"{OPENF1_API_URL}/car_data?session_key={session_key}&driver_number={driver_number}"
    if start_time:
        car_url += f"&date>={start_time.isoformat()}"
        if end_time:
             car_url += f"&date<={end_time.isoformat()}"
        
    try:
        car_response = requests.get(car_url, timeout=20)
        car_data = car_response.json() if car_response.status_code == 200 else []
    except Exception:
        car_data = []

    # 2. Fetch location data
    loc_url = f"{OPENF1_API_URL}/location?session_key={session_key}&driver_number={driver_number}"
    if start_time:
        loc_url += f"&date>={start_time.isoformat()}"
        if end_time:
             loc_url += f"&date<={end_time.isoformat()}"
        
    try:
        loc_response = requests.get(loc_url, timeout=20)
        loc_data = loc_response.json() if loc_response.status_code == 200 else []
    except Exception:
        loc_data = []

    if not car_data or not loc_data:
        return []

    # 3. Merge using pandas
    df_car = pd.DataFrame(car_data)
    df_loc = pd.DataFrame(loc_data)

    df_car['date'] = pd.to_datetime(df_car['date'], format='ISO8601')
    df_loc['date'] = pd.to_datetime(df_loc['date'], format='ISO8601')

    df_car = df_car.sort_values('date')
    df_loc = df_loc.sort_values('date')
    
    # Explicit Filter (Double check in case API returned excess)
    if start_time and end_time:
         df_car = df_car[(df_car['date'] >= start_time) & (df_car['date'] <= end_time)]
         df_loc = df_loc[(df_loc['date'] >= start_time) & (df_loc['date'] <= end_time)]

    merged_df = pd.merge_asof(
        df_car, 
        df_loc[['date', 'x', 'y', 'z']], 
        on='date', 
        direction='nearest'
    )

    # Use modern pandas syntax instead of deprecated fillna(method=)
    merged_df = merged_df.ffill().bfill()
    
    # Safety reset before iloc
    merged_df = merged_df.reset_index(drop=True)
    
    # Logic: If NOT selecting a specific lap, we trim the start safely.
    if not lap_number:
        moving_indices = merged_df[merged_df['speed'] > 10].index
        if not moving_indices.empty:
            start_idx = max(0, moving_indices[0] - 100)
            merged_df = merged_df.iloc[start_idx:]
            merged_df = merged_df.reset_index(drop=True)

    # OPTIMIZATION: Downsample (High Quality)
    merged_df = merged_df.iloc[::3]
    
    return merged_df.to_dict('records')
