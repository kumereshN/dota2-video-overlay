/**
 * Fetch Dota 2 item and ability assets from OpenDota API
 * Downloads icons and metadata for hash generation
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '..', 'assets', 'icons');
const DATA_DIR = path.join(__dirname, '..', 'src', 'data');

const OPENDOTA_CDN = 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images';
const OPENDOTA_API = 'https://api.opendota.com/api';

async function ensureDirectories() {
    await fs.mkdir(path.join(ASSETS_DIR, 'items'), { recursive: true });
    await fs.mkdir(path.join(ASSETS_DIR, 'abilities'), { recursive: true });
    await fs.mkdir(DATA_DIR, { recursive: true });
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }
    return response.json();
}

async function downloadImage(url, filepath) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.warn(`Failed to download ${url}: ${response.status}`);
            return false;
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        await fs.writeFile(filepath, buffer);
        return true;
    } catch (error) {
        console.warn(`Error downloading ${url}:`, error.message);
        return false;
    }
}

async function fetchItems() {
    console.log('Fetching items...');
    const items = await fetchJson(`${OPENDOTA_API}/constants/items`);
    const itemsData = [];

    for (const [key, item] of Object.entries(items)) {
        if (!item.img) continue;

        const iconUrl = `https://cdn.cloudflare.steamstatic.com${item.img}`;
        const filename = `${key}.png`;
        const filepath = path.join(ASSETS_DIR, 'items', filename);

        console.log(`  Downloading item: ${key}`);
        const success = await downloadImage(iconUrl, filepath);

        if (success) {
            itemsData.push({
                id: item.id,
                key: key,
                name: item.dname || key,
                type: 'item',
                cost: item.cost || 0,
                description: item.hint?.join(' ') || '',
                attributes: item.attrib || [],
                lore: item.lore || '',
                iconPath: `items/${filename}`
            });
        }
    }

    return itemsData;
}

async function fetchAbilities() {
    console.log('Fetching abilities...');
    const abilities = await fetchJson(`${OPENDOTA_API}/constants/abilities`);
    const heroes = await fetchJson(`${OPENDOTA_API}/constants/heroes`);
    const abilitiesData = [];

    // Build hero name lookup
    const heroLookup = {};
    for (const hero of Object.values(heroes)) {
        heroLookup[hero.id] = hero.localized_name;
    }

    for (const [key, ability] of Object.entries(abilities)) {
        // Skip non-hero abilities and generic abilities
        if (!ability.img || key.startsWith('special_')) continue;

        const iconUrl = `https://cdn.cloudflare.steamstatic.com${ability.img}`;
        const filename = `${key}.png`;
        const filepath = path.join(ASSETS_DIR, 'abilities', filename);

        console.log(`  Downloading ability: ${key}`);
        const success = await downloadImage(iconUrl, filepath);

        if (success) {
            abilitiesData.push({
                id: ability.id,
                key: key,
                name: ability.dname || key,
                type: 'ability',
                description: ability.desc || '',
                behavior: ability.behavior || '',
                damageType: ability.dmg_type || '',
                cooldown: ability.cd || [],
                manaCost: ability.mc || [],
                attributes: ability.attrib || [],
                lore: ability.lore || '',
                iconPath: `abilities/${filename}`
            });
        }
    }

    return abilitiesData;
}

async function main() {
    console.log('Starting Dota 2 asset fetch...\n');

    await ensureDirectories();

    const items = await fetchItems();
    console.log(`\nFetched ${items.length} items\n`);

    const abilities = await fetchAbilities();
    console.log(`\nFetched ${abilities.length} abilities\n`);

    // Save metadata
    const metadata = {
        version: '1.0.0',
        fetchedAt: new Date().toISOString(),
        items,
        abilities
    };

    await fs.writeFile(
        path.join(DATA_DIR, 'assets_metadata.json'),
        JSON.stringify(metadata, null, 2)
    );

    console.log('Asset fetch complete!');
    console.log(`Total items: ${items.length}`);
    console.log(`Total abilities: ${abilities.length}`);
}

main().catch(console.error);
