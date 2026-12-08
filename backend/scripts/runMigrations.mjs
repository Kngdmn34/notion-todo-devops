#!/usr/bin/env node
/**
 * Migration runner — applies SQL migration files to the database on deploy.
 * Safe to run multiple times (all migrations use CREATE TABLE IF NOT EXISTS
 * and ALTER ... ADD COLUMN IF NOT EXISTS).
 */

import { Pool } from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL });

async function main() {
  const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  console.log(`Found ${files.length} migration files`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf-8');
    console.log(`Applying ${file}...`);
    try {
      await pool.query(sql);
      console.log(`  ✓ ${file}`);
    } catch (err) {
      console.error(`  ✗ ${file} failed:`, err);
      process.exit(1);
    }
  }

  await pool.end();
  console.log('All migrations applied successfully');
}

main().catch((err) => {
  console.error('Migration runner failed:', err);
  process.exit(1);
});