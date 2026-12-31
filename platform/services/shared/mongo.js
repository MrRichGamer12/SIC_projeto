import fs from 'node:fs';
import mongoose from 'mongoose';

export function readMongoUri() {
  const secretFile = process.env.MONGODB_URI_FILE;
  const uri = secretFile
    ? fs.readFileSync(secretFile, 'utf8').trim()
    : process.env.MONGODB_URI;
  if (!uri) throw new Error('MongoDB URI is not configured. Set MONGODB_URI_FILE to a mounted secret.');
  return uri;
}

export async function connectMongo(databaseName) {
  return mongoose.connect(readMongoUri(), { dbName: databaseName });
}
