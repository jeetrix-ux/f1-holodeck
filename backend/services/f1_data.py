import logging
import math
from copy import deepcopy
from functools import lru_cache
from typing import Any, Dict, List, Optional
from urllib.parse import quote

import pandas as pd
import requests

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

OPENF1_API_URL = "https://api.openf1.org/v1"
DEFAULT_POINT_LIMIT = 1000
OPENF1_DEFAULT_TIMEOUT = 10
OPENF1_SELECTOR_TIMEOUT = 20


class OpenF1Error(RuntimeError):
    """Base exception for upstream OpenF1 failures."""


class OpenF1Timeout(OpenF1Error):
    """OpenF1 did not respond within the configured timeout."""


class OpenF1Unavailable(OpenF1Error):
    """OpenF1 is unavailable, rate-limited, or returned a server error."""


class OpenF1MalformedData(OpenF1Error):
    """OpenF1 returned data that cannot be safely processed."""


def _build_openf1_query(params: Dict[str, Any]) -> str:
    query_parts = []
    for key, value in params.items():
        if value is None:
            continue

        encoded_value = quote(str(value), safe="")
        if key.endswith((">=", "<=", ">", "<")):
            query_parts.append(f"{key}{encoded_value}")
        else:
            query_parts.append(f"{key}={encoded_value}")
    return "&".join(query_parts)


@lru_cache(maxsize=256)
def _get_json_cached(endpoint: str, query: str, timeout: int) -> List[Dict[str, Any]]:
    url = f"{OPENF1_API_URL}/{endpoint}"
    if query:
        url = f"{url}?{query}"

    try:
        response = requests.get(url, timeout=timeout)
        response.raise_for_status()
        payload = response.json()
    except requests.Timeout as exc:
        raise OpenF1Timeout(f"OpenF1 timed out while fetching {endpoint}") from exc
    except requests.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else None
        if status_code == 429:
            raise OpenF1Unavailable(f"OpenF1 rate limited the {endpoint} request") from exc
        if status_code and status_code >= 500:
            raise OpenF1Unavailable(f"OpenF1 returned HTTP {status_code} for {endpoint}") from exc
        if status_code == 404:
            return []
        raise
    except requests.RequestException as exc:
        raise OpenF1Unavailable(f"OpenF1 is unavailable while fetching {endpoint}") from exc
    except ValueError as exc:
        raise OpenF1MalformedData(f"OpenF1 returned malformed JSON for {endpoint}") from exc

    if not isinstance(payload, list):
        raise OpenF1MalformedData(f"OpenF1 returned an unexpected payload for {endpoint}")

    return payload


def _get_json(endpoint: str, params: Dict[str, Any], timeout: int = OPENF1_DEFAULT_TIMEOUT) -> List[Dict[str, Any]]:
    """Encode values safely while preserving OpenF1's operator-style query keys."""
    query = _build_openf1_query(params)
    return [dict(item) for item in _get_json_cached(endpoint, query, timeout)]


def get_session_info(session_key: int = 9165) -> Optional[Dict[str, Any]]:
    """Fetch basic info about a session."""
    try:
        data = _get_json("sessions", {"session_key": session_key})
        return data[0] if data else None
    except OpenF1Error:
        raise
    except requests.RequestException as exc:
        logger.error("Error fetching session info for session_key=%s: %s", session_key, exc)
    except Exception as exc:
        logger.error("Unexpected error in get_session_info: %s", exc)
    return None


def get_sessions(year: Optional[int] = None, session_type: str = "Race") -> List[Dict[str, Any]]:
    """Fetch sessions and sort newest-first for selector UIs."""
    params: Dict[str, Any] = {"session_type": session_type}
    if year is not None:
        params["year"] = year

    try:
        sessions = _get_json("sessions", params, timeout=OPENF1_SELECTOR_TIMEOUT)
        return sorted(sessions, key=lambda item: item.get("date_start", ""), reverse=True)
    except OpenF1Error:
        raise
    except requests.RequestException as exc:
        logger.error("Error fetching sessions for year=%s: %s", year, exc)
    except Exception as exc:
        logger.error("Unexpected error in get_sessions: %s", exc)
    return []


def get_drivers(session_key: int) -> List[Dict[str, Any]]:
    """Fetch driver metadata for a session."""
    try:
        drivers = _get_json("drivers", {"session_key": session_key}, timeout=OPENF1_SELECTOR_TIMEOUT)
        return sorted(drivers, key=lambda item: item.get("driver_number", 0))
    except OpenF1Error:
        raise
    except requests.RequestException as exc:
        logger.error("Error fetching drivers for session_key=%s: %s", session_key, exc)
    except Exception as exc:
        logger.error("Unexpected error in get_drivers: %s", exc)
    return []


@lru_cache(maxsize=256)
def _get_laps_cached(session_key: int, driver_number: int) -> List[Dict[str, Any]]:
    return _get_json(
        "laps",
        {"session_key": session_key, "driver_number": driver_number},
    )


