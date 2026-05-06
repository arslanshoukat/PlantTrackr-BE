require('dotenv').config();
const pool = require('../db/client');

const API_KEY  = process.env.PERENUAL_API_KEY;
const BASE_URL = 'https://perenual.com/api';

// ── API calls ─────────────────────────────────────────────────────────────────

async function fetchPage(page) {
  const url = `${BASE_URL}/v2/species-list?key=${API_KEY}&page=${page}`;
  const res  = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Perenual HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchDetails(id) {
  const url = `${BASE_URL}/v2/species/details/${id}?key=${API_KEY}`;
  const res  = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Perenual HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

// ── DB upserts ────────────────────────────────────────────────────────────────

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
        plant.common_name     || null,
        plant.scientific_name || [],
        plant.other_name      || [],
        plant.family          || null,
        plant.genus           || null,
        img.original_url      || img.regular_url || null,
        img.thumbnail         || null,
      ]
    );
  }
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
      d.id,
      d.cycle           || null,
      d.growth_rate     || null,
      d.type            || null,
      d.dimensions      ? JSON.stringify(d.dimensions)      : null,
      d.watering        || null,
      d.watering_period || null,
      d.depth_water_requirement    ? JSON.stringify(d.depth_water_requirement)    : null,
      d.volume_water_requirement   ? JSON.stringify(d.volume_water_requirement)   : null,
      d.watering_general_benchmark ? JSON.stringify(d.watering_general_benchmark) : null,
      d.sunlight        || [],
      hardiness.min     ?? null,
      hardiness.max     ?? null,
      d.drought_tolerant ?? null,
      d.salt_tolerant    ?? null,
      d.tropical         ?? null,
      d.indoor           ?? null,
      d.care_level      || null,
      d.maintenance     || null,
      d.soil            || [],
      d.pruning_month   || [],
      d.pruning_count   ? JSON.stringify(d.pruning_count) : null,
      d.seeds != null   ? Number(d.seeds) : null,
      d.propagation     || [],
      d.origin          || [],
      d.attracts        || [],
      d.invasive        ?? null,
      d.thorny          ?? null,
      d.pest_susceptibility || [],
      d.flowers         ?? null,
      d.flowering_season || null,
      d.flower_color    || null,
      d.cones           ?? null,
      d.fruits          ?? null,
      d.edible_fruit    ?? null,
      d.fruit_color     || [],
      d.harvest_season  || null,
      d.leaf            ?? null,
      d.leaf_color      || [],
      d.edible_leaf     ?? null,
      d.cuisine         ?? null,
      d.medicinal       ?? null,
      d.poisonous_to_humans != null ? Boolean(d.poisonous_to_humans) : null,
      d.poisonous_to_pets   != null ? Boolean(d.poisonous_to_pets)   : null,
      d.description     || null,
    ]
  );
}

module.exports = { fetchPage, fetchDetails, upsertPlants, upsertDetails };
