"""
Unit tests for f1_data.py functions
"""
import pytest
import requests
from unittest.mock import Mock, patch
from services import f1_data


@pytest.fixture(autouse=True)
def clear_service_caches():
    f1_data._get_json_cached.cache_clear()
    f1_data._get_laps_cached.cache_clear()
    f1_data._get_telemetry_cached.cache_clear()
    yield
    f1_data._get_json_cached.cache_clear()
    f1_data._get_laps_cached.cache_clear()
    f1_data._get_telemetry_cached.cache_clear()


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
        mock_response.raise_for_status.side_effect = requests.HTTPError(response=mock_response)
        mock_get.return_value = mock_response
        
        result = f1_data.get_laps(9165, 99)
        
        assert result == []

    @patch('services.f1_data.requests.get')
    def test_get_laps_uses_cache(self, mock_get):
        """Repeated lap requests should reuse the cached OpenF1 payload."""
        mock_response = Mock()
        mock_response.json.return_value = [{"lap_number": 1, "lap_duration": 85.5}]
        mock_get.return_value = mock_response

        first_result = f1_data.get_laps(9165, 1)
        second_result = f1_data.get_laps(9165, 1)

        assert first_result == second_result
        assert mock_get.call_count == 1


class TestGetDriversAndSessions:
    @patch('services.f1_data.requests.get')
    def test_get_drivers_success(self, mock_get):
        mock_response = Mock()
        mock_response.json.return_value = [{"driver_number": 16, "full_name": "Charles Leclerc"}]
        mock_get.return_value = mock_response

        result = f1_data.get_drivers(9574)

        assert result[0]["driver_number"] == 16

    @patch('services.f1_data.requests.get')
    def test_get_sessions_success(self, mock_get):
        mock_response = Mock()
        mock_response.json.return_value = [{"session_key": 9574, "date_start": "2024-03-03T00:00:00+00:00"}]
        mock_get.return_value = mock_response

        result = f1_data.get_sessions(year=2024)

        assert result[0]["session_key"] == 9574

    @patch('services.f1_data.requests.get')
    def test_get_sessions_timeout_raises_openf1_timeout(self, mock_get):
        mock_get.side_effect = requests.Timeout("slow upstream")

        with pytest.raises(f1_data.OpenF1Timeout):
            f1_data.get_sessions(year=2024)

    @patch('services.f1_data.requests.get')
    def test_get_sessions_rate_limit_raises_unavailable(self, mock_get):
        mock_response = Mock()
        mock_response.status_code = 429
        mock_response.raise_for_status.side_effect = requests.HTTPError(response=mock_response)
        mock_get.return_value = mock_response

        with pytest.raises(f1_data.OpenF1Unavailable):
            f1_data.get_sessions(year=2024)

    @patch('services.f1_data.requests.get')
    def test_get_sessions_malformed_payload_raises(self, mock_get):
        mock_response = Mock()
        mock_response.json.return_value = {"unexpected": "shape"}
        mock_get.return_value = mock_response

        with pytest.raises(f1_data.OpenF1MalformedData):
            f1_data.get_sessions(year=2024)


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
        first_call = mock_get.call_args_list[0]
        assert "date>=" in first_call.args[0]
        assert "2023-04-02T05%3A10%3A00" in first_call.args[0]
    
    @patch('services.f1_data.requests.get')
    def test_get_telemetry_no_data(self, mock_get):
        """Test telemetry with no data available"""
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = []
        mock_get.return_value = mock_response
        
        result = f1_data.get_telemetry(9165, 1)
        
        assert result == []

    @patch('services.f1_data.get_laps')
    def test_get_telemetry_returns_empty_when_lap_missing(self, mock_get_laps):
        """Test that an unknown lap does not silently fetch a whole session."""
        mock_get_laps.return_value = [
            {"lap_number": 4, "date_start": "2023-04-02T05:08:00.000000"}
        ]

        result = f1_data.get_telemetry(9165, 1, 5)

        assert result == []

    @patch('services.f1_data.get_laps')
    @patch('services.f1_data.requests.get')
    def test_get_telemetry_respects_point_limit(self, mock_get, mock_get_laps):
        mock_get_laps.return_value = [
            {
                "lap_number": 5,
                "date_start": "2023-04-02T05:10:00.000000",
                "lap_duration": 85.5
            }
        ]
        mock_car_response = Mock()
        mock_car_response.json.return_value = [
            {
                "date": f"2023-04-02T05:10:{i:02d}.000000",
                "speed": 300 - i,
                "rpm": 11000 - i,
                "brake": 0,
                "throttle": 100,
                "n_gear": 8
            }
            for i in range(20)
        ]
        mock_loc_response = Mock()
        mock_loc_response.json.return_value = [
            {
                "date": f"2023-04-02T05:10:{i:02d}.000000",
                "x": 1000 + i,
                "y": 2000 + i,
                "z": 0
            }
            for i in range(20)
        ]
        mock_get.side_effect = [mock_car_response, mock_loc_response]

        result = f1_data.get_telemetry(9165, 1, 5, point_limit=5)

        assert len(result) == 5


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
