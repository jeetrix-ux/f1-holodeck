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

from main import app

client = TestClient(app)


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


class TestTelemetryEndpoint:
    """Tests for telemetry endpoint"""
    
    @patch('services.f1_data.get_telemetry')
    def test_get_telemetry_success(self, mock_get_telemetry):
        """Test successful telemetry retrieval"""
        mock_get_telemetry.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "speed": 300,
                "rpm": 11000,
                "brake": 0,
                "x": 1000,
                "y": 2000
            }
        ]
        
        response = client.get("/api/telemetry/9165/1?lap_number=5")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
        assert len(data["data"]) == 1
    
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


class TestBrakingZonesEndpoint:
    """Tests for braking zones analysis endpoint"""
    
    @patch('services.analysis.analyze_braking_zones')
    @patch('services.f1_data.get_telemetry')
    def test_get_braking_zones_success(self, mock_get_telemetry, mock_analyze):
        """Test successful braking zones analysis"""
        mock_get_telemetry.return_value = [
            {"speed": 300, "rpm": 11000, "brake": 100, "x": 1000, "y": 2000}
        ]
        mock_analyze.return_value = [
            {"speed": 300, "rpm": 11000, "brake": 100, "x": 1000, "y": 2000}
        ]
        
        response = client.get("/api/analysis/braking/9165/1")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
    
    @patch('services.f1_data.get_telemetry')
    def test_get_braking_zones_no_telemetry(self, mock_get_telemetry):
        """Test braking zones with no telemetry data"""
        mock_get_telemetry.return_value = []
        
        response = client.get("/api/analysis/braking/9165/1")
        assert response.status_code == 404


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
