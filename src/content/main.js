/**
 * Main Content Script for Dota 2 Video Overlay
 * Orchestrates all modules and handles the extension lifecycle
 */

(function() {
    'use strict';

    // Module instances
    let videoObserver = null;
    let frameCapturer = null;
    let matcher = null;
    let tooltip = null;

    // State
    let isEnabled = false;
    let isInitialized = false;
    let hudLayout = null;
    let activeVideo = null;
    let mouseHandler = null;

    /**
     * Initialize all modules and load data
     */
    async function init() {
        if (isInitialized) return;

        console.log('[Dota2 Overlay] Initializing...');

        try {
            // Load settings
            const settings = await chrome.storage.local.get(['enabled', 'matchThreshold', 'debugMode']);
            isEnabled = settings.enabled ?? false;

            // Initialize modules
            videoObserver = new VideoObserver();
            frameCapturer = new FrameCapturer();
            matcher = new ImageMatcher();
            tooltip = new TooltipRenderer();

            frameCapturer.init();
            tooltip.init();

            if (settings.matchThreshold) {
                matcher.setThreshold(settings.matchThreshold);
            }
            if (settings.debugMode) {
                tooltip.setDebugMode(true);
            }

            // Load icon database
            const iconDbResponse = await chrome.runtime.sendMessage({ type: 'GET_ICON_DB' });
            if (iconDbResponse.success) {
                matcher.loadDatabase(iconDbResponse.data);
            } else {
                console.warn('[Dota2 Overlay] Failed to load icon database:', iconDbResponse.error);
            }

            // Load HUD layout
            const hudResponse = await chrome.runtime.sendMessage({ type: 'GET_HUD_LAYOUT' });
            if (hudResponse.success) {
                hudLayout = hudResponse.data;
            } else {
                console.warn('[Dota2 Overlay] Failed to load HUD layout:', hudResponse.error);
            }

            // Set up video observer callbacks
            videoObserver.onVideoFound = (video, metadata) => {
                console.log('[Dota2 Overlay] Video found:', video.src || 'inline');
                if (isEnabled && frameCapturer.isReady()) {
                    attachToVideo(video);
                }
            };

            videoObserver.onVideoRemoved = (video) => {
                console.log('[Dota2 Overlay] Video removed');
                if (video === activeVideo) {
                    detachFromVideo();
                }
            };

            // Start observing
            videoObserver.start();

            isInitialized = true;
            console.log('[Dota2 Overlay] Initialized successfully');

        } catch (error) {
            console.error('[Dota2 Overlay] Initialization failed:', error);
        }
    }

    /**
     * Start screen capture using getDisplayMedia
     * This prompts the user to select the tab to capture
     */
    async function startCapture() {
        try {
            console.log('[Dota2 Overlay] Requesting screen capture...');

            // Use getDisplayMedia with preferCurrentTab to capture the current tab
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    displaySurface: 'browser',
                    cursor: 'never'
                },
                audio: false,
                preferCurrentTab: true,
                selfBrowserSurface: 'include',
                systemAudio: 'exclude'
            });

            // Pass stream to frame capturer
            frameCapturer.setTabCaptureStream(stream);

            // Enable the overlay
            isEnabled = true;

            // Attach to primary video if available
            const primary = videoObserver?.getPrimaryVideo();
            if (primary) {
                attachToVideo(primary.video);
            }

            console.log('[Dota2 Overlay] Screen capture started successfully');

            // Notify popup of success
            chrome.runtime.sendMessage({ type: 'CAPTURE_STARTED' }).catch(() => {});

            return true;
        } catch (error) {
            console.error('[Dota2 Overlay] Failed to start capture:', error);

            // Notify popup of failure
            chrome.runtime.sendMessage({
                type: 'CAPTURE_FAILED',
                error: error.message
            }).catch(() => {});

            return false;
        }
    }

    /**
     * Stop screen capture
     */
    function stopCapture() {
        frameCapturer.stopTabCapture();
        detachFromVideo();
        console.log('[Dota2 Overlay] Screen capture stopped');
    }

    /**
     * Attach mouse handlers to a video element
     */
    function attachToVideo(video) {
        if (activeVideo === video) return;

        detachFromVideo();
        activeVideo = video;

        // Get the video container (handles overlays on YouTube/Twitch)
        const container = findVideoContainer(video);

        mouseHandler = (event) => handleMouseMove(event, video);
        container.addEventListener('mousemove', mouseHandler);
        container.addEventListener('mouseleave', handleMouseLeave);

        console.log('[Dota2 Overlay] Attached to video');
    }

    /**
     * Detach handlers from current video
     */
    function detachFromVideo() {
        if (!activeVideo) return;

        const container = findVideoContainer(activeVideo);
        if (mouseHandler) {
            container.removeEventListener('mousemove', mouseHandler);
            container.removeEventListener('mouseleave', handleMouseLeave);
            mouseHandler = null;
        }

        activeVideo = null;
        tooltip.hide(true);
    }

    /**
     * Find the appropriate container for mouse events
     */
    function findVideoContainer(video) {
        // YouTube: .html5-video-container
        // Twitch: .video-player__container
        let container = video.closest('.html5-video-container') ||
                       video.closest('.video-player__container') ||
                       video.parentElement;

        return container || video;
    }

    /**
     * Handle mouse movement over video
     */
    function handleMouseMove(event, video) {
        if (!isEnabled || !hudLayout || !frameCapturer.isReady()) {
            tooltip.hide();
            return;
        }

        // Update video metadata
        videoObserver.updateVideoMetadata(video);

        // Convert coordinates
        const coords = videoObserver.clientToVideoCoords(video, event.clientX, event.clientY);
        if (!coords) {
            tooltip.hide();
            return;
        }

        // Check if we're in a HUD region
        let inHudRegion = false;
        for (const region of Object.values(hudLayout.regions)) {
            const bounds = region.bounds;
            if (coords.relX >= bounds.x && coords.relX <= bounds.x + bounds.width &&
                coords.relY >= bounds.y && coords.relY <= bounds.y + bounds.height) {
                inHudRegion = true;
                break;
            }
        }

        if (!inHudRegion) {
            tooltip.hide();
            return;
        }

        // Capture frame region at cursor position
        const capture = frameCapturer.captureAtHudPosition(video, coords.relX, coords.relY, hudLayout, event.clientX, event.clientY);
        if (!capture) {
            return; // Throttled or failed
        }

        // Find match (pass region type to filter by item/ability)
        matcher.findMatch(capture.imageData, frameCapturer, capture.regionType);

        // Always show best match when in HUD region (type filtering ensures correct category)
        const bestMatch = matcher.getLastBestMatch();
        if (bestMatch) {
            tooltip.show(bestMatch, event.clientX, event.clientY);
        } else {
            tooltip.hide();
        }
    }

    /**
     * Handle mouse leaving video
     */
    function handleMouseLeave() {
        tooltip.hide();
        matcher.clearCache();
    }

    /**
     * Enable or disable the overlay
     */
    function setEnabled(enabled) {
        isEnabled = enabled;

        if (!enabled) {
            stopCapture();
        }

        console.log(`[Dota2 Overlay] ${enabled ? 'Enabled' : 'Disabled'}`);
    }

    /**
     * Cleanup on unload
     */
    function cleanup() {
        stopCapture();
        detachFromVideo();
        videoObserver?.stop();
        frameCapturer?.destroy();
        tooltip?.destroy();
        isInitialized = false;
    }

    // Listen for messages from popup/service worker
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'TOGGLE_OVERLAY') {
            setEnabled(message.enabled);
            sendResponse({ success: true });
        }

        if (message.type === 'REQUEST_CAPTURE') {
            // Start capture when requested by popup
            startCapture()
                .then(success => sendResponse({ success }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true; // Async response
        }

        if (message.type === 'STOP_CAPTURE') {
            stopCapture();
            sendResponse({ success: true });
        }

        if (message.type === 'GET_CAPTURE_STATUS') {
            sendResponse({
                success: true,
                isCapturing: frameCapturer.isReady()
            });
        }

        return false;
    });

    // Listen for storage changes
    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local') {
            if (changes.enabled) {
                setEnabled(changes.enabled.newValue);
            }
            if (changes.matchThreshold) {
                matcher?.setThreshold(changes.matchThreshold.newValue);
            }
            if (changes.debugMode) {
                tooltip?.setDebugMode(changes.debugMode.newValue);
            }
        }
    });

    // Cleanup on page unload
    window.addEventListener('beforeunload', cleanup);

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
