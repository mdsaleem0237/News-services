import express from 'express';
import { verifyJwt, requireRole } from '../middleware/auth.js';
import { runIngestion } from '../services/ingestionService.js';

const router = express.Router();

router.post('/run', verifyJwt, requireRole(2), async (req, res) => {
  try {
    const summary = await runIngestion();
    res.json(summary);
  } catch (err) {
    console.error('Ingestion manual trigger error:', err.message);
    res.status(500).json({ error: 'Ingestion pipeline execution failure' });
  }
});

export default router;
