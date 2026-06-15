import ArticleEmbedding from '../models/ArticleEmbedding.js';
import ArticleContent from '../models/ArticleContent.js';
import pool from '../config/postgres.js';
import { getEmbedding } from './embeddingService.js';

/**
 * Computes dot product of two vectors (equivalent to cosine similarity if they are normalized).
 */
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
  }
  return dotProduct;
}

/**
 * Performs semantic search over articles.
 * @param {string} queryText - The user query string
 * @param {number} limit - Maximum number of results
 * @returns {Promise<Array>} List of hydrated search results
 */
export async function searchSemantic(queryText, limit = 10) {
  console.log(`Performing semantic search for: "${queryText}"`);

  if (!queryText || queryText.trim() === '') {
    return [];
  }

  const queryEmbedding = await getEmbedding(queryText);

  let results = [];
  let fallbackUsed = false;

  let atlasFailedOrEmpty = false;
  try {
    // Attempt MongoDB Atlas Vector Search
    results = await ArticleEmbedding.aggregate([
      {
        $vectorSearch: {
          index: 'article_vector_index',
          path: 'embedding',
          queryVector: queryEmbedding,
          numCandidates: 100,
          limit: limit
        }
      },
      {
        $project: {
          article_id: 1,
          score: { $meta: 'vectorSearchScore' }
        }
      }
    ]);
    if (results.length === 0) {
      console.log('MongoDB Atlas vector search returned 0 results. Triggering local similarity search.');
      atlasFailedOrEmpty = true;
    }
  } catch (err) {
    // Fall back to in-memory brute force similarity
    console.warn('MongoDB Atlas vector index search failed or not configured. Falling back to local in-memory cosine similarity search.', err.message);
    atlasFailedOrEmpty = true;
  }

  if (atlasFailedOrEmpty) {
    fallbackUsed = true;
    try {
      const allEmbeddings = await ArticleEmbedding.find({}).lean();
      
      const calculatedScores = allEmbeddings.map(doc => {
        const score = cosineSimilarity(queryEmbedding, doc.embedding);
        return {
          article_id: doc.article_id,
          score: score
        };
      });

      // Sort by descending score
      calculatedScores.sort((a, b) => b.score - a.score);

      // Limit output
      results = calculatedScores.slice(0, limit);
    } catch (mongoErr) {
      console.error('Local MongoDB is completely offline. Falling back to Postgres SQL keyword matching.', mongoErr.message);
      
      // Tokenize the query text for ILIKE mapping
      const words = queryText.split(/\s+/).filter(w => w.length > 2);
      let sql = `
        SELECT a.article_id, 0.75 as score
        FROM articles a
        WHERE 1=1
      `;
      const sqlParams = [];
      if (words.length > 0) {
        sql += ' AND (';
        words.forEach((word, idx) => {
          sqlParams.push(`%${word}%`);
          if (idx > 0) sql += ' OR ';
          sql += `a.title ILIKE $${sqlParams.length} OR a.short_description ILIKE $${sqlParams.length}`;
        });
        sql += ')';
      }
      
      sqlParams.push(limit);
      sql += ` LIMIT $${sqlParams.length}`;
      
      const pgRes = await pool.query(sql, sqlParams);
      results = pgRes.rows.map(row => ({
        article_id: row.article_id,
        score: parseFloat(row.score)
      }));
    }
  }

  // Deduplicate results by article_id to prevent duplicate keys in frontend rendering
  const seen = new Set();
  results = results.filter(item => {
    if (!item.article_id) return false;
    const isDuplicate = seen.has(item.article_id);
    seen.add(item.article_id);
    return !isDuplicate;
  });

  if (results.length === 0) {
    return [];
  }

  // Hydrate results with Postgres metadata and MongoDB content
  const hydratedResults = [];

  for (const res of results) {
    const articleId = res.article_id;
    const score = res.score;

    try {
      // 1. Fetch metadata from Postgres
      const pgRes = await pool.query(
        `SELECT a.article_id, a.title, a.url, a.image_url, a.short_description, a.published_at,
                s.name as source_name, c.slug as category_slug
         FROM articles a
         LEFT JOIN sources s ON a.source_id = s.source_id
         LEFT JOIN categories c ON a.category_id = c.category_id
         WHERE a.article_id = $1`,
        [articleId]
      );

      if (pgRes.rows.length === 0) continue;

      const metadata = pgRes.rows[0];

      // 2. Fetch full content or snippet from MongoDB
      const contentDoc = await ArticleContent.findOne({ article_id: articleId }).lean();

      // Convert score to percentage
      const percentScore = Math.round(score * 100);

      hydratedResults.push({
        uuid: metadata.article_id,
        title: metadata.title,
        description: metadata.short_description || (contentDoc ? contentDoc.raw_snippet : ''),
        url: metadata.url,
        image_url: metadata.image_url,
        published_at: metadata.published_at,
        source: metadata.source_name || 'General News',
        category: metadata.category_slug || 'general',
        relevance_score: Math.max(0, Math.min(percentScore, 100)), // clamp 0-100
        fallback_active: fallbackUsed
      });
    } catch (hydrateErr) {
      console.error(`Error hydrating article ${articleId}:`, hydrateErr.message);
    }
  }

  return hydratedResults;
}
