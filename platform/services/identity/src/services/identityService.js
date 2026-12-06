import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {getJwtSecret} from './jwtSecret.js';
const tokenFor = user => jwt.sign({sub:user.id,role:user.role},getJwtSecret(),{expiresIn:process.env.JWT_TTL||'1h'});
export async function register(input={}) {
  const {name,email,password}=input||{};
  if(typeof name!=='string'||!name.trim()||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8){const e=new Error('Valid name, email and password (8+ characters) are required');e.status=400;throw e;}
  const normalized=email.trim().toLowerCase();
  if(await User.exists({email:normalized})){const e=new Error('Email already registered');e.status=409;throw e;}
  const user=await User.create({name:name.trim(),email:normalized,passwordHash:await bcrypt.hash(password,12)});
  return {id:user.id,name:user.name,email:user.email,role:user.role};
}
export async function login(input={}) {
  const {email,password}=input||{};
  if(typeof email!=='string'||typeof password!=='string'){const e=new Error('Email and password are required');e.status=400;throw e;}
  const user=await User.findOne({email:email.trim().toLowerCase()}).select('+passwordHash');
  if(!user||!await bcrypt.compare(password,user.passwordHash)){const e=new Error('Invalid credentials');e.status=401;throw e;}
  return {accessToken:tokenFor(user),tokenType:'Bearer',expiresIn:process.env.JWT_TTL||'1h',user:{id:user.id,name:user.name,email:user.email,role:user.role}};
}
export async function listUsers(){return User.find().select('-passwordHash');}
export async function getUser(id){return User.findById(id).select('-passwordHash');}
export async function updateUser(id,patch={}){const allowed={};for(const key of ['name','email','role'])if(patch?.[key]!==undefined)allowed[key]=patch[key];if(typeof allowed.name==='string')allowed.name=allowed.name.trim();if(typeof allowed.email==='string')allowed.email=allowed.email.trim().toLowerCase();return User.findByIdAndUpdate(id,allowed,{new:true,runValidators:true}).select('-passwordHash');}
export async function deleteUser(id){return User.findByIdAndDelete(id).select('-passwordHash');}
