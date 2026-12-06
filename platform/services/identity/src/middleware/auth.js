import jwt from 'jsonwebtoken';
import {getJwtSecret} from '../services/jwtSecret.js';
export function requireAuth(req,res,next){try{const [scheme,token]=String(req.headers.authorization||'').trim().split(/\s+/);if(scheme?.toLowerCase()!=='bearer'||!token)throw Error();req.user=jwt.verify(token,getJwtSecret());next();}catch{return res.status(401).json({error:'Valid bearer token required'});}}
export function requireAdmin(req,res,next){if(req.user?.role!=='admin')return res.status(403).json({error:'Administrator role required'});next();}
