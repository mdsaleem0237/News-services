import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

export async function connectMongo() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/newsdb';
  try {
    // Enable buffering but set 5-second timeout to avoid hangs when offline
    mongoose.set('bufferCommands', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    console.log('MongoDB successfully connected.');
  } catch (err) {
    console.error('MongoDB connection error (proceeding in local-only fallback mode):', err.message);
  }
}

export default mongoose;
