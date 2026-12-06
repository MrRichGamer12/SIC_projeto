import Community from '../models/Community.js';
export const create=data=>Community.create(data);
export const list=()=>Community.find();
export const get=id=>Community.findById(id);
export const update=(id,data)=>Community.findByIdAndUpdate(id,data,{new:true,runValidators:true});
export const remove=id=>Community.findByIdAndDelete(id);
export async function addPost(id,authorId,text){const c=await Community.findById(id);if(!c)return null;c.posts.push({authorId,text});await c.save();return c.posts.at(-1);}
export async function listApproved(id){const c=await Community.findById(id);return c?c.posts.filter(post=>post.status==='approved'):null;}
export async function deletePost(id,pid,userId,isAdmin){const c=await Community.findById(id);if(!c)return {notFound:'Community'};const post=c.posts.id(pid);if(!post)return {notFound:'Post'};if(!isAdmin&&post.authorId!==userId)return {forbidden:true};post.deleteOne();await c.save();return {deleted:true};}
export async function approvePost(id,pid){return Community.findOneAndUpdate({_id:id,'posts._id':pid},{$set:{'posts.$.status':'approved'}},{new:true});}
