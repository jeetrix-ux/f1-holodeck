"""
Unit tests for analysis.py functions
"""
import pytest
from services import analysis


class TestAnalyzeBrakingZones:
    """Tests for analyze_braking_zones function"""
    
    def test_analyze_braking_zones_success(self):
        """Test successful braking zone analysis"""
        # Create mock telemetry data with clear braking patterns
        telemetry_data = []
        
        # Add full throttle points (no braking)
        for i in range(10):
            telemetry_data.append({
                "speed": 300,
                "rpm": 11000,
                "brake": 0,
                "throttle": 100,
                "n_gear": 8
            })
        
        # Add hard braking points
        for i in range(10):
            telemetry_data.append({
                "speed": 200 - (i * 10),
                "rpm": 10000 - (i * 500),
                "brake": 100,
                "throttle": 0,
                "n_gear": 6 - (i // 2)
            })
        
        # Add light braking/cornering points
        for i in range(10):
            telemetry_data.append({
                "speed": 100,
                "rpm": 7000,
                "brake": 20,
                "throttle": 50,
                "n_gear": 3
            })
        
        result = analysis.analyze_braking_zones(telemetry_data)
        
        # Should identify hard braking points
        assert len(result) > 0
        assert all("brake" in point for point in result)
        
        # Hard braking points should have high brake pressure
        avg_brake = sum(p["brake"] for p in result) / len(result)
        assert avg_brake > 50  # Should be closer to 100
    
    def test_analyze_braking_zones_empty_data(self):
        """Test with empty telemetry data"""
        result = analysis.analyze_braking_zones([])
        assert result == []
    
    def test_analyze_braking_zones_no_braking(self):
        """Test with data containing no braking"""
        telemetry_data = [
            {"speed": 300, "rpm": 11000, "brake": 0, "throttle": 100, "n_gear": 8}
            for _ in range(20)
        ]
        
        result = analysis.analyze_braking_zones(telemetry_data)
        assert result == []
    
    def test_analyze_braking_zones_missing_columns(self):
        """Test with missing required columns"""
        telemetry_data = [
            {"speed": 300, "rpm": 11000}  # Missing brake column
        ]
        
        result = analysis.analyze_braking_zones(telemetry_data)
        assert result == []

    def test_analyze_braking_zones_handles_small_samples(self):
        """Test that very small braking samples do not crash KMeans."""
        telemetry_data = [
            {"speed": 240, "rpm": 9500, "brake": 95},
            {"speed": 120, "rpm": 7200, "brake": 40},
        ]

        result = analysis.analyze_braking_zones(telemetry_data)

        assert len(result) == 1
        assert result[0]["brake"] == 95


class TestCalculateIdealLine:
    """Tests for calculate_ideal_line function"""
    
    def test_calculate_ideal_line_success(self):
        """Test successful ideal line calculation"""
        # Create mock telemetry with x, y coordinates
        telemetry_data = []
        for i in range(50):
            telemetry_data.append({
                "x": i * 10,
                "y": i * 10 + (i % 5) * 2,  # Some variation
                "speed": 250 + (i % 10) * 5,
                "date": f"2023-04-02T05:10:{i:02d}.000000"
            })
        
        result = analysis.calculate_ideal_line(telemetry_data)
        
        assert len(result) > 0
        assert all("x" in point and "y" in point for point in result)
    
    def test_calculate_ideal_line_empty_data(self):
        """Test with empty data"""
        result = analysis.calculate_ideal_line([])
        assert result == []
    
    def test_calculate_ideal_line_missing_coordinates(self):
        """Test with missing x/y coordinates"""
        telemetry_data = [
            {"speed": 300, "rpm": 11000}  # No x, y
            for _ in range(10)
        ]
        
        result = analysis.calculate_ideal_line(telemetry_data)
        assert result == []
    
    def test_calculate_ideal_line_insufficient_points(self):
        """Test with too few points for regression"""
        telemetry_data = [
            {"x": i, "y": i * 2, "speed": 250}
            for i in range(5)  # Only 5 points, need at least 10
        ]
        
        result = analysis.calculate_ideal_line(telemetry_data)
        # Should return original data when insufficient points
        assert len(result) == len(telemetry_data)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
