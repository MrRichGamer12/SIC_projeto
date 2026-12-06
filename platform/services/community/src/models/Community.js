import mongoose from 'mongoose';
const post=new mongoose.Schema({authorId:{type:String,required:true},text:{type:String,required:true,maxlength:2000},status:{type:String,enum:['pending','approved','rejected'],default:'pending'},likes:{type:Number,default:0}},{timestamps:true});
const schema=new mongoose.Schema({name:{type:String,required:true,trim:true},location:{type:String,required:true,trim:true},members_count:{type:Number,default:0,min:0},posts:[post]},{timestamps:true});
export default mongoose.model('Community',schema);
