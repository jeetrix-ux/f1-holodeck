"""
Integration tests for API endpoints
Run with: pytest test_api.py -v
"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, Mock
import sys
import os

# Add parent directory to path to import main
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app, _get_cached_braking_zones
from services import f1_data

client = TestClient(app)


@pytest.fixture(autouse=True)
def clear_api_caches():
    _get_cached_braking_zones.cache_clear()
    yield
    _get_cached_braking_zones.cache_clear()


class TestHealthEndpoints:
    """Tests for health check endpoints"""
    
    def test_root_endpoint(self):
        """Test root endpoint"""
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
    
    def test_health_endpoint(self):
        """Test health check endpoint"""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"


class TestSessionEndpoint:
    """Tests for session endpoint"""
    
    @patch('services.f1_data.get_session_info')
    def test_get_session_success(self, mock_get_session):
        """Test successful session retrieval"""
        mock_get_session.return_value = {
            "session_key": 9165,
            "session_name": "Race",
            "location": "Melbourne"
        }
        
        response = client.get("/api/session/9165")
        assert response.status_code == 200
        data = response.json()
        assert data["session_key"] == 9165
    
    @patch('services.f1_data.get_session_info')
    def test_get_session_not_found(self, mock_get_session):
        """Test session not found"""
        mock_get_session.return_value = None
        
        response = client.get("/api/session/9999")
        assert response.status_code == 404
    
    def test_get_session_invalid_key(self):
        """Test with invalid session key"""
        response = client.get("/api/session/-1")
        assert response.status_code == 400


class TestLapsEndpoint:
    """Tests for laps endpoint."""

    @patch('services.f1_data.get_laps')
    def test_get_laps_success(self, mock_get_laps):
        mock_get_laps.return_value = [
            {"lap_number": 1, "lap_duration": 88.1},
            {"lap_number": 2, "lap_duration": 84.0},
            {"lap_number": 3, "lap_duration": None},
        ]

        response = client.get("/api/laps/9165/1")

        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 3
        assert data["default_lap_number"] == 2

    def test_get_laps_invalid_driver(self):
        response = client.get("/api/laps/9165/0")
        assert response.status_code == 400

    @patch('services.f1_data.get_laps')
    def test_get_laps_no_completed_laps(self, mock_get_laps):
        mock_get_laps.return_value = [
            {"lap_number": 1, "lap_duration": None},
            {"lap_number": 2, "lap_duration": None},
        ]

        response = client.get("/api/laps/9165/1")

        assert response.status_code == 404
        assert "No completed laps" in response.json()["detail"]


class TestSessionsAndDriversEndpoints:
    @patch('services.f1_data.get_sessions')
    def test_list_sessions_success(self, mock_get_sessions):
        mock_get_sessions.return_value = [{"session_key": 9574, "session_name": "Race"}]

        response = client.get("/api/sessions?year=2024")

        assert response.status_code == 200
        assert response.json()["count"] == 1

    @patch('services.f1_data.get_drivers')
    def test_list_drivers_success(self, mock_get_drivers):
        mock_get_drivers.return_value = [{"driver_number": 16, "full_name": "Charles Leclerc"}]

        response = client.get("/api/drivers/9574")

        assert response.status_code == 200
        assert response.json()["count"] == 1

    @patch('services.f1_data.get_sessions')
    def test_openf1_timeout_maps_to_504(self, mock_get_sessions):
        mock_get_sessions.side_effect = f1_data.OpenF1Timeout("OpenF1 timed out while fetching sessions")

        response = client.get("/api/sessions?year=2024")

        assert response.status_code == 504
        assert "timed out" in response.json()["detail"]

    @patch('services.f1_data.get_drivers')
    def test_openf1_unavailable_maps_to_503(self, mock_get_drivers):
        mock_get_drivers.side_effect = f1_data.OpenF1Unavailable("OpenF1 rate limited the drivers request")

        response = client.get("/api/drivers/9574")

        assert response.status_code == 503
        assert "rate limited" in response.json()["detail"]


class TestTelemetryEndpoint:
    """Tests for telemetry endpoint"""
    
    @patch('services.f1_data.get_telemetry')
    def test_get_telemetry_success(self, mock_get_telemetry):
        """Test successful telemetry retrieval"""
        mock_get_telemetry.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "driver_number": 1,
                "session_key": 9165,
                "speed": 300,
                "rpm": 11000,
                "throttle": 100,
                "brake": 0,
                "n_gear": 8,
                "x": 1000,
                "y": 2000,
                "z": 0
            }
        ]
        
        response = client.get("/api/telemetry/9165/1?lap_number=5&point_limit=250")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
        assert len(data["data"]) == 1
        mock_get_telemetry.assert_called_once_with(9165, 1, 5, point_limit=250)
    
    @patch('services.f1_data.get_telemetry')
    def test_get_telemetry_no_data(self, mock_get_telemetry):
        """Test telemetry with no data"""
        mock_get_telemetry.return_value = []
        
        response = client.get("/api/telemetry/9165/1")
        assert response.status_code == 404
    
    def test_get_telemetry_invalid_driver(self):
        """Test with invalid driver number"""
        response = client.get("/api/telemetry/9165/999")
        assert response.status_code == 400

    @patch('services.f1_data.get_telemetry')
    def test_openf1_malformed_data_maps_to_502(self, mock_get_telemetry):
        mock_get_telemetry.side_effect = f1_data.OpenF1MalformedData("OpenF1 returned malformed JSON")

        response = client.get("/api/telemetry/9165/1")

        assert response.status_code == 502
        assert "malformed" in response.json()["detail"]


class TestBrakingZonesEndpoint:
    """Tests for braking zones analysis endpoint"""
    
    @patch('services.analysis.analyze_braking_zones')
    @patch('services.f1_data.get_telemetry')
    def test_get_braking_zones_success(self, mock_get_telemetry, mock_analyze):
        """Test successful braking zones analysis"""
        mock_get_telemetry.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "driver_number": 1,
                "session_key": 9165,
                "speed": 300,
                "rpm": 11000,
                "throttle": 0,
                "brake": 100,
                "n_gear": 6,
                "x": 1000,
                "y": 2000,
                "z": 0,
            }
        ]
        mock_analyze.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "driver_number": 1,
                "session_key": 9165,
                "speed": 300,
                "rpm": 11000,
                "throttle": 0,
                "brake": 100,
                "n_gear": 6,
                "x": 1000,
                "y": 2000,
                "z": 0,
            }
        ]
        
        response = client.get("/api/analysis/braking/9165/1?lap_number=5&point_limit=250")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
        mock_get_telemetry.assert_called_once_with(9165, 1, 5, point_limit=250)
    
    @patch('services.f1_data.get_telemetry')
    def test_get_braking_zones_no_telemetry(self, mock_get_telemetry):
        """Test braking zones with no telemetry data"""
        mock_get_telemetry.return_value = []
        
        response = client.get("/api/analysis/braking/9165/1")
        assert response.status_code == 404

    @patch('services.analysis.analyze_braking_zones')
    @patch('services.f1_data.get_telemetry')
    def test_get_braking_zones_empty_analysis_is_success(self, mock_get_telemetry, mock_analyze):
        """A lap can have telemetry even if no braking zones are detected."""
        mock_get_telemetry.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "driver_number": 1,
                "session_key": 9165,
                "speed": 180,
                "rpm": 9000,
                "throttle": 80,
                "brake": 0,
                "n_gear": 5,
                "x": 1000,
                "y": 2000,
                "z": 0,
            }
        ]
        mock_analyze.return_value = []

        response = client.get("/api/analysis/braking/9165/1")

        assert response.status_code == 200
        assert response.json() == {"count": 0, "data": []}

    def test_get_braking_zones_invalid_lap(self):
        """Test braking analysis validation with invalid lap number."""
        response = client.get("/api/analysis/braking/9165/1?lap_number=0")
        assert response.status_code == 400


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
