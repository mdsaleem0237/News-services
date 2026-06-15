import express from 'express';
import { searchSemantic } from '../services/vectorSearchService.js';
import { verifyJwt } from '../middleware/auth.js';

const router = express.Router();

router.get('/', verifyJwt, async (req, res) => {
  const { q = '', limit = 10 } = req.query;

  try {
    const results = await searchSemantic(q, parseInt(limit, 10));
    
    res.json({
      role_id: req.user ? req.user.role_id : null,
      query: q,
      results: results
    });
  } catch (err) {
    console.error('Error during semantic search:', err.message);
    res.status(500).json({ error: 'Search service error' });
  }
});

export default router;
