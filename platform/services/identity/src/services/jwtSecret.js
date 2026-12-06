import fs from 'node:fs';

export function getJwtSecret() {
  const file = process.env.JWT_SECRET_FILE;
  const secret = file ? fs.readFileSync(file, 'utf8').trim() : process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT secret is not configured');
  return secret;
}
