import express from 'express';
import { verifyJwt, requireAuth } from '../middleware/auth.js';
import ReadingActivity from '../models/ReadingActivity.js';
import pool from '../config/postgres.js';

const router = express.Router();

// Log reading activity - Auth required
router.post('/', verifyJwt, requireAuth, async (req, res) => {
  const { article_id, action = 'view', time_spent_ms = 0, category, source_name } = req.body;

  if (!article_id) {
    return res.status(400).json({ error: 'Missing article_id parameter' });
  }

  try {
    const updateDoc = {
      user_email: req.user.email,
      article_id,
      action,
      category,
      source_name,
      viewed_at: new Date()
    };

    if (action === 'view') {
      // For views, upsert per article per user to prevent duplicate listing, adding to time spent
      const existing = await ReadingActivity.findOne({
        user_email: req.user.email,
        article_id,
        action: 'view'
      });

      if (existing) {
        existing.time_spent_ms = (existing.time_spent_ms || 0) + time_spent_ms;
        existing.viewed_at = new Date();
        if (category) existing.category = category;
        if (source_name) existing.source_name = source_name;
        await existing.save();
        return res.json(existing);
      } else {
        updateDoc.time_spent_ms = time_spent_ms;
        const newAct = await ReadingActivity.create(updateDoc);
        return res.json(newAct);
      }
    } else {
      // For double-click open or other click events, create a new record
      updateDoc.time_spent_ms = time_spent_ms;
      const newAct = await ReadingActivity.create(updateDoc);
      return res.json(newAct);
    }
  } catch (err) {
    console.error('Error logging reading activity:', err.message);
    res.status(500).json({ error: 'Database error logging reading activity' });
  }
});

// Retrieve my history - Auth required
router.get('/me', verifyJwt, requireAuth, async (req, res) => {
  const limitVal = parseInt(req.query.limit, 10) || 50;

  try {
    // 1. Get all reading activity for user
    const activities = await ReadingActivity.find({ user_email: req.user.email })
      .sort({ viewed_at: -1 })
      .limit(limitVal)
      .lean();

    if (activities.length === 0) {
      return res.json([]);
    }

    // 2. Fetch metadata from Postgres for these articles
    const articleIds = [...new Set(activities.map(a => a.article_id))];
    
    const pgRes = await pool.query(
      `SELECT a.article_id, a.title, a.url, a.image_url, a.short_description, a.published_at,
              s.name as source_name, c.slug as category_slug
       FROM articles a
       LEFT JOIN sources s ON a.source_id = s.source_id
       LEFT JOIN categories c ON a.category_id = c.category_id
       WHERE a.article_id = ANY($1)`,
      [articleIds]
    );

    const metadataMap = new Map(pgRes.rows.map(row => [row.article_id, row]));

    // 3. Hydrate activities to fit useUserHistory schema
    const history = activities.map(act => {
      const metadata = metadataMap.get(act.article_id);
      
      return {
        id: act.article_id,
        title: metadata ? metadata.title : 'Untitled Story',
        desc: metadata ? metadata.short_description : (act.category || 'Reading history article'),
        externalUrl: metadata ? metadata.url : '#',
        url: metadata ? metadata.url : '#',
        image_url: metadata ? metadata.image_url : null,
        viewedAt: act.viewed_at,
        published_at: metadata ? metadata.published_at : act.viewed_at,
        category: metadata ? metadata.category_slug : (act.category || 'general'),
        source: metadata ? metadata.source_name : (act.source_name || 'News Source'),
        timeSpent: act.time_spent_ms
      };
    });

    res.json(history);
  } catch (err) {
    console.error('Error fetching reading history:', err.message);
    res.status(500).json({ error: 'Database error fetching reading history' });
  }
});

export default router;
