/**
 * Video Observer Module
 * Detects and monitors video elements on the page
 */

class VideoObserver {
    constructor() {
        this.videos = new Map(); // video element -> metadata
        this.observers = [];
        this.onVideoFound = null;
        this.onVideoRemoved = null;
    }

    /**
     * Start observing for video elements
     */
    start() {
        // Find existing videos
        this.scanForVideos();

        // Watch for new videos being added
        const mutationObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'VIDEO') {
                            this.addVideo(node);
                        } else if (node.querySelectorAll) {
                            const videos = node.querySelectorAll('video');
                            videos.forEach(v => this.addVideo(v));
                        }
                    }
                }
                for (const node of mutation.removedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'VIDEO') {
                            this.removeVideo(node);
                        } else if (node.querySelectorAll) {
                            const videos = node.querySelectorAll('video');
                            videos.forEach(v => this.removeVideo(v));
                        }
                    }
                }
            }
        });

        mutationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        this.observers.push(mutationObserver);
    }

    /**
     * Stop all observers
     */
    stop() {
        for (const observer of this.observers) {
            observer.disconnect();
        }
        this.observers = [];
        this.videos.clear();
    }

    /**
     * Scan document for existing videos
     */
    scanForVideos() {
        const videos = document.querySelectorAll('video');
        videos.forEach(v => this.addVideo(v));
    }

    /**
     * Add a video to tracking
     */
    addVideo(video) {
        if (this.videos.has(video)) return;

        const metadata = {
            element: video,
            rect: null,
            resizeObserver: null
        };

        // Track size changes
        const resizeObserver = new ResizeObserver((entries) => {
            for (const entry of entries) {
                this.updateVideoMetadata(video);
            }
        });
        resizeObserver.observe(video);
        metadata.resizeObserver = resizeObserver;

        this.videos.set(video, metadata);
        this.updateVideoMetadata(video);

        if (this.onVideoFound) {
            this.onVideoFound(video, metadata);
        }
    }

    /**
     * Remove a video from tracking
     */
    removeVideo(video) {
        const metadata = this.videos.get(video);
        if (!metadata) return;

        if (metadata.resizeObserver) {
            metadata.resizeObserver.disconnect();
        }

        this.videos.delete(video);

        if (this.onVideoRemoved) {
            this.onVideoRemoved(video);
        }
    }

    /**
     * Update video metadata (dimensions, position)
     */
    updateVideoMetadata(video) {
        const metadata = this.videos.get(video);
        if (!metadata) return;

        const rect = video.getBoundingClientRect();
        metadata.rect = rect;
        metadata.videoWidth = video.videoWidth;
        metadata.videoHeight = video.videoHeight;
        metadata.displayWidth = rect.width;
        metadata.displayHeight = rect.height;

        // Calculate aspect ratio and scaling
        if (video.videoWidth && video.videoHeight) {
            metadata.aspectRatio = video.videoWidth / video.videoHeight;
            metadata.scaleX = rect.width / video.videoWidth;
            metadata.scaleY = rect.height / video.videoHeight;
        }
    }

    /**
     * Get the primary video (usually the largest one)
     */
    getPrimaryVideo() {
        let largest = null;
        let largestArea = 0;

        for (const [video, metadata] of this.videos) {
            const area = (metadata.rect?.width || 0) * (metadata.rect?.height || 0);
            if (area > largestArea) {
                largestArea = area;
                largest = { video, metadata };
            }
        }

        return largest;
    }

    /**
     * Convert client coordinates to video coordinates
     */
    clientToVideoCoords(video, clientX, clientY) {
        const metadata = this.videos.get(video);
        if (!metadata || !metadata.rect) return null;

        const rect = metadata.rect;

        // Check if point is within video bounds
        if (clientX < rect.left || clientX > rect.right ||
            clientY < rect.top || clientY > rect.bottom) {
            return null;
        }

        // Convert to video-relative coordinates (0-1)
        const relX = (clientX - rect.left) / rect.width;
        const relY = (clientY - rect.top) / rect.height;

        // Convert to actual video pixel coordinates
        const videoX = relX * (metadata.videoWidth || rect.width);
        const videoY = relY * (metadata.videoHeight || rect.height);

        return {
            relX,
            relY,
            videoX: Math.floor(videoX),
            videoY: Math.floor(videoY),
            displayX: clientX - rect.left,
            displayY: clientY - rect.top
        };
    }
}

// Export for use in main.js
window.VideoObserver = VideoObserver;
