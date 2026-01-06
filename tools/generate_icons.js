/**
 * Generate placeholder extension icons
 * Creates simple colored squares with "D2" text
 */

import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '..', 'assets');

const sizes = [16, 48, 128];
const bgColor = { r: 194, g: 60, b: 42 }; // Dota 2 red

async function generateIcon(size) {
    // Create a simple colored square
    const svg = `
        <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
            <rect width="${size}" height="${size}" rx="${Math.round(size * 0.125)}" fill="rgb(${bgColor.r}, ${bgColor.g}, ${bgColor.b})"/>
            <text
                x="50%"
                y="55%"
                font-family="Arial, sans-serif"
                font-size="${Math.round(size * 0.5)}"
                font-weight="bold"
                fill="white"
                text-anchor="middle"
                dominant-baseline="middle"
            >D2</text>
        </svg>
    `;

    const outputPath = path.join(ASSETS_DIR, `icon${size}.png`);

    await sharp(Buffer.from(svg))
        .png()
        .toFile(outputPath);

    console.log(`Generated: icon${size}.png`);
}

async function main() {
    await fs.mkdir(ASSETS_DIR, { recursive: true });

    for (const size of sizes) {
        await generateIcon(size);
    }

    console.log('Icon generation complete!');
}

main().catch(console.error);
