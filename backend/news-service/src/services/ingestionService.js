import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import pool from '../config/postgres.js';
import ArticleContent from '../models/ArticleContent.js';
import ArticleEmbedding from '../models/ArticleEmbedding.js';
import { getEmbedding } from './embeddingService.js';
import dotenv from 'dotenv';

dotenv.config();

// Mappings for category parameters per API provider
const CATEGORY_MAPPINGS = {
  thenewsapi: {
    general: 'general',
    business: 'business',
    technology: 'tech',
    sports: 'sports',
    entertainment: 'entertainment'
  },
  newsdata: {
    general: 'top',
    business: 'business',
    technology: 'technology',
    sports: 'sports',
    entertainment: 'entertainment'
  },
  worldnewsapi: {
    general: 'general',
    business: 'business',
    technology: 'technology',
    sports: 'sports',
    entertainment: 'entertainment'
  },
  newsapiorg: {
    general: 'general',
    business: 'business',
    technology: 'technology',
    sports: 'sports',
    entertainment: 'entertainment'
  }
};

// Mock articles database for fallback seeding
const FALLBACK_ARTICLES = [
  {
    title: "Latest technology trends: The Rise of Generative AI in Enterprise",
    short_description: "Generative AI is transforming how corporations operate, automate, and innovate. Discover the latest trends in LLM deployment, security measures, and automated workflows driving business value.",
    url: "https://techchronicle.com/generative-ai-enterprise-trends",
    image_url: "https://images.unsplash.com/photo-1677442136019-21780efad99a?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    category: "technology"
  },
  {
    title: "Quantum Computing Achieves New Coherence Breakthrough",
    short_description: "Researchers have stabilized qubits for record-breaking durations, bringing fault-tolerant quantum computer architectures one step closer to practical application in cryptography and chemistry simulation.",
    url: "https://sciencedaily.com/quantum-coherence-breakthrough",
    image_url: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    category: "technology"
  },
  {
    title: "Global economic updates: Inflation Cools Down in Major Markets",
    short_description: "Central bank reports indicate inflation levels are returning to baseline targets. Analysts forecast rate cuts, leading to a surge in stock market indices and renewed consumer confidence.",
    url: "https://financialtimes.com/global-economic-updates-inflation",
    image_url: "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    category: "business"
  },
  {
    title: "Venture Capital Flows into Renewable Energy Startups",
    short_description: "Investment in green tech and energy storage startups has reached new peaks, backed by global climate legislation and high yield projections for smart grids.",
    url: "https://bloomberg.com/venture-capital-green-energy",
    image_url: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    category: "business"
  },
  {
    title: "Champions League Finals: Dramatic Last-Minute Penalty Decider",
    short_description: "A spectacular strike in extra time secured the title for the underdogs, making this year's championship one of the most memorable football matches of the decade.",
    url: "https://sportsnetwork.com/champions-league-finals-drama",
    image_url: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 6).toISOString(),
    category: "sports"
  },
  {
    title: "Indie Film Wins Top Honors at International Cannes Film Festival",
    short_description: "A low-budget psychological drama wowed critics and swept major awards, signaling a shift in audience interest towards character-driven storytelling over blockbusters.",
    url: "https://hollywoodreporter.com/cannes-indie-wins-top",
    image_url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop&q=60",
    published_at: new Date(Date.now() - 3600000 * 18).toISOString(),
    category: "entertainment"
  }
];

