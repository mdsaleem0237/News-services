import express from 'express';
import pool from '../config/postgres.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT category_id as id, name, slug, description FROM categories ORDER BY category_id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching categories:', err.message);
    res.status(500).json({ error: 'Database error fetching categories' });
  }
});

export default router;
