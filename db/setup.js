const fs   = require('fs');
const path = require('path');
const pool = require('./client');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database schema created successfully.');
  await pool.end();
}

main().catch(err => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
