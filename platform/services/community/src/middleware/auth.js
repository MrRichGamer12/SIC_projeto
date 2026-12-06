import fs from 'node:fs';
import jwt from 'jsonwebtoken';
function getJwtSecret(){const file=process.env.JWT_SECRET_FILE;const secret=file?fs.readFileSync(file,'utf8').trim():process.env.JWT_SECRET;if(!secret)throw new Error('JWT secret is not configured');return secret;}
export function requireAuth(req,res,next){try{const [scheme,token]=String(req.headers.authorization||'').trim().split(/\s+/);if(scheme?.toLowerCase()!=='bearer'||!token)throw Error();req.user=jwt.verify(token,getJwtSecret());next();}catch{return res.status(401).json({error:'Valid bearer token required'});}}
export function requireAdmin(req,res,next){if(req.user?.role!=='admin')return res.status(403).json({error:'Administrator role required'});next();}
