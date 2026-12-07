import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveSecrets } from '../config/secrets';

async function runSeed(): Promise<void> {
  await resolveSecrets();
  const { pool } = await import('./pool');

  const seedFile = path.resolve(process.cwd(), 'db', 'seed.sql');
  const sql = await fs.readFile(seedFile, 'utf8');
  await pool.query(sql);
  console.log('Database seed applied successfully.');
  await pool.end();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});