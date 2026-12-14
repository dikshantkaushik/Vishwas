import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRootDir = path.resolve(__dirname, '../../');

// Ensure environment variables are loaded regardless of current working directory
dotenv.config();
dotenv.config({ path: path.join(serverRootDir, '.env') });

// Cache connection state across serverless invocations
const cached = globalThis.__vishwasMongooseCache || {
  conn: null,
  promise: null,
};
globalThis.__vishwasMongooseCache = cached;

/**
 * Connects to MongoDB database using Mongoose.
 * Implements connection caching suitable for both local development
 * and Vercel serverless functions (MongoDB Atlas).
 */
export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vishwas_db';

  try {
    if (!cached.promise) {
      cached.promise = mongoose.connect(mongoURI, {
        serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of hanging
        bufferCommands: false,
      });
    }

    const conn = await cached.promise;
    cached.conn = conn;

    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    return true;
  } catch (error) {
    cached.promise = null;
    console.error(`[Database Error] Failed to connect to MongoDB: ${error.message}`);
    console.warn(`[Database Hint] Ensure local MongoDB is running at ${mongoURI} or provide a MongoDB Atlas URI in server/.env`);
    return false;
  }
};

/**
 * Returns true if mongoose is currently connected to MongoDB.
 */
export const isDBConnected = () => {
  return mongoose.connection.readyState === 1;
};
