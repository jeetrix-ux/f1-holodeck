# Frontend Testing Guide

## Manual Testing Checklist

Since this is a visual 3D application, manual testing is recommended for the frontend.

### Data Fetching Tests

**Test 1: Successful Data Load**
1. Start backend server: `cd backend && uvicorn main:app --reload`
2. Start frontend: `cd frontend && npm run dev`
3. Open `http://localhost:3000`
4. Verify loading spinner appears briefly
5. Verify the 3D scene loads with the track and car
6. Verify there are no browser-console errors

**Test 2: Backend Connection Error**
1. Stop the backend server
2. Refresh the frontend page
3. Verify the error overlay appears
4. Verify the Retry button is visible
5. Restart the backend and click Retry
6. Verify the scene loads successfully

**Test 3: Empty Data Handling**
1. Modify the backend to return an empty array
2. Refresh the frontend
3. Verify the app fails gracefully without crashing

### 3D Rendering Tests

**Test 4: Track Visualization**
1. With data loaded, verify:
   - The cyan track line is visible
   - Red braking markers appear on the track, not mirrored away from it
   - The grid helper is visible

**Test 5: Car Movement**
1. Observe the car during playback:
   - The car follows the track smoothly
   - The car orientation matches the direction of travel
   - Headlights remain visible

**Test 6: Camera Controls**
1. Drag to rotate the view
2. Scroll to zoom
3. Verify the camera cannot go underground

### Playback Controls Tests

**Test 7: Play/Pause**
1. Click Pause
2. Verify the car stops moving
3. Click Play
4. Verify playback resumes

**Test 8: Playback Speed**
1. Click `1x`
2. Verify normal playback speed
3. Click `5x`, `10x`, and `20x`
4. Verify playback speeds up accordingly

**Test 9: Seek Slider**
1. Drag the slider to the middle
2. Verify the car jumps to the middle of the lap
3. Drag to the start and end
4. Verify the car updates correctly

### Dashboard Tests

**Test 10: Telemetry Display**
1. Observe the dashboard during playback
2. Verify speed, RPM, and gear update in real time
3. Verify values remain realistic for an F1 lap

### Responsive Design Tests

**Test 11: Different Screen Sizes**
1. Test at roughly 375px width
2. Verify the dashboard and controls stay usable
3. Test at tablet and desktop widths
4. Verify the layout remains readable

### Performance Tests

**Test 12: Frame Rate**
1. Record a Performance profile in browser devtools
2. Verify playback remains smooth without major frame drops

**Test 13: Memory Usage**
1. Leave the app running for 5 minutes
2. Verify memory usage stabilizes rather than growing indefinitely

## Automated Testing (Future)

For automated frontend testing, consider Jest with React Testing Library for store and component behavior, plus Playwright for end-to-end flows.

## Browser Compatibility

- Chrome 120+
- Firefox 120+
- Edge 120+
- Safari: WebGL support varies
