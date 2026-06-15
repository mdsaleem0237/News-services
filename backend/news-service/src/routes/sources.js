import express from 'express';
import pool from '../config/postgres.js';
import { verifyJwt, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Get all sources - public
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT source_id, name, api_provider, base_url, logo_emoji, is_enabled FROM sources ORDER BY source_id ASC');
    // Map backend rows to match what the frontend expects
    res.json(result.rows.map(row => ({
      id: row.source_id,
      name: row.name,
      api_provider: row.api_provider,
      base_url: row.base_url,
      logo_emoji: row.logo_emoji,
      is_enabled: row.is_enabled
    })));
  } catch (err) {
    console.error('Error fetching sources:', err.message);
    res.status(500).json({ error: 'Database error fetching sources' });
  }
});

// Update source status - require role_id >= 2 (Manager/Admin)
router.put('/:id', verifyJwt, requireRole(2), async (req, res) => {
  const { id } = req.params;
  const { is_enabled } = req.body;

  if (is_enabled === undefined) {
    return res.status(400).json({ error: 'Missing is_enabled parameter in body' });
  }

  try {
    const result = await pool.query(
      'UPDATE sources SET is_enabled = $1 WHERE source_id = $2 RETURNING *',
      [is_enabled, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Source not found' });
    }

    const updated = result.rows[0];
    res.json({
      id: updated.source_id,
      name: updated.name,
      api_provider: updated.api_provider,
      is_enabled: updated.is_enabled
    });
  } catch (err) {
    console.error('Error updating source:', err.message);
    res.status(500).json({ error: 'Database error updating source' });
  }
});

export default router;
