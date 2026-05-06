require('dotenv').config();
const express = require('express');
const plants  = require('./routes/plants');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/plants', plants);

app.listen(PORT, () => {
  console.log(`PlantTrackr API running on http://localhost:${PORT}`);
});
