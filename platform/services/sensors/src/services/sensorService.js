import Sensor from '../models/Sensor.js';
const mutableFields=['type','location','status','update_frequency','last_reading','readings'];
const filterMutable=data=>Object.fromEntries(mutableFields.filter(key=>data[key]!==undefined).map(key=>[key,data[key]]));
export const create=data=>Sensor.create(filterMutable(data));
export const list=()=>Sensor.find();
export const get=id=>Sensor.findById(id);
export const update=(id,data)=>Sensor.findByIdAndUpdate(id,filterMutable(data),{new:true,runValidators:true});
export const remove=id=>Sensor.findByIdAndDelete(id);
export async function addReading(id,reading){
  const sensor=await Sensor.findById(id);
  if(!sensor)return null;
  const timestamp=reading.timestamp?new Date(reading.timestamp):new Date();
  let values=reading.values;
  if(values===undefined&&typeof reading.value==='number')values={[sensor.type]:reading.value};
  if(!values||typeof values!=='object'||Array.isArray(values))throw Object.assign(new Error('values object or numeric value is required'),{status:400});
  const item={timestamp,values};
  sensor.readings.push(item);
  sensor.last_reading=item;
  await sensor.save();
  return item;
}
