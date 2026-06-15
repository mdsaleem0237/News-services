import express from 'express';
import pool from '../config/postgres.js';
import ArticleContent from '../models/ArticleContent.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const { category, source, page = 1, limit = 9 } = req.query;

  try {
    let queryText = `
      SELECT a.article_id, a.title, a.url, a.image_url, a.short_description, a.published_at,
             s.name as source_name, c.slug as category_slug
      FROM articles a
      LEFT JOIN sources s ON a.source_id = s.source_id
      LEFT JOIN categories c ON a.category_id = c.category_id
      WHERE 1=1
    `;
    const queryParams = [];

    if (category && category !== 'all' && category !== 'general-news') {
      queryParams.push(category);
      queryText += ` AND c.slug = $${queryParams.length}`;
    }

    if (source && source !== 'all') {
      queryParams.push(source);
      if (isNaN(source)) {
        queryText += ` AND s.api_provider = $${queryParams.length}`;
      } else {
        queryText += ` AND a.source_id = $${queryParams.length}`;
      }
    }

    // Sort newest first
    queryText += ` ORDER BY a.published_at DESC, a.created_at DESC`;

    const limitNum = parseInt(limit, 10) || 9;
    const pageNum = parseInt(page, 10) || 1;
    const offset = (pageNum - 1) * limitNum;

    queryParams.push(limitNum);
    queryText += ` LIMIT $${queryParams.length}`;

    queryParams.push(offset);
    queryText += ` OFFSET $${queryParams.length}`;

    const pgResult = await pool.query(queryText, queryParams);
    const rows = pgResult.rows;

    if (rows.length === 0) {
      return res.json([]);
    }

    // Hybrid Join: retrieve snippets from MongoDB
    const articleIds = rows.map(r => r.article_id);
    const mongoDocs = await ArticleContent.find({ article_id: { $in: articleIds } }).lean();
    const mongoMap = new Map(mongoDocs.map(d => [d.article_id, d]));

    const feed = rows.map(row => {
      const mDoc = mongoMap.get(row.article_id);
      return {
        uuid: row.article_id,
        title: row.title,
        description: row.short_description || (mDoc ? mDoc.raw_snippet : ''),
        url: row.url,
        image_url: row.image_url,
        published_at: row.published_at,
        source: row.source_name,
        category: row.category_slug
      };
    });

    res.json(feed);
  } catch (err) {
    console.error('Error fetching feed:', err.message);
    res.status(500).json({ error: 'Database error fetching news feed' });
  }
});

export default router;
