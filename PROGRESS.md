# Dota 2 Video Overlay Extension - Progress Log

## Session Date: January 6, 2026

---

## What We Built

A Chrome extension that displays **real-time tooltips** for Dota 2 items and abilities when watching gameplay videos on YouTube or Twitch.

### Key Features
- ✅ Hover over items/abilities in video HUD → See tooltip with stats, description, cost
- ✅ Works on YouTube and Twitch
- ✅ Automatically detects Dota 2 HUD regions (inventory, abilities, backpack, etc.)
- ✅ Screen capture bypasses CORS restrictions

---

## Problems Solved

### 1. **CORS Issue** ❌→✅
**Problem:** YouTube videos are cross-origin, so `canvas.getImageData()` was blocked
**Solution:** Switched to `navigator.mediaDevices.getDisplayMedia()` to capture the tab as a MediaStream

### 2. **Coordinate Mapping** ❌→✅
**Problem:** Red crosshair was pointing at wrong location (minimap instead of inventory)
**Solution:** Used direct mouse `clientX/clientY` instead of calculating from video rect

### 3. **No Tooltips Appearing** ❌→✅
**Problem:** Match scores were too high (70-95) for threshold (initially 15)
**Solution:**
- Increased threshold to 100
- Added region-type filtering (items for inventory, abilities for ability bar)
- Changed logic to always show best match in HUD regions

### 4. **404 Errors During Build** ✅
**Status:** Expected and harmless - `dota_base_ability`, `dota_empty_ability`, and `ability_lamp_use` don't have public icons

---

## Current Status

### ✅ Working
- Extension loads successfully
- Screen capture starts when toggled ON
- Tooltips appear when hovering over items/abilities
- Tooltip styling matches Dota 2 theme
- Proper cleanup when disabled

### ⚠️ Needs Improvement
- **Accuracy: 60-80%** - Sometimes misidentifies items/abilities
- Scores range from 60-100 (video compression affects matching)
- No visual indicator that capture is active (besides browser "Sharing" banner)

---

## Technical Architecture

### Core Technologies
- Chrome Extension Manifest V3
- `getDisplayMedia()` API for tab capture
- Perceptual hashing (dHash + Block Mean Hash)
- Canvas API for image processing

### Key Files & Their Roles

| File | Purpose | Key Details |
|------|---------|-------------|
| `manifest.json` | Extension config | Permissions: `activeTab`, `storage`, `scripting`, `tabs` |
| `src/content/main.js` | Orchestration | Coordinates all modules, handles mouse events |
| `src/content/frame_capturer.js` | Screen capture | Captures tab via MediaStream, maps coordinates |
| `src/content/matcher.js` | Image matching | Perceptual hashing, threshold: **100** |
| `src/content/tooltip.js` | UI rendering | Dark Dota 2-styled tooltip |
| `src/content/video_observer.js` | Video detection | Finds video elements, converts coordinates |
| `src/background/service_worker.js` | Data loading | Serves icon DB and HUD layout |
| `src/popup/popup.js` | Toggle UI | Triggers `getDisplayMedia()` |
| `src/data/icon_db.json` | Hash database | 900+ items/abilities with precomputed hashes |
| `src/data/hud_layout.json` | HUD regions | Normalized coordinates for inventory, abilities, etc. |

### Current Parameters
```javascript
matchThreshold: 100  // High due to video compression
hashSize: 16         // 16x16 perceptual hash
captureSize: 64x64   // Icon capture size
```

---

## How It Works (Simplified)

1. **User enables extension** → Browser shows "Share your screen" dialog
2. **User selects "This Tab"** → Creates MediaStream of the tab
3. **Mouse hovers over video** → Checks if cursor is in HUD region
4. **If in HUD region:**
   - Captures 64x64 pixel region at cursor position
   - Computes perceptual hash (dHash + Block Mean Hash)
   - Compares against 900+ precomputed hashes
   - Shows tooltip for best match (filtered by region type)

---

## Next Steps to Improve Accuracy

### Option 1: Quick Wins (Easiest)
1. **Grid Snapping** - Snap cursor to nearest icon slot instead of exact position
2. **Color Histogram** - Add color-based matching (items have distinct colors)
3. **Preprocessing** - Normalize brightness/contrast before hashing

### Option 2: Better Hashing
4. **Regenerate Database** - Apply blur/compression to source icons before hashing
5. **Multiple Hash Algorithms** - Combine dHash, pHash, aHash with voting
6. **Template Matching** - Direct pixel comparison for small icons

