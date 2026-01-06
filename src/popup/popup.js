/**
 * Popup script for Dota 2 Video Overlay extension
 * Manages the enabled/disabled state and triggers screen capture
 */

const toggleElement = document.getElementById('enableToggle');
const statusElement = document.getElementById('status');

// Track if we're currently processing a toggle
let isProcessing = false;

// Load current state on popup open
async function loadState() {
    try {
        const result = await chrome.storage.local.get(['enabled']);
        const enabled = result.enabled ?? false;
        toggleElement.checked = enabled;

        // Also check if capture is actually running
        if (enabled) {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                try {
                    const response = await chrome.tabs.sendMessage(tab.id, {
                        type: 'GET_CAPTURE_STATUS'
                    });
                    if (response?.isCapturing) {
                        updateStatus(true);
                    } else {
                        updateStatus(false, 'Click to start capture');
                    }
                } catch (e) {
                    updateStatus(false, 'Reload page to enable');
                }
            }
        } else {
            updateStatus(false);
        }
    } catch (error) {
        console.error('Failed to load state:', error);
    }
}

// Update the status text
function updateStatus(enabled, message = null) {
    if (message) {
        statusElement.textContent = message;
        statusElement.classList.remove('active');
    } else if (enabled) {
        statusElement.textContent = 'Overlay active';
        statusElement.classList.add('active');
    } else {
        statusElement.textContent = 'Overlay disabled';
        statusElement.classList.remove('active');
    }
}

/**
 * Request the content script to start screen capture
 */
async function requestCapture() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab) {
            throw new Error('No active tab found');
        }

        // Check if we're on a supported site
        const isSupported = tab.url?.includes('youtube.com') || tab.url?.includes('twitch.tv');
        if (!isSupported) {
            updateStatus(false, 'Not on YouTube/Twitch');
            return false;
        }

        updateStatus(false, 'Select this tab to capture...');

        // Request content script to start capture (will show browser dialog)
        const response = await chrome.tabs.sendMessage(tab.id, {
            type: 'REQUEST_CAPTURE'
        });

        if (!response?.success) {
            throw new Error(response?.error || 'Failed to start capture');
        }

        return true;

    } catch (error) {
        console.error('Failed to request capture:', error);

        if (error.message?.includes('Receiving end does not exist')) {
            updateStatus(false, 'Reload page first');
        } else if (error.message?.includes('Permission denied') || error.message?.includes('NotAllowed')) {
            updateStatus(false, 'Capture cancelled');
        } else {
            updateStatus(false, `Error: ${error.message}`);
        }
        return false;
    }
}

/**
 * Stop capture
 */
async function stopCapture() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (tab) {
            try {
                await chrome.tabs.sendMessage(tab.id, { type: 'STOP_CAPTURE' });
            } catch (e) {
                // Content script may not be loaded
            }
        }
    } catch (error) {
        console.error('Failed to stop capture:', error);
    }
}

// Handle toggle changes
toggleElement.addEventListener('change', async (event) => {
    if (isProcessing) {
        event.preventDefault();
        return;
    }

    isProcessing = true;
    const enabled = event.target.checked;

    try {
        if (enabled) {
            // Try to start capture
            const success = await requestCapture();

            if (success) {
                await chrome.storage.local.set({ enabled: true });
                updateStatus(true);

                // Notify content script
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tab) {
                    try {
                        await chrome.tabs.sendMessage(tab.id, {
                            type: 'TOGGLE_OVERLAY',
                            enabled: true
                        });
                    } catch (e) {}
                }
            } else {
                // Revert toggle on failure
                toggleElement.checked = false;
                await chrome.storage.local.set({ enabled: false });
            }
        } else {
            // Disable
            await stopCapture();
            await chrome.storage.local.set({ enabled: false });
            updateStatus(false);

            // Notify content script
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                try {
                    await chrome.tabs.sendMessage(tab.id, {
                        type: 'TOGGLE_OVERLAY',
                        enabled: false
                    });
                } catch (e) {}
            }
        }
    } catch (error) {
        console.error('Failed to toggle state:', error);
        toggleElement.checked = !enabled;
        updateStatus(!enabled, `Error: ${error.message}`);
    } finally {
        isProcessing = false;
    }
});

// Listen for capture status updates from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'CAPTURE_STARTED') {
        updateStatus(true);
    } else if (message.type === 'CAPTURE_FAILED') {
        toggleElement.checked = false;
        chrome.storage.local.set({ enabled: false });
        updateStatus(false, message.error || 'Capture failed');
    }
});

// Initialize
loadState();