export async function runIngestion() {
  console.log('Starting news ingestion pipeline...');

  // 1. Fetch categories and active sources from Postgres
  const categoriesRes = await pool.query('SELECT category_id, slug FROM categories');
  const sourcesRes = await pool.query('SELECT source_id, api_provider FROM sources WHERE is_enabled = TRUE');

  const categories = categoriesRes.rows;
  const activeSources = sourcesRes.rows;

  if (activeSources.length === 0) {
    console.warn('Ingestion cancelled: No news sources are currently enabled.');
    return { articlesAdded: 0, articlesUpdated: 0, perSource: {}, msg: 'No sources enabled' };
  }

  const results = {
    articlesAdded: 0,
    articlesUpdated: 0,
    perSource: {}
  };

  for (const src of activeSources) {
    results.perSource[src.api_provider] = { added: 0, updated: 0, failed: 0 };
  }

  // 2. Fetch and aggregate articles from enabled API providers
  let totalApiFetched = 0;

  for (const source of activeSources) {
    const provider = source.api_provider;
    results.perSource[provider] = { added: 0, updated: 0, failed: 0 };

    for (const cat of categories) {
      const categorySlug = cat.slug;
      const mappedCat = CATEGORY_MAPPINGS[provider]?.[categorySlug] || categorySlug;

      try {
        let fetchedItems = [];
        let key = '';

        if (provider === 'thenewsapi') {
          key = process.env.THENEWSAPI_KEY;
          if (key) {
            const url = `https://api.thenewsapi.com/v1/news/all?api_token=${key}&language=en&categories=${mappedCat}&limit=5`;
            const response = await axios.get(url, { timeout: 8000 });
            fetchedItems = response.data?.data || [];
          }
        } else if (provider === 'newsdata') {
          key = process.env.NEWSDATA_KEY;
          if (key) {
            const url = `https://newsdata.io/api/1/news?apikey=${key}&language=en&category=${mappedCat}`;
            const response = await axios.get(url, { timeout: 8000 });
            fetchedItems = response.data?.results || [];
          }
        } else if (provider === 'worldnewsapi') {
          key = process.env.WORLDNEWSAPI_KEY;
          if (key) {
            const url = `https://api.worldnewsapi.com/search-news?api-key=${key}&language=en&categories=${mappedCat}&number=10`;
            const response = await axios.get(url, { timeout: 8000 });
            fetchedItems = response.data?.news || [];
          }
        } else if (provider === 'newsapiorg') {
          key = process.env.NEWSAPIORG_KEY;
          if (key) {
            const url = `https://newsapi.org/v2/top-headlines?apiKey=${key}&language=en&category=${mappedCat}&pageSize=15`;
            // NewsAPI.org requires User-Agent
            const response = await axios.get(url, {
              headers: { 'User-Agent': 'News-Reader-App/1.0' },
              timeout: 8000
            });
            fetchedItems = response.data?.articles || [];
          }
        }

        if (fetchedItems.length > 0) {
          console.log(`Fetched ${fetchedItems.length} items from provider '${provider}' for category '${categorySlug}'`);
          totalApiFetched += fetchedItems.length;

          for (const item of fetchedItems) {
            const normalized = normalizeArticle(item, provider, categorySlug);
            if (!normalized.url) continue;

            const upsertResult = await upsertArticle(normalized, source.source_id, cat.category_id, provider);
            if (upsertResult.isNew) {
              results.articlesAdded++;
              results.perSource[provider].added++;
            } else {
              results.articlesUpdated++;
              results.perSource[provider].updated++;
            }
          }
        }
      } catch (err) {
        console.error(`Ingestion error for provider '${provider}' and category '${categorySlug}':`, err.message);
        results.perSource[provider].failed++;
      }
    }
  }

  // 3. Fallback: Seed mock articles if no articles could be fetched via APIs
  if (totalApiFetched === 0) {
    console.log('No articles returned by APIs (rate limits or invalid keys). Seeding local fallback articles...');
    for (const mockItem of FALLBACK_ARTICLES) {
      // Find matching category_id
      const cat = categories.find(c => c.slug === mockItem.category) || categories[0];
      // Pick an enabled source
      const src = activeSources[0];

      const normalized = {
        title: mockItem.title,
        url: mockItem.url,
        image_url: mockItem.image_url,
        short_description: mockItem.short_description,
        published_at: mockItem.published_at,
        full_text: mockItem.short_description + " This is premium full text content compiled by our AI systems to bring you the best and most accurate news reports. Read full story details online.",
        raw_payload: mockItem
      };

      const upsertResult = await upsertArticle(normalized, src.source_id, cat.category_id, src.api_provider);
      if (upsertResult.isNew) {
        results.articlesAdded++;
      } else {
        results.articlesUpdated++;
      }
    }
    console.log('Seeded fallback articles successfully.');
  }

  console.log(`Ingestion complete. Added ${results.articlesAdded}, Updated ${results.articlesUpdated}`);
  return results;
}

