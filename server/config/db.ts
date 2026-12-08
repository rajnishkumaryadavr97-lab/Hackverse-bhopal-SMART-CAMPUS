import mongoose from 'mongoose';
import { env } from './env.ts';

let mongoConnected = false;

export async function connectMongoIfConfigured(): Promise<boolean> {
  if (!env.mongoUri) {
    console.log('[DB] MONGODB_URI not configured; running with persistent local JSON data store (data/campusone-db.json).');
    return false;
  }

  try {
    mongoose.connection.on('connected', () => {
      mongoConnected = true;
      console.log('[DB] Connected to MongoDB Atlas.');
    });
    mongoose.connection.on('disconnected', () => {
      mongoConnected = false;
      console.warn('[DB] Disconnected from MongoDB.');
    });
    mongoose.connection.on('error', (err) => {
      mongoConnected = false;
      console.error('[DB] MongoDB error:', err);
    });

    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    return true;
  } catch (error) {
    console.warn('[DB] Could not connect to MongoDB URI, falling back to local persistent store:', (error as Error).message);
    mongoConnected = false;
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected;
}
