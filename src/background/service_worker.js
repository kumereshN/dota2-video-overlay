/**
 * Background Service Worker for Dota 2 Video Overlay
 * Handles extension lifecycle and data loading
 */

// Initialize default state on install
chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === 'install') {
        await chrome.storage.local.set({
            enabled: false,
            matchThreshold: 10, // Hamming distance threshold
            debugMode: false
        });
        console.log('Dota 2 Video Overlay installed');
    }
});

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_ICON_DB') {
        // Fetch and return the icon database
        fetchIconDatabase()
            .then(data => sendResponse({ success: true, data }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // Keep channel open for async response
    }

    if (message.type === 'GET_HUD_LAYOUT') {
        fetchHudLayout()
            .then(data => sendResponse({ success: true, data }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }

    if (message.type === 'LOG_MATCH') {
        // Debug logging for matches
        console.log('Match found:', message.match);
        sendResponse({ success: true });
    }
});

async function fetchIconDatabase() {
    const url = chrome.runtime.getURL('src/data/icon_db.json');
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('Failed to load icon database');
    }
    return response.json();
}

async function fetchHudLayout() {
    const url = chrome.runtime.getURL('src/data/hud_layout.json');
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('Failed to load HUD layout');
    }
    return response.json();
}

// Handle tab updates for potential script injection
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
        const isSupported = tab.url.includes('youtube.com') || tab.url.includes('twitch.tv');
        if (isSupported) {
            // Content script should already be injected via manifest
            console.log('Supported site detected:', tab.url);
        }
    }
});
