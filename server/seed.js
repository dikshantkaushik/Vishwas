import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Agreement from './src/models/Agreement.js';
import User from './src/models/User.js';
import { connectDB } from './src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config();
dotenv.config({ path: path.join(__dirname, '.env') });

async function seed() {
  const connected = await connectDB();
  if (!connected) {
    console.error('Cannot seed: Database not connected.');
    process.exit(1);
  }

  try {
    // Check if target merchant user exists to assign ownership
    const merchantUser = await User.findOne({ role: 'merchant' });
    if (!merchantUser) {
      console.log('⚠️ No registered merchant user found in MongoDB. Seed aborted to prevent unowned (userId: null) agreements.');
      console.log('Please register or sign in as a merchant through the application first.');
      process.exit(0);
    }

    console.log(`Target merchant found: ${merchantUser.name} (${merchantUser.email}, ID: ${merchantUser._id})`);
    const count = await Agreement.countDocuments({ userId: merchantUser._id });
    console.log(`Existing merchant agreements count: ${count}`);
    console.log('Sample seeding disabled in production/application to preserve genuine merchant records.');
  } catch (err) {
    console.error('Seeding error:', err);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
}

seed();
