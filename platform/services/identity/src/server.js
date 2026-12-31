import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import routes from './routes/identityRoutes.js';
import {requestLogger} from './middleware/requestLogger.js';
import {connectMongo} from './mongo.js';

const app=express();
app.use(express.json({limit:'100kb'}));
app.use(requestLogger);
app.get('/health',(_req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({service:'identity',status:mongoose.connection.readyState===1?'ok':'unavailable'}));
const bearer={type:'http',scheme:'bearer',bearerFormat:'JWT'};
const paths={
  '/auth/register':{post:{summary:'Register a user',requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/RegisterUser'}}}},responses:{201:{description:'Created'},400:{description:'Invalid input'},409:{description:'Email already registered'}}}},
  '/auth/login':{post:{summary:'Authenticate and issue an access JWT',requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/LoginUser'}}}},responses:{200:{description:'Authenticated; returns accessToken and user'},400:{description:'Invalid request'},401:{description:'Invalid credentials'}}}},
  '/users':{get:{summary:'List all users (admin only)',security:[{bearerAuth:[]}],responses:{200:{description:'User list'},401:{description:'Unauthorized'},403:{description:'Administrator role required'}}}},
  '/users/{id}':{
    get:{summary:'Get own profile or any profile as admin',security:[{bearerAuth:[]}],parameters:[{in:'path',name:'id',required:true,schema:{type:'string'}}],responses:{200:{description:'User profile'},400:{description:'Invalid id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}},
    patch:{summary:'Update own profile or any profile as admin',security:[{bearerAuth:[]}],parameters:[{in:'path',name:'id',required:true,schema:{type:'string'}}],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/UserUpdate'}}}},responses:{200:{description:'Updated user'},400:{description:'Invalid input/id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}},
    delete:{summary:'Delete own profile or any profile as admin',security:[{bearerAuth:[]}],parameters:[{in:'path',name:'id',required:true,schema:{type:'string'}}],responses:{204:{description:'Deleted'},400:{description:'Invalid id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}}
  }
};
const apiSpec={openapi:'3.0.3',info:{title:'Identity API',version:'1.0.0'},servers:[{url:'/api/identity'}],paths,components:{securitySchemes:{bearerAuth:bearer},schemas:{RegisterUser:{type:'object',required:['name','email','password'],properties:{name:{type:'string'},email:{type:'string',format:'email'},password:{type:'string',minLength:8,format:'password'}}},LoginUser:{type:'object',required:['email','password'],properties:{email:{type:'string',format:'email'},password:{type:'string',format:'password'}}},UserUpdate:{type:'object',properties:{name:{type:'string'},email:{type:'string',format:'email'},role:{type:'string',enum:['user','admin']}}},User:{type:'object',properties:{id:{type:'string'},name:{type:'string'},email:{type:'string',format:'email'},role:{type:'string',enum:['user','admin']}}}}}};
app.get('/openapi.json',(_req,res)=>res.json(apiSpec));
app.use('/docs',swaggerUi.serve,swaggerUi.setup(apiSpec));
app.use(routes);
app.use((e,_req,res,_next)=>{console.error(JSON.stringify({level:'error',service:'identity',message:e.message}));const status=e.status||(e.name==='ValidationError'||e.name==='CastError'||(e instanceof SyntaxError&&'body'in e)?400:e.code===11000?409:500);res.status(status).json({error:status===500?'Internal server error':e.message});});
const port=process.env.PORT||4001;
connectMongo(process.env.MONGO_DATABASE || 'Users').then(()=>app.listen(port,()=>console.log(JSON.stringify({level:'info',service:'identity',event:'listening',port,database:process.env.MONGO_DATABASE || 'Users'})))).catch(e=>{console.error(JSON.stringify({level:'error',service:'identity',message:e.message}));process.exit(1)});
