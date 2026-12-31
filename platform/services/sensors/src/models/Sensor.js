import mongoose from 'mongoose';
const readingSchema=new mongoose.Schema({timestamp:{type:Date,default:Date.now},values:{type:mongoose.Schema.Types.Mixed,required:true}},{_id:false});
const schema=new mongoose.Schema({type:{type:String,enum:['temperature','humidity','gas'],required:true},location:{type:String,required:true},status:{type:String,enum:['active','inactive','error'],default:'active'},update_frequency:{type:String,enum:['minutes','hours','daily'],default:'minutes'},last_reading:{type:readingSchema,default:null},readings:{type:[readingSchema],default:[]}},{timestamps:true,strict:false,versionKey:'__v'});
export default mongoose.model('Sensor',schema);
