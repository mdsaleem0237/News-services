import express from 'express';
import pool from '../config/postgres.js';
import ArticleContent from '../models/ArticleContent.js';

const router = express.Router();

router.get('/:articleId', async (req, res) => {
  const { articleId } = req.params;

  try {
    // 1. Get metadata from Postgres
    const pgRes = await pool.query(
      `SELECT a.article_id, a.title, a.url, a.image_url, a.short_description, a.published_at,
              s.name as source_name, c.slug as category_slug
       FROM articles a
       LEFT JOIN sources s ON a.source_id = s.source_id
       LEFT JOIN categories c ON a.category_id = c.category_id
       WHERE a.article_id = $1`,
      [articleId]
    );

    if (pgRes.rows.length === 0) {
      return res.status(404).json({ error: 'Article not found in database' });
    }

    const metadata = pgRes.rows[0];

    // 2. Get full content from MongoDB
    const contentDoc = await ArticleContent.findOne({ article_id: articleId }).lean();

    res.json({
      uuid: metadata.article_id,
      title: metadata.title,
      description: metadata.short_description,
      url: metadata.url,
      image_url: metadata.image_url,
      published_at: metadata.published_at,
      source: metadata.source_name,
      category: metadata.category_slug,
      full_text: contentDoc ? contentDoc.full_text : (metadata.short_description || '')
    });
  } catch (err) {
    console.error('Error fetching article details:', err.message);
    res.status(500).json({ error: 'Database error fetching article details' });
  }
});

export default router;
