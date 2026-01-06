/**
 * Frame Capturer Module
 * Captures video frames using tab capture stream to bypass CORS restrictions
 */

class FrameCapturer {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.tabCaptureVideo = null;
        this.tabCaptureStream = null;
        this.lastCaptureTime = 0;
        this.minCaptureInterval = 50; // ms between captures (20 fps max)
        this.isStreamReady = false;
        this.debugCanvas = null; // For visualizing captures
    }

    /**
     * Initialize the offscreen canvas
     */
    init() {
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }

    /**
     * Set up tab capture stream for frame grabbing
     * @param {MediaStream} stream - The tab capture stream
     */
    setTabCaptureStream(stream) {
        // Clean up existing stream
        this.stopTabCapture();

        this.tabCaptureStream = stream;

        // Create hidden video element to play the stream
        this.tabCaptureVideo = document.createElement('video');
        this.tabCaptureVideo.srcObject = stream;
        this.tabCaptureVideo.muted = true;
        this.tabCaptureVideo.playsInline = true;
        this.tabCaptureVideo.style.position = 'fixed';
        this.tabCaptureVideo.style.top = '-9999px';
        this.tabCaptureVideo.style.left = '-9999px';
        this.tabCaptureVideo.style.width = '1px';
        this.tabCaptureVideo.style.height = '1px';
        this.tabCaptureVideo.style.opacity = '0';
        this.tabCaptureVideo.style.pointerEvents = 'none';
        document.body.appendChild(this.tabCaptureVideo);

        // Start playing
        this.tabCaptureVideo.play().then(() => {
            this.isStreamReady = true;
            console.log('[Dota2 Overlay] Tab capture stream ready');
        }).catch(err => {
            console.error('[Dota2 Overlay] Failed to play tab capture:', err);
        });

        // Handle stream ending
        stream.getTracks().forEach(track => {
            track.onended = () => {
                console.log('[Dota2 Overlay] Tab capture stream ended');
                this.isStreamReady = false;
            };
        });
    }

    /**
     * Stop tab capture
     */
    stopTabCapture() {
        if (this.tabCaptureStream) {
            this.tabCaptureStream.getTracks().forEach(track => track.stop());
            this.tabCaptureStream = null;
        }

        if (this.tabCaptureVideo) {
            this.tabCaptureVideo.srcObject = null;
            this.tabCaptureVideo.remove();
            this.tabCaptureVideo = null;
        }

        this.isStreamReady = false;
    }

    /**
     * Check if tab capture is ready
     * @returns {boolean}
     */
    isReady() {
        return this.isStreamReady && this.tabCaptureVideo && this.tabCaptureVideo.readyState >= 2;
    }

    /**
     * Capture a region from the tab at the video element's position
     * @param {HTMLVideoElement} originalVideo - The original video element (for positioning)
     * @param {number} relX - Relative X position within video (0-1)
     * @param {number} relY - Relative Y position within video (0-1)
     * @param {number} width - Width of region to capture
     * @param {number} height - Height of region to capture
     * @param {number} clientX - Mouse client X position (optional, for direct mapping)
     * @param {number} clientY - Mouse client Y position (optional, for direct mapping)
     * @returns {ImageData|null} - The captured pixel data
     */
    captureRegion(originalVideo, relX, relY, width, height, clientX, clientY) {
        // Throttle captures
        const now = performance.now();
        if (now - this.lastCaptureTime < this.minCaptureInterval) {
            return null;
        }
        this.lastCaptureTime = now;

        // Check if tab capture is ready
        if (!this.isReady()) {
            return null;
        }

        try {
            // Get tab capture video dimensions
            const captureWidth = this.tabCaptureVideo.videoWidth;
            const captureHeight = this.tabCaptureVideo.videoHeight;

            if (!captureWidth || !captureHeight) {
                return null;
            }

            // Use direct mouse position if provided, otherwise calculate from relX/relY
            let pageX, pageY;
            if (clientX !== undefined && clientY !== undefined) {
                pageX = clientX;
                pageY = clientY;
            } else {
                const videoRect = originalVideo.getBoundingClientRect();
                pageX = videoRect.left + relX * videoRect.width;
                pageY = videoRect.top + relY * videoRect.height;
            }

            // The tab capture captures the visible viewport
            // Scale from viewport coordinates to capture coordinates
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const scaleX = captureWidth / viewportWidth;
            const scaleY = captureHeight / viewportHeight;

            // Scale to capture coordinates
            const tabX = pageX * scaleX;
            const tabY = pageY * scaleY;

            // Scale the capture size
            const scaledWidth = width * scaleX;
            const scaledHeight = height * scaleY;

            // Ensure canvas is sized for the capture
            if (this.canvas.width !== captureWidth || this.canvas.height !== captureHeight) {
                this.canvas.width = captureWidth;
                this.canvas.height = captureHeight;
            }

            // Draw the current tab capture frame
            this.ctx.drawImage(this.tabCaptureVideo, 0, 0);

            // Calculate capture bounds with clamping
            const x = Math.max(0, Math.min(tabX - scaledWidth / 2, captureWidth - scaledWidth));
            const y = Math.max(0, Math.min(tabY - scaledHeight / 2, captureHeight - scaledHeight));
            const w = Math.min(scaledWidth, captureWidth - x);
            const h = Math.min(scaledHeight, captureHeight - y);

            if (w <= 0 || h <= 0) return null;

            // Extract the region
            const imageData = this.ctx.getImageData(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));

            // Debug: show what we captured
            this.showDebugCapture(imageData, x, y);

            return imageData;
        } catch (error) {
            console.warn('[Dota2 Overlay] Frame capture failed:', error.message);
            return null;
        }
    }

    /**
     * Show debug visualization (disabled for production)
     */
    showDebugCapture(imageData, x, y) {
        // Debug visualization disabled for production
        // To re-enable, uncomment the code below
        return;
    }

    /**
     * Capture at HUD-relative position
     * @param {HTMLVideoElement} video - The video element (for positioning reference)
     * @param {number} relX - Relative X position (0-1)
     * @param {number} relY - Relative Y position (0-1)
     * @param {Object} hudLayout - HUD layout configuration
     * @param {number} clientX - Mouse client X position
     * @param {number} clientY - Mouse client Y position
     * @returns {Object|null} - Captured region info with type
     */
    captureAtHudPosition(video, relX, relY, hudLayout, clientX, clientY) {
        const captureSize = hudLayout.iconCaptureSize || { width: 64, height: 64 };

        // Check which HUD region we're in
        for (const [regionName, region] of Object.entries(hudLayout.regions)) {
            const bounds = region.bounds;
            if (relX >= bounds.x && relX <= bounds.x + bounds.width &&
                relY >= bounds.y && relY <= bounds.y + bounds.height) {

                // Get the video's displayed size to scale capture appropriately
                const videoRect = video.getBoundingClientRect();
                const baseWidth = hudLayout.baseResolution?.width || 1920;
                const scale = videoRect.width / baseWidth;
                const scaledWidth = Math.round(captureSize.width * scale);
                const scaledHeight = Math.round(captureSize.height * scale);

                // Pass client coordinates directly for accurate capture positioning
                const imageData = this.captureRegion(
                    video, relX, relY, scaledWidth, scaledHeight, clientX, clientY
                );

                if (imageData) {
                    return {
                        imageData,
                        regionType: regionName,
                        relX,
                        relY
                    };
                }
            }
        }

        return null;
    }

    /**
     * Resize ImageData to a target size (for hashing)
     * @param {ImageData} imageData - Source image data
     * @param {number} targetWidth - Target width
     * @param {number} targetHeight - Target height
     * @returns {ImageData} - Resized image data
     */
    resizeImageData(imageData, targetWidth, targetHeight) {
        // Create temporary canvases for resizing
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = imageData.width;
        srcCanvas.height = imageData.height;
        const srcCtx = srcCanvas.getContext('2d');
        srcCtx.putImageData(imageData, 0, 0);

        const dstCanvas = document.createElement('canvas');
        dstCanvas.width = targetWidth;
        dstCanvas.height = targetHeight;
        const dstCtx = dstCanvas.getContext('2d');

        // Use bilinear interpolation for smoother resizing
        dstCtx.imageSmoothingEnabled = true;
        dstCtx.imageSmoothingQuality = 'medium';
        dstCtx.drawImage(srcCanvas, 0, 0, targetWidth, targetHeight);

        return dstCtx.getImageData(0, 0, targetWidth, targetHeight);
    }

    /**
     * Convert ImageData to grayscale
     * @param {ImageData} imageData - Source image data
     * @returns {Uint8Array} - Grayscale pixel values
     */
    toGrayscale(imageData) {
        const data = imageData.data;
        const gray = new Uint8Array(imageData.width * imageData.height);

        for (let i = 0, j = 0; i < data.length; i += 4, j++) {
            // ITU-R BT.601 luma coefficients
            gray[j] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        }

        return gray;
    }

    /**
     * Cleanup resources
     */
    destroy() {
        this.stopTabCapture();
        this.canvas = null;
        this.ctx = null;
    }
}

// Export for use in main.js
window.FrameCapturer = FrameCapturer;
