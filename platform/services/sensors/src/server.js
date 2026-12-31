import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import routes from './routes/sensorRoutes.js';
import {requestLogger} from './middleware/requestLogger.js';
import {connectMongo} from './mongo.js';

const app=express();
app.use(express.json({limit:'100kb'}));
app.use(requestLogger);
app.get('/health',(_req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({service:'sensors',status:mongoose.connection.readyState===1?'ok':'unavailable'}));
const auth={type:'http',scheme:'bearer',bearerFormat:'JWT'};
const idParam={in:'path',name:'id',required:true,schema:{type:'string'}};
const paths={
  '/sensors':{
    get:{summary:'List sensors from Atlas Sensors database',responses:{200:{description:'Sensor list'}}},
    post:{summary:'Create sensor (admin JWT required)',security:[{bearerAuth:[]}],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/SensorInput'}}}},responses:{201:{description:'Created'},400:{description:'Invalid input'},401:{description:'Unauthorized'},403:{description:'Forbidden'}}}
  },
  '/sensors/{id}':{
    get:{summary:'Retrieve sensor',parameters:[idParam],responses:{200:{description:'Sensor'},400:{description:'Invalid id'},404:{description:'Not found'}}},
    patch:{summary:'Update sensor (admin JWT required)',security:[{bearerAuth:[]}],parameters:[idParam],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/SensorUpdate'}}}},responses:{200:{description:'Updated'},400:{description:'Invalid id/input'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}},
    delete:{summary:'Delete sensor (admin JWT required)',security:[{bearerAuth:[]}],parameters:[idParam],responses:{204:{description:'Deleted'},400:{description:'Invalid id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Not found'}}}
  },
  '/sensors/{id}/readings':{post:{summary:'Add sensor reading in Atlas values format (admin JWT required)',security:[{bearerAuth:[]}],parameters:[idParam],requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/ReadingInput'}}}},responses:{201:{description:'Reading appended and last_reading updated'},400:{description:'Invalid reading/id'},401:{description:'Unauthorized'},403:{description:'Forbidden'},404:{description:'Sensor not found'}}}}
};
const apiSpec={openapi:'3.0.3',info:{title:'Sensors API',version:'1.0.0'},servers:[{url:'/api/sensors'}],paths,components:{securitySchemes:{bearerAuth:auth},schemas:{SensorInput:{type:'object',required:['type','location'],properties:{type:{type:'string',enum:['temperature','humidity','gas']},location:{type:'string'},status:{type:'string',enum:['active','inactive','error']},update_frequency:{type:'string',enum:['minutes','hours','daily']},last_reading:{$ref:'#/components/schemas/Reading'},readings:{type:'array',items:{$ref:'#/components/schemas/Reading'}}}},SensorUpdate:{type:'object',properties:{type:{type:'string',enum:['temperature','humidity','gas']},location:{type:'string'},status:{type:'string',enum:['active','inactive','error']},update_frequency:{type:'string',enum:['minutes','hours','daily']},last_reading:{$ref:'#/components/schemas/Reading'},readings:{type:'array',items:{$ref:'#/components/schemas/Reading'}}}},ReadingInput:{type:'object',properties:{value:{type:'number',description:'Numeric reading for sensor type'},values:{type:'object',additionalProperties:{type:'number'},description:'Atlas reading map, e.g. {gas: 420}'},timestamp:{type:'string',format:'date-time'}}},Reading:{type:'object',required:['timestamp','values'],properties:{timestamp:{type:'string',format:'date-time'},values:{type:'object',additionalProperties:{type:'number'}}}}}}};
app.get('/openapi.json',(_req,res)=>res.json(apiSpec));
app.use('/docs',swaggerUi.serve,swaggerUi.setup(apiSpec));
app.use(routes);
app.use((e,_req,res,_next)=>{console.error(JSON.stringify({level:'error',service:'sensors',message:e.message}));const status=e.status||(e.name==='ValidationError'||e.name==='CastError'||(e instanceof SyntaxError&&'body'in e)?400:e.code===11000?409:500);res.status(status).json({error:status===500?'Internal server error':e.message});});
const port=process.env.PORT||4002;
connectMongo(process.env.MONGO_DATABASE || 'Sensors').then(()=>app.listen(port,()=>console.log(JSON.stringify({level:'info',service:'sensors',event:'listening',port,database:process.env.MONGO_DATABASE || 'Sensors'})))).catch(e=>{console.error(JSON.stringify({level:'error',service:'sensors',message:e.message}));process.exit(1)});
