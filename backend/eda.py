import pandas as pd
from services.f1_data import get_telemetry, get_session_info
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def run_eda(session_key: int = 9488, driver_number: int = 1, lap_number: int = 5):
    """
    Perform Exploratory Data Analysis on F1 telemetry.
    """
    logger.info(f"Starting EDA for Session {session_key}, Driver {driver_number}, Lap {lap_number}")
    
    # 1. Fetch data
    session = get_session_info(session_key)
    if session:
        print(f"\n--- SESSION INFO ---")
        print(f"Location: {session.get('location')}")
        print(f"Country: {session.get('country_name')}")
        print(f"Session Name: {session.get('session_name')}")
        print(f"Date: {session.get('date_start')}")
    
    telemetry = get_telemetry(session_key, driver_number, lap_number)
    
    if not telemetry:
        logger.error("No telemetry data found for EDA.")
        return

    df = pd.DataFrame(telemetry)
    
    # 2. Basic Statistics
    print(f"\n--- TELEMETRY SUMMARY (Points: {len(df)}) ---")
    stats = df[['speed', 'rpm', 'throttle', 'brake']].describe()
    print(stats)
    
    # 3. Gear Usage
    print(f"\n--- GEAR USAGE ---")
    gear_counts = df['n_gear'].value_counts().sort_index()
    for gear, count in gear_counts.items():
        print(f"Gear {gear}: {count} samples")
        
    # 4. Top Speed and Max Braking
    print(f"\n--- PERFORMANCE HIGHLIGHTS ---")
    print(f"Max Speed: {df['speed'].max()} km/h")
    print(f"Max RPM: {df['rpm'].max()}")
    print(f"Hard Braking Samples (Brake > 80): {len(df[df['brake'] > 80])}")
    
    # 5. Coordinate Range (Track Bounds)
    print(f"\n--- TRACK BOUNDS (Meters) ---")
    print(f"X range: {df['x'].min():.2f} to {df['x'].max():.2f}")
    print(f"Y range: {df['y'].min():.2f} to {df['y'].max():.2f}")

if __name__ == "__main__":
    # Australian GP 2024 - Max Verstappen
    run_eda(9488, 1, 5)
