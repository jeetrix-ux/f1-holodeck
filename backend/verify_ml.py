import pandas as pd
from services.analysis import analyze_braking_zones

# 1. Mock Data
# Scenario: 
# - 5 points: Full Throttle (Speed 300, Brake 0)
# - 5 points: Hard Braking (Speed goes 300->100, Brake 100)
# - 5 points: Cornering (Speed 100, Brake 20)

mock_data = []

# Full Throttle
for i in range(5):
    mock_data.append({"speed": 300, "rpm": 11000, "brake": 0, "n_gear": 8, "date": f"2023-01-01T10:00:0{i}"})

# Hard Braking
for i in range(5):
    mock_data.append({"speed": 300 - (i*40), "rpm": 11000 - (i*1000), "brake": 100, "n_gear": 8-i, "date": f"2023-01-01T10:00:1{i}"})

# Light Braking / Cornering
for i in range(5):
    mock_data.append({"speed": 100, "rpm": 7000, "brake": 20, "n_gear": 3, "date": f"2023-01-01T10:00:2{i}"})

print(f"Created {len(mock_data)} mock telemetry points.")

# 2. Run Analysis
print("Running K-Means Analysis on Mock Data...")
try:
    results = analyze_braking_zones(mock_data)
    print(f"Success! Model identified {len(results)} points as 'Hard Braking Zones'.")
    
    # 3. Verify
    # We expect the 'Hard Braking' points (index 5-9) to be in the results.
    # Let's check the average brake pressure of the identified points.
    avg_brake = pd.DataFrame(results)['brake'].mean()
    print(f"Average Brake Pressure in identified zones: {avg_brake} (Should be near 100)")
    
    if avg_brake > 80:
        print("VERDICT: Model is functional and correctly identifies heavy braking.")
    else:
        print("VERDICT: Model might need tuning.")

except Exception as e:
    print(f"Error running model: {e}")
