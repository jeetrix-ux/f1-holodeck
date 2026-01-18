"""
Unit tests for f1_data.py functions
"""
import pytest
from unittest.mock import Mock, patch
from services import f1_data


class TestGetSessionInfo:
    """Tests for get_session_info function"""
    
    @patch('services.f1_data.requests.get')
    def test_get_session_info_success(self, mock_get):
        """Test successful session info retrieval"""
        # Mock successful response
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = [
            {
                "session_key": 9165,
                "session_name": "Race",
                "location": "Melbourne"
            }
        ]
        mock_get.return_value = mock_response
        
        result = f1_data.get_session_info(9165)
        
        assert result is not None
        assert result["session_key"] == 9165
        assert result["session_name"] == "Race"
    
    @patch('services.f1_data.requests.get')
    def test_get_session_info_not_found(self, mock_get):
        """Test session info when no data returned"""
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = []
        mock_get.return_value = mock_response
        
        result = f1_data.get_session_info(9999)
        
        assert result is None
    
    @patch('services.f1_data.requests.get')
    def test_get_session_info_network_error(self, mock_get):
        """Test session info with network error"""
        mock_get.side_effect = Exception("Network error")
        
        result = f1_data.get_session_info(9165)
        
        assert result is None


class TestGetLaps:
    """Tests for get_laps function"""
    
    @patch('services.f1_data.requests.get')
    def test_get_laps_success(self, mock_get):
        """Test successful laps retrieval"""
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = [
            {"lap_number": 1, "lap_duration": 85.5},
            {"lap_number": 2, "lap_duration": 84.2}
        ]
        mock_get.return_value = mock_response
        
        result = f1_data.get_laps(9165, 1)
        
        assert len(result) == 2
        assert result[0]["lap_number"] == 1
    
    @patch('services.f1_data.requests.get')
    def test_get_laps_empty(self, mock_get):
        """Test laps retrieval with no data"""
        mock_response = Mock()
        mock_response.status_code = 404
        mock_get.return_value = mock_response
        
        result = f1_data.get_laps(9165, 99)
        
        assert result == []


class TestGetTelemetry:
    """Tests for get_telemetry function"""
    
    @patch('services.f1_data.get_laps')
    @patch('services.f1_data.requests.get')
    def test_get_telemetry_with_lap_number(self, mock_get, mock_get_laps):
        """Test telemetry retrieval for specific lap"""
        # Mock lap data
        mock_get_laps.return_value = [
            {
                "lap_number": 5,
                "date_start": "2023-04-02T05:10:00.000000",
                "lap_duration": 85.5
            }
        ]
        
        # Mock car data and location data
        mock_car_response = Mock()
        mock_car_response.status_code = 200
        mock_car_response.json.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "speed": 300,
                "rpm": 11000,
                "brake": 0,
                "throttle": 100,
                "n_gear": 8
            }
        ]
        
        mock_loc_response = Mock()
        mock_loc_response.status_code = 200
        mock_loc_response.json.return_value = [
            {
                "date": "2023-04-02T05:10:01.000000",
                "x": 1000,
                "y": 2000,
                "z": 0
            }
        ]
        
        mock_get.side_effect = [mock_car_response, mock_loc_response]
        
        result = f1_data.get_telemetry(9165, 1, 5)
        
        assert len(result) > 0
        assert "speed" in result[0]
        assert "x" in result[0]
    
    @patch('services.f1_data.requests.get')
    def test_get_telemetry_no_data(self, mock_get):
        """Test telemetry with no data available"""
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = []
        mock_get.return_value = mock_response
        
        result = f1_data.get_telemetry(9165, 1)
        
        assert result == []


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
