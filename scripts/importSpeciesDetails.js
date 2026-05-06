/**
 * Phase 2 — Fetch full details for plants that don't have them yet.
 *
 * Each run processes up to 100 plants (Perenual free tier daily limit).
 * Run this daily until all plants have details_fetched = true.
 *
 * Usage:
 *   npm run import:details
 */

require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const pool = require('../db/client');

const API_KEY     = process.env.PERENUAL_API_KEY;
const BASE_URL    = 'https://perenual.com/api';
const DAILY_LIMIT = 100;
const DELAY_MS    = 2000;

const DATA_DIR = path.join(__dirname, '..', 'data', 'species-details');

// ── Helpers ──────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function toSlug(name) {
  return (name || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function detailFilename(id, commonName) {
  return path.join(DATA_DIR, `${id}-${toSlug(commonName)}.json`);
}

async function fetchDetails(id) {
  const url = `${BASE_URL}/v2/species/details/${id}?key=${API_KEY}`;
  const res  = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function upsertDetails(d) {
  const hardiness = d.hardiness || {};

  await pool.query(
    `INSERT INTO plant_details (
       plant_id,
       cycle, growth_rate, plant_type, dimensions,
       watering, watering_period,
       depth_water_requirement, volume_water_requirement, watering_general_benchmark,
       sunlight, hardiness_min, hardiness_max,
       drought_tolerant, salt_tolerant, tropical, indoor,
       care_level, maintenance, soil, pruning_month, pruning_count,
       seeds, propagation,
       origin, attracts, invasive, thorny, pest_susceptibility,
       flowers, flowering_season, flower_color,
       cones,
       fruits, edible_fruit, fruit_color, harvest_season,
       leaf, leaf_color, edible_leaf,
       cuisine, medicinal, poisonous_to_humans, poisonous_to_pets,
       description,
       updated_at
     ) VALUES (
       $1,
       $2, $3, $4, $5,
       $6, $7,
       $8, $9, $10,
       $11, $12, $13,
       $14, $15, $16, $17,
       $18, $19, $20, $21, $22,
       $23, $24,
       $25, $26, $27, $28, $29,
       $30, $31, $32,
       $33,
       $34, $35, $36, $37,
       $38, $39, $40,
       $41, $42, $43, $44,
       $45,
       NOW()
     )
     ON CONFLICT (plant_id) DO UPDATE SET
       cycle                      = EXCLUDED.cycle,
       growth_rate                = EXCLUDED.growth_rate,
       plant_type                 = EXCLUDED.plant_type,
       dimensions                 = EXCLUDED.dimensions,
       watering                   = EXCLUDED.watering,
       watering_period            = EXCLUDED.watering_period,
       depth_water_requirement    = EXCLUDED.depth_water_requirement,
       volume_water_requirement   = EXCLUDED.volume_water_requirement,
       watering_general_benchmark = EXCLUDED.watering_general_benchmark,
       sunlight                   = EXCLUDED.sunlight,
       hardiness_min              = EXCLUDED.hardiness_min,
       hardiness_max              = EXCLUDED.hardiness_max,
       drought_tolerant           = EXCLUDED.drought_tolerant,
       salt_tolerant              = EXCLUDED.salt_tolerant,
       tropical                   = EXCLUDED.tropical,
       indoor                     = EXCLUDED.indoor,
       care_level                 = EXCLUDED.care_level,
       maintenance                = EXCLUDED.maintenance,
       soil                       = EXCLUDED.soil,
       pruning_month              = EXCLUDED.pruning_month,
       pruning_count              = EXCLUDED.pruning_count,
       seeds                      = EXCLUDED.seeds,
       propagation                = EXCLUDED.propagation,
       origin                     = EXCLUDED.origin,
       attracts                   = EXCLUDED.attracts,
       invasive                   = EXCLUDED.invasive,
       thorny                     = EXCLUDED.thorny,
       pest_susceptibility        = EXCLUDED.pest_susceptibility,
       flowers                    = EXCLUDED.flowers,
       flowering_season           = EXCLUDED.flowering_season,
       flower_color               = EXCLUDED.flower_color,
       cones                      = EXCLUDED.cones,
       fruits                     = EXCLUDED.fruits,
       edible_fruit               = EXCLUDED.edible_fruit,
       fruit_color                = EXCLUDED.fruit_color,
       harvest_season             = EXCLUDED.harvest_season,
       leaf                       = EXCLUDED.leaf,
       leaf_color                 = EXCLUDED.leaf_color,
       edible_leaf                = EXCLUDED.edible_leaf,
       cuisine                    = EXCLUDED.cuisine,
       medicinal                  = EXCLUDED.medicinal,
       poisonous_to_humans        = EXCLUDED.poisonous_to_humans,
       poisonous_to_pets          = EXCLUDED.poisonous_to_pets,
       description                = EXCLUDED.description,
       updated_at                 = NOW()`,
    [
      d.id,                                                        // $1
      d.cycle         || null,                                     // $2
      d.growth_rate   || null,                                     // $3
      d.type          || null,                                     // $4
      d.dimensions    ? JSON.stringify(d.dimensions)    : null,    // $5
      d.watering      || null,                                     // $6
      d.watering_period || null,                                   // $7
      d.depth_water_requirement  ? JSON.stringify(d.depth_water_requirement)  : null, // $8
      d.volume_water_requirement ? JSON.stringify(d.volume_water_requirement) : null, // $9
      d.watering_general_benchmark ? JSON.stringify(d.watering_general_benchmark) : null, // $10
      d.sunlight      || [],                                       // $11
      hardiness.min   ?? null,                                     // $12
      hardiness.max   ?? null,                                     // $13
      d.drought_tolerant ?? null,                                  // $14
      d.salt_tolerant    ?? null,                                  // $15
      d.tropical         ?? null,                                  // $16
      d.indoor           ?? null,                                  // $17
      d.care_level    || null,                                     // $18
      d.maintenance   || null,                                     // $19
      d.soil          || [],                                       // $20
      d.pruning_month || [],                                       // $21
      d.pruning_count ? JSON.stringify(d.pruning_count) : null,   // $22
      d.seeds != null ? Number(d.seeds) : null,                    // $23
      d.propagation   || [],                                       // $24
      d.origin        || [],                                       // $25
      d.attracts      || [],                                       // $26
      d.invasive      ?? null,                                     // $27
      d.thorny        ?? null,                                     // $28
      d.pest_susceptibility || [],                                 // $29
      d.flowers       ?? null,                                     // $30
      d.flowering_season || null,                                  // $31
      d.flower_color  || null,                                     // $32
      d.cones         ?? null,                                     // $33
      d.fruits        ?? null,                                     // $34
      d.edible_fruit  ?? null,                                     // $35
      d.fruit_color   || [],                                       // $36
      d.harvest_season || null,                                    // $37
      d.leaf          ?? null,                                     // $38
      d.leaf_color    || [],                                       // $39
      d.edible_leaf   ?? null,                                     // $40
      d.cuisine       ?? null,                                     // $41
      d.medicinal     ?? null,                                     // $42
      d.poisonous_to_humans != null ? Boolean(d.poisonous_to_humans) : null, // $43
      d.poisonous_to_pets   != null ? Boolean(d.poisonous_to_pets)   : null, // $44
      d.description   || null,                                     // $45
    ]
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  if (!API_KEY) {
    console.error('Missing PERENUAL_API_KEY in .env');
    process.exit(1);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  const { rows: pending } = await pool.query(
    'SELECT id FROM plants WHERE details_fetched = false ORDER BY id LIMIT $1',
    [DAILY_LIMIT]
  );

  if (pending.length === 0) {
    console.log('All plants already have details. Nothing to do.');
    await pool.end();
    return;
  }

  const { rows: [{ count: totalRemaining }] } = await pool.query(
    'SELECT COUNT(*) FROM plants WHERE details_fetched = false'
  );

  console.log(`Fetching details for ${pending.length} plants (${totalRemaining} total remaining).`);

  let successCount = 0;
  let errorCount   = 0;

  for (let i = 0; i < pending.length; i++) {
    const { id } = pending[i];
    const label  = `[${i + 1}/${pending.length}] plant ${id}`;

    try {
      process.stdout.write(`${label} ... `);
      const details = await fetchDetails(id);
      fs.writeFileSync(detailFilename(id, details.common_name), JSON.stringify(details, null, 2));
      await upsertDetails(details);
      await pool.query('UPDATE plants SET details_fetched = true WHERE id = $1', [id]);
      successCount++;
      console.log('ok');
    } catch (err) {
      errorCount++;
      console.log(`FAILED — ${err.message}`);
    }

    if (i < pending.length - 1) await sleep(DELAY_MS);
  }

  const stillRemaining = parseInt(totalRemaining) - successCount;

  console.log(`\nDone. ${successCount} succeeded, ${errorCount} failed.`);
  console.log(`~${stillRemaining} plants still need details — run again tomorrow.`);

  await pool.end();
}

main();
