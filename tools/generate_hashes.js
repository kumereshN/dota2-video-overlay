/**
 * Generate perceptual hashes for Dota 2 icon database
 * Uses dHash (difference hash) algorithm for fast matching
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '..', 'assets', 'icons');
const DATA_DIR = path.join(__dirname, '..', 'src', 'data');

// Hash configuration
const HASH_SIZE = 16; // 16x16 grid = 256 bit hash (actually 16x15 = 240 comparisons)

/**
 * Compute dHash (difference hash) for an image
 * Creates a hash based on gradient differences between adjacent pixels
 * @param {string} imagePath - Path to image file
 * @returns {Promise<string>} - Hex string hash
 */
async function computeDHash(imagePath) {
    try {
        // Load image, convert to grayscale, resize to HASH_SIZE+1 x HASH_SIZE
        const pixels = await sharp(imagePath)
            .grayscale()
            .resize(HASH_SIZE + 1, HASH_SIZE, { fit: 'fill' })
            .raw()
            .toBuffer();

        // Compute differences: compare each pixel to the one on its right
        const bits = [];
        for (let y = 0; y < HASH_SIZE; y++) {
            for (let x = 0; x < HASH_SIZE; x++) {
                const leftPixel = pixels[y * (HASH_SIZE + 1) + x];
                const rightPixel = pixels[y * (HASH_SIZE + 1) + x + 1];
                bits.push(leftPixel < rightPixel ? 1 : 0);
            }
        }

        // Convert bits to hex string
        let hex = '';
        for (let i = 0; i < bits.length; i += 4) {
            const nibble = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3];
            hex += nibble.toString(16);
        }

        return hex;
    } catch (error) {
        console.warn(`Error processing ${imagePath}:`, error.message);
        return null;
    }
}

/**
 * Also compute a Block Mean Hash for better matching under different conditions
 * @param {string} imagePath - Path to image file
 * @returns {Promise<string>} - Hex string hash
 */
async function computeBlockMeanHash(imagePath) {
    try {
        const size = HASH_SIZE;
        const pixels = await sharp(imagePath)
            .grayscale()
            .resize(size, size, { fit: 'fill' })
            .raw()
            .toBuffer();

        // Calculate mean
        let sum = 0;
        for (let i = 0; i < pixels.length; i++) {
            sum += pixels[i];
        }
        const mean = sum / pixels.length;

        // Create hash based on whether each pixel is above or below mean
        const bits = [];
        for (let i = 0; i < pixels.length; i++) {
            bits.push(pixels[i] > mean ? 1 : 0);
        }

        // Convert bits to hex string
        let hex = '';
        for (let i = 0; i < bits.length; i += 4) {
            const nibble = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3];
            hex += nibble.toString(16);
        }

        return hex;
    } catch (error) {
        console.warn(`Error processing ${imagePath}:`, error.message);
        return null;
    }
}

async function processDirectory(dirPath, type) {
    const entries = [];

    try {
        const files = await fs.readdir(dirPath);

        for (const file of files) {
            if (!file.endsWith('.png')) continue;

            const filePath = path.join(dirPath, file);
            console.log(`  Processing: ${file}`);

            const dHash = await computeDHash(filePath);
            const blockHash = await computeBlockMeanHash(filePath);

            if (dHash && blockHash) {
                entries.push({
                    key: path.basename(file, '.png'),
                    type,
                    dHash,
                    blockHash,
                    iconPath: `${type}s/${file}`
                });
            }
        }
    } catch (error) {
        console.warn(`Error reading directory ${dirPath}:`, error.message);
    }

    return entries;
}

async function main() {
    console.log('Generating icon hash database...\n');

    // Load metadata
    let metadata;
    try {
        const metadataPath = path.join(DATA_DIR, 'assets_metadata.json');
        metadata = JSON.parse(await fs.readFile(metadataPath, 'utf-8'));
    } catch (error) {
        console.error('Error: Run fetch_assets.js first to download assets');
        process.exit(1);
    }

    // Build lookup maps from metadata
    const itemsLookup = {};
    for (const item of metadata.items) {
        itemsLookup[item.key] = item;
    }

    const abilitiesLookup = {};
    for (const ability of metadata.abilities) {
        abilitiesLookup[ability.key] = ability;
    }

    // Process items
    console.log('Processing items...');
    const itemHashes = await processDirectory(path.join(ASSETS_DIR, 'items'), 'item');

    // Process abilities
    console.log('\nProcessing abilities...');
    const abilityHashes = await processDirectory(path.join(ASSETS_DIR, 'abilities'), 'ability');

    // Merge hash data with metadata
    const iconDb = {
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
        hashSize: HASH_SIZE,
        entries: []
    };

    for (const hash of itemHashes) {
        const meta = itemsLookup[hash.key];
        if (meta) {
            iconDb.entries.push({
                ...hash,
                name: meta.name,
                description: meta.description,
                cost: meta.cost,
                attributes: meta.attributes,
                lore: meta.lore
            });
        }
    }

    for (const hash of abilityHashes) {
        const meta = abilitiesLookup[hash.key];
        if (meta) {
            iconDb.entries.push({
                ...hash,
                name: meta.name,
                description: meta.description,
                cooldown: meta.cooldown,
                manaCost: meta.manaCost,
                damageType: meta.damageType,
                attributes: meta.attributes,
                lore: meta.lore
            });
        }
    }

    // Write database
    await fs.writeFile(
        path.join(DATA_DIR, 'icon_db.json'),
        JSON.stringify(iconDb, null, 2)
    );

    console.log('\nHash generation complete!');
    console.log(`Total entries: ${iconDb.entries.length}`);
    console.log(`Output: src/data/icon_db.json`);
}

main().catch(console.error);
