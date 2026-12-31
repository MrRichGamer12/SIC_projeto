import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import routes from './routes/communityRoutes.js';
import {requestLogger} from './middleware/requestLogger.js';
import {connectMongo} from './mongo.js';

const app=express();
app.use(express.json({limit:'100kb'}));
app.use(requestLogger);
app.get('/health',(_req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({service:'community',status:mongoose.connection.readyState===1?'ok':'unavailable'}));
const auth={type:'http',scheme:'bearer',bearerFormat:'JWT'};
const communityId={in:'path',name:'id',required:true,schema:{type:'string'}};
const postId={in:'path',name:'postId',required:true,schema:{type:'string'}};
const paths={
  '/communities':{
    get:{summary:'List communities',responses:{200:{description:'Community list'}}},
    post:{summary:'Create community (admin JWT required)',security:[{bearerAuth:[]}],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/CommunityInput'}}}},responses:{201:{description:'Created'},400:{description:'Invalid input'},401:{description:'Unauthorized'},403:{description:'Forbidden'}}}
  },
  '/communities/{id}':{
    get:{summary:'Retrieve community',parameters:[communityId],responses:{200:{description:'Community'},400:{description:'Invalid id'},404:{description:'Not found'}}},
    patch:{summary:'Update community (admin JWT required)',security:[{bearerAuth:[]}],parameters:[communityId],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/CommunityUpdate'}}}},responses:{200:{description:'Updated'},400:{description:'Invalid id/input'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}},
    delete:{summary:'Delete community (admin JWT required)',security:[{bearerAuth:[]}],parameters:[communityId],responses:{204:{description:'Deleted'},400:{description:'Invalid id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}}
  },
  '/communities/{id}/posts':{
    get:{summary:'List approved posts',parameters:[communityId],responses:{200:{description:'Approved posts'},404:{description:'Community not found'}}},
    post:{summary:'Submit a post (JWT required)',security:[{bearerAuth:[]}],parameters:[communityId],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/PostInput'}}}},responses:{201:{description:'Submitted pending moderation'},400:{description:'Invalid post/id'},401:{description:'Unauthorized'},404:{description:'Community not found'}}}
  },
  '/communities/{id}/posts/{postId}':{delete:{summary:'Delete own post or any post as admin',security:[{bearerAuth:[]}],parameters:[communityId,postId],responses:{204:{description:'Deleted'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}}},
  '/communities/{id}/posts/{postId}/approve':{patch:{summary:'Approve a post (admin JWT required)',security:[{bearerAuth:[]}],parameters:[communityId,postId],responses:{200:{description:'Approved'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}}}
};
const apiSpec={openapi:'3.0.3',info:{title:'Community API',version:'1.0.0'},servers:[{url:'/api/community'}],paths,components:{securitySchemes:{bearerAuth:auth},schemas:{CommunityInput:{type:'object',required:['name','location'],properties:{name:{type:'string'},location:{type:'string'},members_count:{type:'integer',minimum:0}}},CommunityUpdate:{type:'object',properties:{name:{type:'string'},location:{type:'string'},members_count:{type:'integer',minimum:0}}},PostInput:{type:'object',required:['text'],properties:{text:{type:'string',maxLength:2000}}}}}};
app.get('/openapi.json',(_req,res)=>res.json(apiSpec));
app.use('/docs',swaggerUi.serve,swaggerUi.setup(apiSpec));
app.use(routes);
app.use((e,_req,res,_next)=>{console.error(JSON.stringify({level:'error',service:'community',message:e.message}));const status=e.status||(e.name==='ValidationError'||e.name==='CastError'||(e instanceof SyntaxError&&'body'in e)?400:e.code===11000?409:500);res.status(status).json({error:status===500?'Internal server error':e.message});});
const port=process.env.PORT||4003;
connectMongo(process.env.MONGO_DATABASE || 'Communities').then(()=>app.listen(port,()=>console.log(JSON.stringify({level:'info',service:'community',event:'listening',port,database:process.env.MONGO_DATABASE || 'Communities'})))).catch(e=>{console.error(JSON.stringify({level:'error',service:'community',message:e.message}));process.exit(1)});
