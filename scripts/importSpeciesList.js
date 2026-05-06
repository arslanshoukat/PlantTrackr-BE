/**
 * Phase 1 — Import species list from Perenual (up to 100 pages, 30 plants each).
 *
 * Progress is saved to .species_list_progress.json so the script can resume
 * if interrupted. Delete that file to restart from page 1.
 *
 * Usage:
 *   npm run import:list
 */

require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const pool = require('../db/client');

const API_KEY     = process.env.PERENUAL_API_KEY;
const BASE_URL    = 'https://perenual.com/api';
const TOTAL_PAGES = 100;
const DELAY_MS    = 2000; // ms between requests — be polite to the API

const PROGRESS_FILE = path.join(__dirname, '..', '.species_list_progress.json');
const DATA_DIR      = path.join(__dirname, '..', 'data', 'species-list');

// ── Helpers ──────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function loadProgress() {
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
  } catch {
    return { lastCompletedPage: 0 };
  }
}

function saveProgress(page) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify({ lastCompletedPage: page }, null, 2));
}

async function fetchPage(page) {
  const url = `${BASE_URL}/v2/species-list?key=${API_KEY}&page=${page}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function upsertPlants(plants) {
  for (const plant of plants) {
    const img = plant.default_image || {};
    await pool.query(
      `INSERT INTO plants
         (id, common_name, scientific_name, other_name, family, genus,
          default_image_url, default_image_thumbnail)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         common_name             = EXCLUDED.common_name,
         scientific_name         = EXCLUDED.scientific_name,
         other_name              = EXCLUDED.other_name,
         family                  = EXCLUDED.family,
         genus                   = EXCLUDED.genus,
         default_image_url       = EXCLUDED.default_image_url,
         default_image_thumbnail = EXCLUDED.default_image_thumbnail`,
      [
        plant.id,
        plant.common_name   || null,
        plant.scientific_name || [],
        plant.other_name    || [],
        plant.family        || null,
        plant.genus         || null,
        img.original_url    || img.regular_url || null,
        img.thumbnail       || null,
      ]
    );
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  if (!API_KEY) {
    console.error('Missing PERENUAL_API_KEY in .env');
    process.exit(1);
  }

  const progress  = loadProgress();
  const startPage = progress.lastCompletedPage + 1;

  if (startPage > TOTAL_PAGES) {
    console.log('All 100 pages already imported. Delete .species_list_progress.json to re-run.');
    await pool.end();
    return;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log(`Starting from page ${startPage}/${TOTAL_PAGES}`);

  let totalInserted = 0;

  for (let page = startPage; page <= TOTAL_PAGES; page++) {
    try {
      process.stdout.write(`Page ${page}/${TOTAL_PAGES} ... `);

      const data   = await fetchPage(page);
      const plants = data.data || [];

      if (plants.length === 0) {
        console.log('no results, stopping early.');
        break;
      }

      const pageFile = path.join(DATA_DIR, `page-${String(page).padStart(3, '0')}.json`);
      fs.writeFileSync(pageFile, JSON.stringify(data, null, 2));

      await upsertPlants(plants);
      saveProgress(page);

      totalInserted += plants.length;
      console.log(`${plants.length} plants upserted (total so far: ${totalInserted})`);

      if (page < TOTAL_PAGES) await sleep(DELAY_MS);
    } catch (err) {
      console.error(`\nFailed on page ${page}: ${err.message}`);
      console.error('Progress saved. Re-run to resume from this page.');
      await pool.end();
      process.exit(1);
    }
  }

  console.log(`\nDone. ${totalInserted} plants imported across ${TOTAL_PAGES - startPage + 1} pages.`);
  await pool.end();
}

main();
