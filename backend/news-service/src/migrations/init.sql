CREATE TABLE IF NOT EXISTS categories (
  category_id  SERIAL PRIMARY KEY,
  name         VARCHAR(50)  NOT NULL UNIQUE,
  slug         VARCHAR(50)  NOT NULL UNIQUE,
  description  TEXT
);

CREATE TABLE IF NOT EXISTS sources (
  source_id    SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  api_provider VARCHAR(50)  NOT NULL UNIQUE,
  base_url     VARCHAR(255),
  logo_emoji   VARCHAR(10),
  is_enabled   BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS articles (
  article_id        UUID PRIMARY KEY,
  title             VARCHAR(500) NOT NULL,
  url               TEXT NOT NULL UNIQUE,
  image_url         TEXT,
  short_description VARCHAR(1000),
  published_at      TIMESTAMP,
  source_id         INT REFERENCES sources(source_id),
  category_id       INT REFERENCES categories(category_id),
  created_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_category  ON articles(category_id);
CREATE INDEX IF NOT EXISTS idx_articles_source    ON articles(source_id);
CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);

INSERT INTO categories (name, slug, description) VALUES
  ('General', 'general', 'General news'),
  ('Business', 'business', 'Business and finance'),
  ('Technology', 'technology', 'Technology and science'),
  ('Sports', 'sports', 'Sports'),
  ('Entertainment', 'entertainment', 'Entertainment and culture')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO sources (name, api_provider, base_url, logo_emoji, is_enabled) VALUES
  ('TheNewsAPI',   'thenewsapi',   'https://www.thenewsapi.com', '🔵', TRUE),
  ('NewsData.io',  'newsdata',     'https://newsdata.io',         '🟢', TRUE),
  ('WorldNewsAPI', 'worldnewsapi', 'https://worldnewsapi.com',    '🟡', TRUE),
  ('NewsAPI.org',  'newsapiorg',   'https://newsapi.org',         '🟣', TRUE)
ON CONFLICT (api_provider) DO NOTHING;
