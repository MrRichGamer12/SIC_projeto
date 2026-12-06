import * as service from '../services/sensorService.js';
export const create=async(req,res)=>{if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))return res.status(400).json({error:'Sensor object required'});res.status(201).json({data:await service.create(req.body)});};
export const list=async(_req,res)=>res.json({data:await service.list()});
export const get=async(req,res)=>{const x=await service.get(req.params.id);if(!x)return res.status(404).json({error:'Sensor not found'});res.json({data:x});};
export const update=async(req,res)=>{if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))return res.status(400).json({error:'Update object required'});const x=await service.update(req.params.id,req.body);if(!x)return res.status(404).json({error:'Sensor not found'});res.json({data:x});};
export const remove=async(req,res)=>{if(!await service.remove(req.params.id))return res.status(404).json({error:'Sensor not found'});res.status(204).end();};
export const addReading=async(req,res)=>{if(typeof req.body?.value!=='number'||!Number.isFinite(req.body.value))return res.status(400).json({error:'value must be a finite number'});const x=await service.addReading(req.params.id,req.body);if(!x)return res.status(404).json({error:'Sensor not found'});res.status(201).json({data:x.readings.at(-1)});};
