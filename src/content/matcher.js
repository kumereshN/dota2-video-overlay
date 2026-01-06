/**
 * Image Matcher Module
 * Implements perceptual hashing and database matching
 */

class ImageMatcher {
    constructor() {
        this.iconDb = null;
        this.hashSize = 16;
        this.matchThreshold = 100; // Max Hamming distance for a match (very high for video testing)
        this.lastMatch = null;
        this.lastMatchTime = 0;
        this.matchDebounce = 100; // ms
        this.lastBestMatch = null; // For debugging
    }

    /**
     * Load the icon database
     * @param {Object} db - Icon database from icon_db.json
     */
    loadDatabase(db) {
        this.iconDb = db;
        this.hashSize = db.hashSize || 16;
        console.log(`Loaded ${db.entries?.length || 0} icons into matcher`);
    }

    /**
     * Compute dHash from grayscale pixel array
     * @param {Uint8Array} pixels - Grayscale pixels (size+1 x size)
     * @param {number} width - Width of the pixel array
     * @param {number} height - Height of the pixel array
     * @returns {string} - Hex hash string
     */
    computeDHash(pixels, width, height) {
        const bits = [];

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width - 1; x++) {
                const left = pixels[y * width + x];
                const right = pixels[y * width + x + 1];
                bits.push(left < right ? 1 : 0);
            }
        }

        // Convert bits to hex
        let hex = '';
        for (let i = 0; i < bits.length; i += 4) {
            const nibble = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | (bits[i + 3] || 0);
            hex += nibble.toString(16);
        }

        return hex;
    }

    /**
     * Compute Block Mean Hash from grayscale pixels
     * @param {Uint8Array} pixels - Grayscale pixels
     * @returns {string} - Hex hash string
     */
    computeBlockMeanHash(pixels) {
        // Calculate mean
        let sum = 0;
        for (let i = 0; i < pixels.length; i++) {
            sum += pixels[i];
        }
        const mean = sum / pixels.length;

        // Create hash
        const bits = [];
        for (let i = 0; i < pixels.length; i++) {
            bits.push(pixels[i] > mean ? 1 : 0);
        }

        // Convert bits to hex
        let hex = '';
        for (let i = 0; i < bits.length; i += 4) {
            const nibble = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | (bits[i + 3] || 0);
            hex += nibble.toString(16);
        }

        return hex;
    }

    /**
     * Calculate Hamming distance between two hex hash strings
     * @param {string} hash1 - First hash
     * @param {string} hash2 - Second hash
     * @returns {number} - Number of differing bits
     */
    hammingDistance(hash1, hash2) {
        if (hash1.length !== hash2.length) {
            return Infinity;
        }

        let distance = 0;
        for (let i = 0; i < hash1.length; i++) {
            const n1 = parseInt(hash1[i], 16);
            const n2 = parseInt(hash2[i], 16);
            const xor = n1 ^ n2;
            // Count bits in XOR result
            distance += (xor & 1) + ((xor >> 1) & 1) + ((xor >> 2) & 1) + ((xor >> 3) & 1);
        }

        return distance;
    }

    /**
     * Find the best match for an image
     * @param {ImageData} imageData - The captured image region
     * @param {FrameCapturer} capturer - Frame capturer for image processing
     * @param {string} regionType - Type of region (inventory, abilities, etc.)
     * @returns {Object|null} - Best matching entry or null
     */
    findMatch(imageData, capturer, regionType) {
        if (!this.iconDb || !this.iconDb.entries) {
            return null;
        }

        // Debounce rapid calls
        const now = performance.now();
        if (now - this.lastMatchTime < this.matchDebounce) {
            return this.lastMatch;
        }
        this.lastMatchTime = now;

        // Determine which type to match based on region
        let matchType = null;
        if (regionType === 'inventory' || regionType === 'backpack' || regionType === 'neutralItem' || regionType === 'tpSlot') {
            matchType = 'item';
        } else if (regionType === 'abilities') {
            matchType = 'ability';
        }

        // Resize to hash size + 1 for dHash
        const resized = capturer.resizeImageData(imageData, this.hashSize + 1, this.hashSize);
        const gray = capturer.toGrayscale(resized);

        // Compute hashes
        const dHash = this.computeDHash(gray, this.hashSize + 1, this.hashSize);

        // Also compute block hash for the exact size
        const blockResized = capturer.resizeImageData(imageData, this.hashSize, this.hashSize);
        const blockGray = capturer.toGrayscale(blockResized);
        const blockHash = this.computeBlockMeanHash(blockGray);

        // Find best match
        let bestMatch = null;
        let bestScore = Infinity;

        for (const entry of this.iconDb.entries) {
            // Filter by type if specified
            if (matchType && entry.type !== matchType) {
                continue;
            }

            // Compare dHash
            const dDistance = this.hammingDistance(dHash, entry.dHash);

            // Compare block hash
            const bDistance = this.hammingDistance(blockHash, entry.blockHash);

            // Use combined score (weighted average)
            const score = (dDistance * 0.6 + bDistance * 0.4);

            if (score < bestScore) {
                bestScore = score;
                bestMatch = entry;
            }
        }

        // Store best match for debugging
        this.lastBestMatch = bestMatch ? { ...bestMatch, score: bestScore } : null;

        // Check if match is good enough
        if (bestScore <= this.matchThreshold) {
            this.lastMatch = {
                ...bestMatch,
                score: bestScore
            };
            return this.lastMatch;
        }

        this.lastMatch = null;
        return null;
    }

    /**
     * Get the last best match (for debugging)
     * @returns {Object|null}
     */
    getLastBestMatch() {
        return this.lastBestMatch;
    }

    /**
     * Set match threshold
     * @param {number} threshold - Maximum Hamming distance for a match
     */
    setThreshold(threshold) {
        this.matchThreshold = threshold;
    }

    /**
     * Clear cached match
     */
    clearCache() {
        this.lastMatch = null;
        this.lastMatchTime = 0;
    }
}

// Export for use in main.js
window.ImageMatcher = ImageMatcher;
