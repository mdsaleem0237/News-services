import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import dotenv from 'dotenv';

import pool from './config/postgres.js';
import { connectMongo } from './config/mongo.js';
import { verifyJwt } from './middleware/auth.js';
import { runIngestion } from './services/ingestionService.js';

// Route imports
import categoriesRouter from './routes/categories.js';
import sourcesRouter from './routes/sources.js';
import feedRouter from './routes/feed.js';
import articleRouter from './routes/article.js';
import searchRouter from './routes/search.js';
import readingActivityRouter from './routes/readingActivity.js';
import ingestRouter from './routes/ingest.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5001;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(verifyJwt); // Apply JWT parsing globally

// Mount Routes
app.use('/api/news/categories', categoriesRouter);
app.use('/api/news/sources', sourcesRouter);
app.use('/api/news/feed', feedRouter);
app.use('/api/news/article', articleRouter);
app.use('/api/news/search', searchRouter);
app.use('/api/reading-activity', readingActivityRouter);
app.use('/api/news/ingest', ingestRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'news-service' });
});

// Run Postgres Migration SQL
async function runPostgresMigrations() {
  try {
    const migrationPath = path.join(__dirname, 'migrations', 'init.sql');
    console.log(`Reading migration SQL from: ${migrationPath}`);
    const sql = fs.readFileSync(migrationPath, 'utf8');
    await pool.query(sql);
    console.log('Postgres migration tables initialized successfully.');
  } catch (err) {
    console.error('Error running Postgres migrations:', err.message);
  }
}

// Start Server Wrapper
async function startServer() {
  // 1. Connect MongoDB
  await connectMongo();

  // 2. Run Postgres Migrations
  await runPostgresMigrations();

  // 3. Setup Ingestion Cron
  const cronSchedule = process.env.INGEST_CRON_SCHEDULE || '*/30 * * * *';
  console.log(`Scheduling news ingestion cron job with schedule: "${cronSchedule}"`);
  cron.schedule(cronSchedule, async () => {
    console.log('Cron triggered: Starting scheduled news ingestion...');
    try {
      await runIngestion();
    } catch (err) {
      console.error('Scheduled ingestion failed:', err.message);
    }
  });

  // 4. Ingest on Startup if enabled
  if (process.env.INGEST_ON_STARTUP === 'true') {
    console.log('Ingest-on-startup enabled. Triggering immediate ingestion...');
    runIngestion().catch(err => console.error('Startup ingestion failed:', err.message));
  }

  // 5. Listen
  app.listen(PORT, () => {
    console.log(`News service server running on port ${PORT}`);
  });
}

startServer();