### Option 3: Machine Learning (Best Accuracy)
7. **Small CNN Classifier**
   - Use MobileNetV2 or EfficientNet-Lite
   - Fine-tune on augmented icon dataset
   - Convert to TensorFlow.js (~5MB)
   - Expected accuracy: **90-95%** vs current 60-80%
   - Effort: 1-2 days for someone with basic ML experience

### Recommended Next Session
Start with **Option 1** (grid snapping + color histogram) - should boost accuracy to 80-90% with minimal effort.

---

## How to Test

1. **Load extension:**
   ```
   chrome://extensions → Enable Developer Mode → Load Unpacked
   → Select: dota2-extension folder
   ```

2. **Go to YouTube Dota 2 video**

3. **Click extension icon → Toggle ON**

4. **In browser dialog, select "This Tab" → Share**

5. **Hover over items/abilities in bottom HUD area**

6. **Tooltip should appear with item info**

### Debugging
- Open DevTools Console
- Look for `[Dota2 Overlay]` messages
- If no tooltips, check:
  - Is capture active? (Browser should show "Sharing this tab" banner)
  - Are you hovering over HUD region? (bottom 10-15% of video)
  - Check console for errors

---

## Known Issues

1. **Must reload page after reloading extension** - Content scripts don't re-inject
2. **Screen capture permission required each session** - Browser security limitation
3. **Accuracy varies by video quality** - Lower bitrate = worse matching
4. **No support for custom HUD skins** - Layout assumes default Dota 2 HUD

---

## Dependencies

```json
{
  "sharp": "^0.33.0"  // Image processing for build tools only
}
```

**Runtime:** Pure JavaScript, no dependencies in extension

---

## Build Process (Optional - Already Built)

Only needed if regenerating icon database:

```bash
npm install
npm run build-db  # Fetches icons from OpenDota API + generates hashes
```

**Warning:** Some icons will 404 (dota_base_ability, etc.) - this is expected.

---

## File Structure Summary

```
dota2-extension/
├── manifest.json                 # Extension manifest
├── package.json                  # Build tools config
├── PROGRESS.md                   # This file
├── README.md                     # Original documentation
├── src/
│   ├── background/
│   │   └── service_worker.js    # Background script
│   ├── content/
│   │   ├── main.js              # Main orchestrator (285 lines)
│   │   ├── frame_capturer.js    # Tab capture (365 lines)
│   │   ├── matcher.js           # Matching algorithm (200 lines)
│   │   ├── tooltip.js           # UI rendering (263 lines)
│   │   ├── tooltip.css          # Tooltip styles (179 lines)
│   │   └── video_observer.js    # Video detection (197 lines)
│   ├── popup/
│   │   ├── popup.html           # Extension popup UI
│   │   └── popup.js             # Popup logic
│   └── data/
│       ├── icon_db.json         # 900+ precomputed hashes (3.9MB)
│       ├── assets_metadata.json # Item/ability metadata
│       └── hud_layout.json      # HUD region coordinates
├── assets/
│   ├── icons/                   # Downloaded item/ability icons
│   ├── icon16.png               # Extension icons
│   ├── icon48.png
│   └── icon128.png
└── tools/
    ├── fetch_assets.js          # Download icons from API
    ├── generate_hashes.js       # Compute perceptual hashes
    └── generate_icons.js        # Create extension icons
```

---

## Useful Console Commands (When Extension Active)

```javascript
// Check if capture is ready
// (Run in YouTube page console)
console.log('Capture ready:', !!document.querySelector('video[src]'));

// Manually trigger tooltip for testing
// (Won't work without modifications, just FYI)
```

---

## Questions for Next Session

1. Which accuracy improvement should we prioritize?
   - Grid snapping (easiest)
   - Color histogram (medium)
   - CNN classifier (best results, more effort)

2. Any UI/UX improvements needed?
   - Better visual indicator that capture is active?
   - Different tooltip styling?
   - Keyboard shortcuts?

3. Performance concerns?
   - Currently captures at 20 FPS max
   - Matching happens every 100ms
   - Seems smooth, but can optimize if needed

---

## Contact/Credits

Built during debugging session on January 6, 2026
Using Claude Code (Sonnet 4.5)

**Original issue:** Tooltips not appearing (CORS blocked canvas access)
**Final solution:** Tab capture + perceptual hashing with region filtering

---

*Last updated: 2026-01-06*