def get_laps(session_key: int, driver_number: int) -> List[Dict[str, Any]]:
    """Fetch all laps for a driver in a session."""
    try:
        return deepcopy(_get_laps_cached(session_key, driver_number))
    except OpenF1Error:
        raise
    except requests.RequestException as exc:
        logger.error("Error fetching laps for session_key=%s, driver_number=%s: %s", session_key, driver_number, exc)
    except Exception as exc:
        logger.error("Unexpected error in get_laps: %s", exc)
    return []


def get_default_lap_number(session_key: int, driver_number: int) -> Optional[int]:
    """Return the latest completed lap when possible, otherwise the latest known lap."""
    laps = get_laps(session_key, driver_number)
    if not laps:
        return None

    completed_laps = [lap for lap in laps if lap.get("lap_duration")]
    if completed_laps:
        return completed_laps[-1]["lap_number"]

    return laps[-1].get("lap_number")


def _slice_to_point_limit(dataframe: pd.DataFrame, point_limit: int) -> pd.DataFrame:
    if point_limit <= 0 or len(dataframe) <= point_limit:
        return dataframe

    step = max(1, math.ceil(len(dataframe) / point_limit))
    return dataframe.iloc[::step].head(point_limit)


@lru_cache(maxsize=128)
def _get_telemetry_cached(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int],
    point_limit: int,
) -> List[Dict[str, Any]]:
    """
    Fetch telemetry and location data for a driver/session and merge them into a render-friendly payload.
    """
    start_time = None
    end_time = None

    if lap_number is not None:
        laps = get_laps(session_key, driver_number)
        target_lap = next((lap for lap in laps if lap["lap_number"] == lap_number), None)
        if not target_lap:
            logger.warning(
                "Lap %s was not found for session_key=%s, driver_number=%s",
                lap_number,
                session_key,
                driver_number,
            )
            return []

        start_time = pd.to_datetime(target_lap["date_start"])
        if target_lap.get("lap_duration"):
            end_time = start_time + pd.Timedelta(seconds=target_lap["lap_duration"])
        else:
            next_lap = next((lap for lap in laps if lap["lap_number"] == lap_number + 1), None)
            if next_lap and next_lap.get("date_start"):
                end_time = pd.to_datetime(next_lap["date_start"])

    car_params: Dict[str, Any] = {
        "session_key": session_key,
        "driver_number": driver_number,
    }
    if start_time is not None:
        car_params["date>="] = start_time.isoformat()
        if end_time is not None:
            car_params["date<="] = end_time.isoformat()

    car_data = _get_json("car_data", car_params, timeout=OPENF1_SELECTOR_TIMEOUT)

    loc_params: Dict[str, Any] = {
        "session_key": session_key,
        "driver_number": driver_number,
    }
    if start_time is not None:
        loc_params["date>="] = start_time.isoformat()
        if end_time is not None:
            loc_params["date<="] = end_time.isoformat()

    loc_data = _get_json("location", loc_params, timeout=OPENF1_SELECTOR_TIMEOUT)

    if not car_data or not loc_data:
        return []

    df_car = pd.DataFrame(car_data)
    df_loc = pd.DataFrame(loc_data)

    required_car_columns = {"date", "speed", "rpm", "throttle", "brake", "n_gear"}
    required_loc_columns = {"date", "x", "y", "z"}
    if not required_car_columns.issubset(df_car.columns) or not required_loc_columns.issubset(df_loc.columns):
        raise OpenF1MalformedData("OpenF1 payload is missing required telemetry columns")

    df_car["date"] = pd.to_datetime(df_car["date"], format="ISO8601", errors="coerce")
    df_loc["date"] = pd.to_datetime(df_loc["date"], format="ISO8601", errors="coerce")
    df_car = df_car.dropna(subset=["date"]).sort_values("date")
    df_loc = df_loc.dropna(subset=["date"]).sort_values("date")

    if start_time is not None and end_time is not None:
        df_car = df_car[(df_car["date"] >= start_time) & (df_car["date"] <= end_time)]
        df_loc = df_loc[(df_loc["date"] >= start_time) & (df_loc["date"] <= end_time)]

    merged_df = pd.merge_asof(
        df_car,
        df_loc[["date", "x", "y", "z"]],
        on="date",
        direction="nearest",
    )

    merged_df = merged_df.ffill().bfill().reset_index(drop=True)

    if lap_number is None:
        moving_indices = merged_df[merged_df["speed"] > 10].index
        if not moving_indices.empty:
            start_idx = max(0, moving_indices[0] - 100)
            merged_df = merged_df.iloc[start_idx:].reset_index(drop=True)

    merged_df = _slice_to_point_limit(merged_df, point_limit)
    merged_df["date"] = merged_df["date"].apply(lambda value: value.isoformat())
    merged_df["driver_number"] = driver_number
    merged_df["session_key"] = session_key

    return merged_df.to_dict("records")


def get_telemetry(
    session_key: int,
    driver_number: int,
    lap_number: Optional[int] = None,
    point_limit: int = DEFAULT_POINT_LIMIT,
) -> List[Dict[str, Any]]:
    """Public telemetry API with cached reads and copy-on-return safety."""
    return deepcopy(_get_telemetry_cached(session_key, driver_number, lap_number, point_limit))
