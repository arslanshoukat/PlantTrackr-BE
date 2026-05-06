CREATE TABLE IF NOT EXISTS plants (
  id                      INTEGER PRIMARY KEY,
  common_name             TEXT,
  scientific_name         TEXT[],
  other_name              TEXT[],
  family                  TEXT,
  genus                   TEXT,
  default_image_url       TEXT,
  default_image_thumbnail TEXT,
  details_fetched         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS plant_details (
  plant_id                    INTEGER PRIMARY KEY REFERENCES plants(id) ON DELETE CASCADE,

  -- Growth
  cycle                       TEXT,
  growth_rate                 TEXT,
  plant_type                  TEXT,
  dimensions                  JSONB,

  -- Watering
  watering                    TEXT,
  watering_period             TEXT,
  depth_water_requirement     JSONB,
  volume_water_requirement    JSONB,
  watering_general_benchmark  JSONB,

  -- Light & environment
  sunlight                    TEXT[],
  hardiness_min               TEXT,
  hardiness_max               TEXT,
  drought_tolerant            BOOLEAN,
  salt_tolerant               BOOLEAN,
  tropical                    BOOLEAN,
  indoor                      BOOLEAN,

  -- Care
  care_level                  TEXT,
  maintenance                 TEXT,
  soil                        TEXT[],
  pruning_month               TEXT[],
  pruning_count               JSONB,
  seeds                       INTEGER,
  propagation                 TEXT[],

  -- Origin & ecology
  origin                      TEXT[],
  attracts                    TEXT[],
  invasive                    BOOLEAN,
  thorny                      BOOLEAN,
  pest_susceptibility         TEXT[],

  -- Flowers / fruits / leaves
  flowers                     BOOLEAN,
  flowering_season            TEXT,
  flower_color                TEXT,
  cones                       BOOLEAN,
  fruits                      BOOLEAN,
  edible_fruit                BOOLEAN,
  fruit_color                 TEXT[],
  harvest_season              TEXT,
  leaf                        BOOLEAN,
  leaf_color                  TEXT[],
  edible_leaf                 BOOLEAN,

  -- Use & safety
  cuisine                     BOOLEAN,
  medicinal                   BOOLEAN,
  poisonous_to_humans         BOOLEAN,
  poisonous_to_pets           BOOLEAN,

  -- Misc
  description                 TEXT,

  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
