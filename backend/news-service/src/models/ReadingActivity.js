import mongoose from 'mongoose';

const ReadingActivitySchema = new mongoose.Schema({
  user_email: { type: String, required: true, index: true },
  article_id: { type: String, required: true, index: true },
  action: { type: String, enum: ['view', 'open', 'search_click'], default: 'view' },
  time_spent_ms: { type: Number, default: 0 },
  category: String,
  source_name: String,
  viewed_at: { type: Date, default: Date.now }
}, { collection: 'reading_activity' });

const ReadingActivity = mongoose.model('ReadingActivity', ReadingActivitySchema);
export default ReadingActivity;
