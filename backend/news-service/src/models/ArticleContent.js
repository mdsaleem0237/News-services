import mongoose from 'mongoose';

const ArticleContentSchema = new mongoose.Schema({
  article_id: { type: String, required: true, unique: true, index: true },
  full_text: String,
  raw_snippet: String,
  language: { type: String, default: 'en' },
  source_provider: String,
  fetched_at: { type: Date, default: Date.now },
  raw_payload: mongoose.Schema.Types.Mixed
}, { collection: 'article_content' });

const ArticleContent = mongoose.model('ArticleContent', ArticleContentSchema);
export default ArticleContent;
