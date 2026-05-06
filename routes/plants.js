const express  = require('express');
const router   = express.Router();
const pool     = require('../db/client');
const perenual = require('../services/perenual');

// ── GET /plants?page=1&per_page=30 ───────────────────────────────────────────

router.get('/', async (req, res) => {
  const page    = Math.max(1, parseInt(req.query.page)     || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.per_page) || 30));
  const offset  = (page - 1) * perPage;

  try {
    const { rows } = await pool.query(
      `SELECT id, common_name, scientific_name, other_name, family, genus,
              default_image_url, default_image_thumbnail
       FROM plants
       ORDER BY id
       LIMIT $1 OFFSET $2`,
      [perPage, offset]
    );

    if (rows.length > 0) {
      const { rows: [{ count }] } = await pool.query('SELECT COUNT(*) FROM plants');
      return res.json({
        data:     rows,
        page,
        per_page: perPage,
        total:    parseInt(count),
        source:   'cache',
      });
    }

    // DB empty or beyond imported range — fall back to Perenual
    const data   = await perenual.fetchPage(page);
    const plants = data.data || [];
    if (plants.length > 0) await perenual.upsertPlants(plants);

    return res.json({
      data:     plants,
      page,
      per_page: perPage,
      total:    data.total || plants.length,
      source:   'perenual',
    });
  } catch (err) {
    console.error('[GET /plants]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ── GET /plants/:id ──────────────────────────────────────────────────────────

router.get('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid plant id' });

  try {
    const { rows } = await pool.query(
      `SELECT
         p.id, p.common_name, p.scientific_name, p.other_name,
         p.family, p.genus, p.default_image_url, p.default_image_thumbnail,
         p.details_fetched,
         pd.cycle, pd.growth_rate, pd.plant_type, pd.dimensions,
         pd.watering, pd.watering_period,
         pd.depth_water_requirement, pd.volume_water_requirement, pd.watering_general_benchmark,
         pd.sunlight, pd.hardiness_min, pd.hardiness_max,
         pd.drought_tolerant, pd.salt_tolerant, pd.tropical, pd.indoor,
         pd.care_level, pd.maintenance, pd.soil, pd.pruning_month, pd.pruning_count,
         pd.seeds, pd.propagation,
         pd.origin, pd.attracts, pd.invasive, pd.thorny, pd.pest_susceptibility,
         pd.flowers, pd.flowering_season, pd.flower_color, pd.cones,
         pd.fruits, pd.edible_fruit, pd.fruit_color, pd.harvest_season,
         pd.leaf, pd.leaf_color, pd.edible_leaf,
         pd.cuisine, pd.medicinal, pd.poisonous_to_humans, pd.poisonous_to_pets,
         pd.description
       FROM plants p
       LEFT JOIN plant_details pd ON pd.plant_id = p.id
       WHERE p.id = $1`,
      [id]
    );

    // Found in DB and details already fetched
    if (rows.length > 0 && rows[0].details_fetched) {
      const { details_fetched, ...plant } = rows[0];
      return res.json({ ...plant, source: 'cache' });
    }

    // Cache miss — fetch from Perenual
    const details = await perenual.fetchDetails(id);

    if (rows.length === 0) {
      // Plant not in plants table at all — store basic info first
      await perenual.upsertPlants([details]);
    }
    await perenual.upsertDetails(details);
    await pool.query('UPDATE plants SET details_fetched = true WHERE id = $1', [id]);

    return res.json({ ...details, source: 'perenual' });
  } catch (err) {
    console.error(`[GET /plants/${id}]`, err.message);
    if (err.message.includes('HTTP 404')) {
      return res.status(404).json({ error: 'Plant not found' });
    }
    res.status(502).json({ error: err.message });
  }
});

module.exports = router;
