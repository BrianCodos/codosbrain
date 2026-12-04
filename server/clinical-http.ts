import type {Express} from 'express';import type {openStore} from './store.ts';import {InputError} from './store.ts';import {ClinicalSummarizer} from './clinical-summary.ts';
export function clinicalRoutes(app:Express,store:ReturnType<typeof openStore>){
 const active=new Set<string>();
 const subject=(value:unknown)=>{if(value==='self')return 'self';if(typeof value!=='string'||!/^child:[A-Za-z0-9_-]{1,128}$/.test(value))throw new InputError('Selecciona una persona.');const child=store.pappy.get('children/'+value.slice(6));if(!child||child.archived)throw new InputError('Perfil de hijo no encontrado.');return value;};
 const snapshot=(person:string)=>({sources:store.clinical.list(person),summary:store.clinical.summary(person)});
 app.get('/api/clinical', (req,res)=>res.json(snapshot(subject(req.query.subject))));
 app.post('/api/clinical/upload',(req,res)=>{const person=subject(req.body?.subject);store.clinical.importFile(person,{text:req.body?.text,date:req.body?.date,authorized:req.body?.authorized},()=>store.documents.upload(req.body?.file));res.json(snapshot(person));});
 app.post('/api/clinical/authorize',(req,res)=>{const person=subject(req.body?.subject);store.clinical.authorize(person,req.body?.id,req.body?.authorized);res.json(snapshot(person));});
 app.post('/api/clinical/summary',async(req,res)=>{
  const person=subject(req.body?.subject);if(req.body?.consent!==true)throw new InputError('Autoriza enviar las fuentes seleccionadas a Gemini.');
  if(active.has(person))throw new InputError('Ya hay un resumen en proceso.');const sources=store.clinical.sources(person);
  if(!sources.length)throw new InputError('Autoriza al menos una historia con texto revisado.');if(sources.length>30||sources.reduce((n,s)=>n+s.text.length,0)>180000)throw new InputError('Selecciona hasta 30 documentos y 180.000 caracteres por resumen.');
  const config=store.connectors.config();if(!config.apiKey||!config.paidProject)throw new InputError('Configura Gemini en Apps conectadas antes de generar el resumen.');
  const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'});if(!store.connectors.reserve(day))throw new InputError('Se alcanzó el límite diario de análisis.');
  active.add(person);try{const result=await new ClinicalSummarizer().generate(sources,config.apiKey,(input,output)=>store.connectors.recordTokens(day,input,output));store.clinical.saveSummary(person,result.items,sources);res.json(snapshot(person));}finally{active.delete(person);}
 });
}
