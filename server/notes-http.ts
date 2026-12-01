import type {Express} from 'express';
import {InputError,type openStore} from './store.ts';
export function notesRoutes(app:Express,store:ReturnType<typeof openStore>){
 const view=(note:ReturnType<typeof store.notes.get>)=>({...note,files:note.fileIds.map(id=>store.documents.get(id))});
 app.get('/api/notes',(_req,res)=>res.json(store.notes.list().map(view)));
 app.post('/api/notes',(req,res)=>res.status(201).json(view(store.notes.create(req.body,'Web'))));
 app.patch('/api/notes/:id',(req,res)=>res.json(view(store.notes.edit(req.params.id as string,req.body))));
 app.delete('/api/notes/:id',(req,res)=>res.json(store.notes.remove(req.params.id as string,req.body?.version)));
 app.get('/api/notes/:id/files/:fileId',(req,res)=>{
  const note=store.notes.get(req.params.id as string),id=req.params.fileId as string;if(!note.fileIds.includes(id))throw new InputError('Archivo no vinculado a esta nota.');
  const file=store.documents.file(id),size=file.bytes.length;
  res.type(file.mimeType).set({'Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':`${/^(image|audio)\//.test(file.mimeType)?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`});
  const range=req.headers.range;
  if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);let start=0,end=size-1;
   if(!match||!match[1]&&!match[2])return void res.status(416).set('Content-Range',`bytes */${size}`).end();
   if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}else start=Math.max(0,size-Number(match[2]));
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start<0||end<start)return void res.status(416).set('Content-Range',`bytes */${size}`).end();
   res.status(206).set('Content-Range',`bytes ${start}-${end}/${size}`).send(file.bytes.subarray(start,end+1));return;
  }
  res.send(file.bytes);
 });
}