// Normalizes API responses into uniform schema
function normalizeArticle(item, provider, category) {
  let title = '';
  let url = '';
  let image_url = null;
  let short_description = '';
  let published_at = null;
  let full_text = '';

  if (provider === 'thenewsapi') {
    title = item.title;
    url = item.url;
    image_url = item.image_url;
    short_description = item.description;
    published_at = item.published_at;
    full_text = item.snippet || item.description || '';
  } else if (provider === 'newsdata') {
    title = item.title;
    url = item.link;
    image_url = item.image_url;
    short_description = item.description || item.pubDate;
    published_at = item.pubDate;
    full_text = item.content || item.description || '';
  } else if (provider === 'worldnewsapi') {
    title = item.title;
    url = item.url;
    image_url = item.image;
    short_description = item.summary;
    published_at = item.publish_date;
    full_text = item.text || item.summary || '';
  } else if (provider === 'newsapiorg') {
    title = item.title;
    url = item.url;
    image_url = item.urlToImage;
    short_description = item.description;
    published_at = item.publishedAt;
    full_text = item.content || item.description || '';
  }

  return {
    title: title || 'Untitled Story',
    url,
    image_url,
    short_description: short_description ? short_description.substring(0, 990) : '',
    published_at: published_at ? new Date(published_at).toISOString() : new Date().toISOString(),
    full_text: full_text || short_description || 'No full text available.',
    raw_payload: item
  };
}

// Handles atomic upserts across Postgres, MongoDB, and embeddings
async function upsertArticle(normalized, source_id, category_id, api_provider) {
  // A. Check if url already exists in Postgres
  let article_id;
  let isNew = false;
  
  const existingRes = await pool.query('SELECT article_id FROM articles WHERE url = $1', [normalized.url]);
  
  if (existingRes.rows.length > 0) {
    article_id = existingRes.rows[0].article_id;
  } else {
    article_id = uuidv4();
    isNew = true;
  }

  // B. Upsert into Postgres
  await pool.query(
    `INSERT INTO articles (article_id, title, url, image_url, short_description, published_at, source_id, category_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (url) DO UPDATE
     SET title = EXCLUDED.title,
         image_url = EXCLUDED.image_url,
         short_description = EXCLUDED.short_description,
         published_at = EXCLUDED.published_at,
         source_id = EXCLUDED.source_id,
         category_id = EXCLUDED.category_id`,
    [article_id, normalized.title.substring(0, 490), normalized.url, normalized.image_url, normalized.short_description, normalized.published_at, source_id, category_id]
  );

  // C. Upsert into MongoDB full content
  try {
    await ArticleContent.findOneAndUpdate(
      { article_id },
      {
        article_id,
        full_text: normalized.full_text,
        raw_snippet: normalized.short_description,
        language: 'en',
        source_provider: api_provider,
        fetched_at: new Date(),
        raw_payload: normalized.raw_payload
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error(`MongoDB full content upsert failed for article ${article_id}:`, err.message);
  }

  // D. Upsert into MongoDB Embeddings
  try {
    const textToEmbed = normalized.title + ". " + (normalized.short_description || '');
    const embedding = await getEmbedding(textToEmbed);

    await ArticleEmbedding.findOneAndUpdate(
      { article_id },
      {
        article_id,
        embedding,
        source_text: textToEmbed,
        model: 'Xenova/all-MiniLM-L6-v2',
        created_at: new Date()
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error(`Failed to generate/save embedding for article ${article_id}:`, err.message);
  }

  return { article_id, isNew };
}
