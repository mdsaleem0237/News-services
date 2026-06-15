import mongoose from 'mongoose';

const ArticleEmbeddingSchema = new mongoose.Schema({
  article_id: { type: String, required: true, unique: true, index: true },
  embedding: { type: [Number], required: true },
  model: { type: String, default: 'Xenova/all-MiniLM-L6-v2' },
  source_text: String,
  created_at: { type: Date, default: Date.now }
}, { collection: 'article_embeddings' });

const ArticleEmbedding = mongoose.model('ArticleEmbedding', ArticleEmbeddingSchema);
export default ArticleEmbedding;
