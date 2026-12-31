import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import {connectMongo} from '../mongo.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Platform Admin' } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters)');
}
try {
  await connectMongo(process.env.MONGO_DATABASE || 'Users');
  const email = ADMIN_EMAIL.toLowerCase();
  const user = await User.findOneAndUpdate(
    { email },
    { $set: { name: ADMIN_NAME, role: 'admin' }, $setOnInsert: { email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(JSON.stringify({ level: 'info', event: 'admin_seeded', email: user.email }));
} finally {
  await mongoose.disconnect();
}
