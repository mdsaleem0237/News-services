import pool from '../src/config/postgres.js';
import { connectMongo } from '../src/config/mongo.js';
import { runIngestion } from '../src/services/ingestionService.js';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
  console.log('Connecting to databases...');
  await connectMongo();

  // Run Postgres migrations first
  try {
    const migrationPath = path.join(__dirname, '..', 'src', 'migrations', 'init.sql');
    console.log(`Running database migrations from: ${migrationPath}`);
    const sql = fs.readFileSync(migrationPath, 'utf8');
    await pool.query(sql);
    console.log('Migrations complete.');
  } catch (err) {
    console.error('Migration failed:', err.message);
  }
  
  try {
    const summary = await runIngestion();
    console.log('Ingestion finished with summary:', JSON.stringify(summary, null, 2));
  } catch (err) {
    console.error('Ingestion script failed:', err);
  } finally {
    console.log('Closing database connections...');
    await pool.end();
    await mongoose.disconnect();
    console.log('Connections closed.');
    process.exit(0);
  }
}

run();
