import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool, closePool } from '../server/config/database.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runSeed() {
  const pool = getPool();
  const sql = await readFile(join(__dirname, 'seed.sql'), 'utf8');

  try {
    await pool.query(sql);
    console.log('Seed completed successfully.');
  } finally {
    await closePool();
  }
}

runSeed().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exit(1);
});
