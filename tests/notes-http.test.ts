import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createApp} from '../server/app.ts';
import {openStore} from '../server/store.ts';

test('notes routes enforce CSRF, preserve audio and serve authenticated byte ranges',async()=>{
 const s=openStore(':memory:'),server=createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${(server.address() as any).port}`;const app=createApp(s,{origin});server.on('request',app);
 try{
  const token=(await (await fetch(origin+'/api/session')).json() as any).token;
  const post=(path:string,body:unknown,csrf=true)=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(csrf?{'X-CodosBrain-Token':token}:{})},body:JSON.stringify(body)});
  const audio=s.documents.upload({name:'voz.ogg',mimeType:'audio/ogg',data:Buffer.from('OggS12345678').toString('base64'),idempotencyKey:'audio'});
  const body={title:'Voz',text:'Idea',fileIds:[audio.id],idempotencyKey:'note'};
  assert.equal((await post('/api/notes',body,false)).status,403);
  const response=await post('/api/notes',body);assert.equal(response.status,201);const note=await response.json() as any;
  const media=await fetch(origin+`/api/notes/${note.id}/files/${audio.id}`,{headers:{Range:'bytes=4-7'}});assert.equal(media.status,206);assert.equal(await media.text(),'1234');assert.equal(media.headers.get('content-range'),'bytes 4-7/12');
  assert.equal((await fetch(origin+`/api/notes/${note.id}/files/other`)).status,400);
  const command=await post('/api/chat',{text:'/nota Otra idea',idempotencyKey:'chat'});assert.equal(command.status,201);assert.equal(s.notes.list().length,2);
 }finally{await new Promise<void>(r=>server.close(()=>r()));s.close();}
});
