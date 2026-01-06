# Dota 2 Video Overlay

Chrome extension that provides real-time tooltips for Dota 2 abilities and items when hovering over them in video streams (YouTube, Twitch).

## Features

- Detects Dota 2 item and ability icons in video streams using perceptual hashing
- Displays styled tooltips with item/ability information
- Works on YouTube and Twitch
- Toggle on/off via extension popup

## Installation

### Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Generate the icon database (downloads Dota 2 assets and creates hashes):
   ```bash
   npm run build-db
   ```

3. Load the extension in Chrome:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dota2-extension` folder

### Building the Database

The extension needs a database of icon hashes to match items/abilities. Generate it with:

```bash
npm run fetch-assets    # Download icons from OpenDota API
npm run generate-hashes # Create perceptual hashes
```

Or run both with:
```bash
npm run build-db
```

## Usage

1. Navigate to a YouTube or Twitch page with Dota 2 gameplay
2. Click the extension icon and enable the overlay
3. Hover over items/abilities in the HUD area of the video
4. Tooltips will appear for recognized items/abilities

## Architecture

```
dota2-extension/
├── manifest.json           # Extension manifest (V3)
├── src/
│   ├── background/
│   │   └── service_worker.js  # Background service worker
│   ├── content/
│   │   ├── main.js            # Entry point, orchestrates modules
│   │   ├── video_observer.js  # Detects video elements
│   │   ├── frame_capturer.js  # Captures video frames
│   │   ├── matcher.js         # Perceptual hash matching
│   │   ├── tooltip.js         # Tooltip UI logic
│   │   └── tooltip.css        # Tooltip styles
│   ├── popup/
│   │   ├── popup.html         # Extension popup UI
│   │   └── popup.js           # Popup logic
│   └── data/
│       ├── icon_db.json       # Icon hash database (generated)
│       └── hud_layout.json    # HUD region coordinates
└── tools/
    ├── fetch_assets.js        # Downloads Dota 2 icons
    ├── generate_hashes.js     # Creates hash database
    └── generate_icons.js      # Creates extension icons
```

## How It Works

1. Content scripts detect `<video>` elements on supported sites
2. On mouse movement, captures the video frame region under the cursor
3. Computes perceptual hashes (dHash + Block Mean Hash) of the captured region
4. Compares against pre-computed hashes in the database using Hamming distance
5. Displays tooltip if a match is found within threshold

## Configuration

Settings are stored in `chrome.storage.local`:
- `enabled`: Whether the overlay is active
- `matchThreshold`: Hamming distance threshold (default: 15)
- `debugMode`: Show match scores in tooltips

## Limitations

- Video must be same-origin or CORS-enabled for frame capture
- HUD positions are approximate and may vary with HUD skins
- Match accuracy depends on video quality and resolution
- High CPU usage when actively matching (throttled to 20 fps)

## License

MIT
