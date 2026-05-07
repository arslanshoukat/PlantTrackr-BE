# PlantTrackr API

A local caching layer between your mobile app and the [Perenual](https://perenual.com) plant API. Bulk-imports plant species into PostgreSQL so your app queries the database instead of hitting Perenual on every request.

---

## Prerequisites

- Node.js 18+
- PostgreSQL (running locally)
- Perenual API key (free tier)

---

## Setup

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**
```bash
cp .env.example .env
```
Fill in your values in `.env`:
```env
PERENUAL_API_KEY=your_api_key_here

DB_HOST=localhost
DB_PORT=5432
DB_NAME=planttrackr_species
DB_USER=postgres
DB_PASSWORD=your_password_here
```

**3. Create the database**

In psql:
```sql
CREATE DATABASE planttrackr_species;
```

**4. Run schema setup**
```bash
npm run db:setup
```

---

## Importing Plant Data

Data is imported in two phases. The Perenual free tier allows **100 API calls per day**.

### Phase 1 — Species list (run once)

Fetches 100 pages × 30 plants = ~3,000 species and stores them in the `plants` table.

```bash
npm run import:list
```

Progress is saved to `.species_list_progress.json`. If the script is interrupted, re-running it resumes from the last completed page.

### Phase 2 — Plant details (run daily)

Fetches full details for up to 100 plants per run and stores them in `plant_details`. At 100 calls/day this takes ~30 days to cover all 3,000 plants.

```bash
npm run import:details
```

Each run picks up exactly where the last one left off using the `details_fetched` flag on each plant row.

### JSON backups

Both scripts also write raw API responses to disk:

```
data/
├── species-list/
│   ├── page-001.json
│   ├── page-002.json
│   └── ...
└── species-details/
    ├── 1-european-fan-palm.json
    ├── 2-bougainvillea.json
    └── ...
```

---

## Running the Server

```bash
npm start
```

Server runs on `http://localhost:3000` (override with `PORT` in `.env`).

---

## API Endpoints

All responses include a `source` field: `"cache"` (served from DB) or `"perenual"` (fetched live and stored).

### `GET /health`
Liveness check.
```json
{ "status": "ok" }
```

---

### `GET /plants`

Returns a paginated list of plant species.

**Query params**

| Param | Default | Description |
|---|---|---|
| `page` | `1` | Page number |
| `per_page` | `30` | Results per page (max 100) |

**Response**
```json
{
  "data": [
    {
      "id": 1,
      "common_name": "European Fan Palm",
      "scientific_name": ["Chamaerops humilis"],
      "other_name": [],
      "family": "Arecaceae",
      "genus": "Chamaerops",
      "default_image_url": "https://...",
      "default_image_thumbnail": "https://..."
    }
  ],
  "page": 1,
  "per_page": 30,
  "total": 3000,
  "source": "cache"
}
```

---

### `GET /plants/:id`

Returns full details for a single plant. If details haven't been imported yet, they are fetched from Perenual, stored, and returned.

**Response**
```json
{
  "id": 1,
  "common_name": "European Fan Palm",
  "scientific_name": ["Chamaerops humilis"],
  "family": "Arecaceae",
  "genus": "Chamaerops",
  "cycle": "Perennial",
  "watering": "Average",
  "sunlight": ["full sun", "part shade"],
  "hardiness_min": "8",
  "hardiness_max": "11",
  "care_level": "Medium",
  "poisonous_to_humans": false,
  "poisonous_to_pets": false,
  "description": "...",
  "source": "cache"
}
```

---

## Project Structure

```
PlantTrackrBE/
├── server.js                    # Express entry point
├── routes/
│   └── plants.js                # GET /plants, GET /plants/:id
├── services/
│   └── perenual.js              # Perenual API calls + DB upserts
├── db/
│   ├── client.js                # pg connection pool
│   ├── schema.sql               # Table definitions
│   └── setup.js                 # Runs schema.sql
├── scripts/
│   ├── importSpeciesList.js     # Phase 1 bulk import
│   └── importSpeciesDetails.js  # Phase 2 bulk import
├── data/                        # JSON backups (gitignored)
└── .env.example
```
