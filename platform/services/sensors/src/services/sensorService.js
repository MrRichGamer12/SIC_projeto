import Sensor from '../models/Sensor.js';
const mutableFields=['type','location','status','updateFrequencyMinutes'];
const filterMutable=data=>Object.fromEntries(mutableFields.filter(key=>data[key]!==undefined).map(key=>[key,data[key]]));
export const create=data=>Sensor.create(filterMutable(data));
export const list=()=>Sensor.find();
export const get=id=>Sensor.findById(id);
export const update=(id,data)=>Sensor.findByIdAndUpdate(id,filterMutable(data),{new:true,runValidators:true});
export const remove=id=>Sensor.findByIdAndDelete(id);
export async function addReading(id, reading) {
  const sensor=await Sensor.findById(id);
  if(!sensor)return null;
  sensor.readings.push({timestamp:reading.timestamp||new Date(),value:reading.value});
  await sensor.save();
  return sensor;
}
