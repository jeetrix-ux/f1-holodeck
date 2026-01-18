# Frontend Testing Guide

## Manual Testing Checklist

Since this is a visual 3D application, manual testing is recommended for the frontend.

### Data Fetching Tests

**Test 1: Successful Data Load**
1. Start backend server: `cd backend && uvicorn main:app --reload`
2. Start frontend: `cd frontend && npm run dev`
3. Open `http://localhost:3000`
4. ✅ Verify loading spinner appears briefly
5. ✅ Verify 3D scene loads with track and car
6. ✅ Verify no errors in browser console

**Test 2: Backend Connection Error**
1. Stop the backend server
2. Refresh the frontend page
3. ✅ Verify error overlay appears with message
4. ✅ Verify "Retry" button is visible
5. Restart backend and click "Retry"
6. ✅ Verify data loads successfully

**Test 3: Empty Data Handling**
1. Modify backend to return empty array
2. Refresh frontend
3. ✅ Verify graceful error handling (no crashes)

### 3D Rendering Tests

**Test 4: Track Visualization**
1. With data loaded, verify:
   - ✅ Cyan track line is visible
   - ✅ Red braking markers appear on track
   - ✅ Track model renders (if available)
   - ✅ Grid helper is visible

**Test 5: Car Movement**
1. Observe car during playback:
   - ✅ Car follows the track smoothly
   - ✅ Car orientation matches direction of travel
   - ✅ Car headlights are visible

**Test 6: Camera Controls**
1. Click and drag to rotate view
   - ✅ Camera rotates around scene
2. Scroll to zoom
   - ✅ Camera zooms in/out smoothly
3. Try to go below ground
   - ✅ Camera is prevented from going underground

### Playback Controls Tests

**Test 7: Play/Pause**
1. Click pause button
   - ✅ Car stops moving
   - ✅ Button changes to play icon
2. Click play button
   - ✅ Car resumes movement
   - ✅ Button changes to pause icon

**Test 8: Playback Speed**
1. Click "1x" button
   - ✅ Car moves at normal speed
2. Click "5x" button
   - ✅ Car moves 5x faster
3. Click "10x" and "20x"
   - ✅ Speed increases accordingly

**Test 9: Seek Slider**
1. Drag slider to middle
   - ✅ Car jumps to middle of lap
2. Drag to start
   - ✅ Car returns to start position
3. Drag to end
   - ✅ Car moves to end of lap

### Dashboard Tests

**Test 10: Telemetry Display**
1. Observe dashboard during playback:
   - ✅ Speed value updates in real-time
   - ✅ RPM value updates
   - ✅ Gear number changes appropriately
   - ✅ Values are realistic (speed 0-350 km/h, RPM 0-15000)

### Responsive Design Tests

**Test 11: Different Screen Sizes**
1. Resize browser window to mobile size (375px)
   - ✅ Dashboard remains visible
   - ✅ Controls remain accessible
   - ✅ 3D scene scales appropriately
2. Resize to tablet (768px)
   - ✅ Layout adjusts properly
3. Resize to desktop (1920px)
   - ✅ Full layout displays correctly

### Performance Tests

**Test 12: Frame Rate**
1. Open browser DevTools > Performance
2. Record during playback
3. ✅ Verify consistent 60 FPS
4. ✅ No significant frame drops

**Test 13: Memory Usage**
1. Open DevTools > Memory
2. Let app run for 5 minutes
3. ✅ No memory leaks (memory stabilizes)

## Automated Testing (Future)

For automated frontend testing, consider:

### Unit Tests (Jest + React Testing Library)
```bash
npm install --save-dev @testing-library/react @testing-library/jest-dom jest
```

Test examples:
- Store state management (Zustand)
- Component prop handling
- Error boundary behavior

### E2E Tests (Playwright)
```bash
npm install --save-dev @playwright/test
```

Test scenarios:
- Full user flow from load to playback
- Error recovery flows
- Cross-browser compatibility

## Test Results Documentation

After running tests, document results:

| Test | Status | Notes |
|------|--------|-------|
| Data Load | ✅ | Loads in ~2s |
| Error Handling | ✅ | Clear error messages |
| 3D Rendering | ✅ | Smooth 60 FPS |
| Playback Controls | ✅ | All speeds work |
| Dashboard | ✅ | Real-time updates |
| Responsive | ✅ | Works on all sizes |

## Known Issues

Document any issues found during testing:
- None currently identified

## Browser Compatibility

Tested browsers:
- ✅ Chrome 120+
- ✅ Firefox 120+
- ✅ Edge 120+
- ⚠️ Safari (WebGL support varies)
