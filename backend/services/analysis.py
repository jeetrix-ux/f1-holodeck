import numpy as np
import pandas as pd
import logging
from sklearn.cluster import KMeans
from sklearn.preprocessing import PolynomialFeatures
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LinearRegression
from typing import List, Dict, Any

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def analyze_braking_zones(telemetry_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Use Unsupervised Learning (K-Means) to identify 'Braking Zones'.
    We assume clusters with High Brake Pressure and Deceleration are 'Braking Zones'.
    """
    if not telemetry_data:
        logger.warning("analyze_braking_zones called with empty telemetry_data")
        return []

    try:
        df = pd.DataFrame(telemetry_data)
        
        # Validate required columns
        required_cols = ['brake', 'speed', 'rpm']
        if not all(col in df.columns for col in required_cols):
            logger.error(f"Missing required columns. Expected: {required_cols}, Got: {df.columns.tolist()}")
            return []
        
        # Simple feature engineering
        # Filter for where brake > 0 to save computation
        braking_df = df[df['brake'] > 0].copy()
        
        if braking_df.empty:
            logger.info("No braking data found in telemetry")
            return []

        # Features: Brake Pressure, Speed, RPM
        X = braking_df[['brake', 'speed', 'rpm']].apply(pd.to_numeric, errors='coerce').dropna()
        if X.empty:
            logger.info("Braking rows were present but not numerically usable")
            return []

        braking_df = braking_df.loc[X.index].copy()
        scaled_features = StandardScaler().fit_transform(X)
        
        # Use a smaller cluster count when the sample is tiny to avoid KMeans failures.
        cluster_count = min(3, len(braking_df))
        kmeans = KMeans(n_clusters=cluster_count, random_state=42, n_init=10)
        braking_df['cluster'] = kmeans.fit_predict(scaled_features)
        
        # Find which cluster has the highest average brake pressure
        cluster_means = braking_df.groupby('cluster')['brake'].mean()
        hard_braking_cluster = cluster_means.idxmax()
        
        # Return indices/points of hard braking
        hard_braking_points = braking_df[braking_df['cluster'] == hard_braking_cluster].to_dict('records')
        
        logger.info(f"Identified {len(hard_braking_points)} hard braking zones")
        return hard_braking_points
    
    except Exception as e:
        logger.error(f"Error in analyze_braking_zones: {e}")
        return []

def calculate_ideal_line(telemetry_data: List[Dict[str, Any]], degree: int = 3) -> List[Dict[str, Any]]:
    """
    Future enhancement only: this helper is not currently used by the API because
    a simple polynomial fit is not reliable enough for full closed-circuit racing lines.

    Calculate the 'ideal' racing line using polynomial regression on the telemetry points.
    
    Args:
        telemetry_data: List of telemetry points with x, y coordinates
        degree: Degree of polynomial for curve fitting (default: 3)
    
    Returns:
        List of smoothed points representing the ideal racing line
    """
    if not telemetry_data:
        logger.warning("calculate_ideal_line called with empty telemetry_data")
        return []
    
    try:
        df = pd.DataFrame(telemetry_data)
        
        # Validate required columns
        if 'x' not in df.columns or 'y' not in df.columns:
            logger.error("Missing x or y coordinates in telemetry data")
            return []
        
        # Filter valid coordinates
        valid_df = df.dropna(subset=['x', 'y'])
        
        if len(valid_df) < 10:
            logger.warning("Not enough valid points for ideal line calculation")
            return telemetry_data  # Return original data
        
        # Sort by x coordinate for proper curve fitting
        valid_df = valid_df.sort_values('x')
        
        X = valid_df[['x']].values
        y = valid_df['y'].values
        
        # Polynomial regression
        poly_features = PolynomialFeatures(degree=degree)
        X_poly = poly_features.fit_transform(X)
        
        model = LinearRegression()
        model.fit(X_poly, y)
        
        # Predict smoothed y values
        y_pred = model.predict(X_poly)
        
        # Create smoothed telemetry data
        ideal_line = []
        for i, (idx, row) in enumerate(valid_df.iterrows()):
            point = row.to_dict()
            point['y'] = y_pred[i]  # Replace with smoothed y
            ideal_line.append(point)
        
        logger.info(f"Calculated ideal line with {len(ideal_line)} points")
        return ideal_line
    
    except Exception as e:
        logger.error(f"Error in calculate_ideal_line: {e}")
        return telemetry_data  # Return original data on error

