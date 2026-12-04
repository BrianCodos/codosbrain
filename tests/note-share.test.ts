import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,get} from 'node:http';
import {openStore} from '../server/store.ts';
import {createApp} from '../server/app.ts';
import {hashPassword} from '../server/access.ts';

test('solo el enlace autorizado muestra la nota y sus adjuntos, y se puede revocar', async()=>{
  const store=openStore(':memory:'), server=createServer();
  await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
  const password='solo para esta prueba';
  server.on('request',createApp(store,{origin,access:{secure:false,passwordHash:await hashPassword(password)}}));
  const post=(path:string,body:unknown,headers:Record<string,string>={})=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  try {
    const file=store.documents.upload({name:'lista.txt',data:Buffer.from('Lista de ejemplo').toString('base64'),mimeType:'text/plain',idempotencyKey:'file'});
    const note=store.notes.create({title:'Apunte',text:'hola <mundo>',fileIds:[file.id],idempotencyKey:'note'},'Web');
    const manage='/api/notes/'+note.id+'/share';
    assert.equal((await fetch(origin+manage)).status,401);
    const login=await post('/api/access/login',{password});
    const headers={Cookie:login.headers.get('set-cookie')!.split(';')[0],'X-CodosBrain-Token':(await login.json()).token};
    assert.deepEqual(await (await fetch(origin+manage,{headers})).json(),{path:null});
    const {path}=await (await post(manage,{enabled:true},headers)).json();
    assert.match(path,/^\/s\/notas\/[a-f0-9]{64}$/);
    const page=await new Promise<{status?:number;html:string}>((resolve,reject)=>{
      get(origin+path,{headers:{'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'}},res=>{
        let html='';res.setEncoding('utf8');res.on('data',chunk=>html+=chunk);res.on('end',()=>resolve({status:res.statusCode,html}));
      }).on('error',reject);
    });
    assert.equal(page.status,200);assert.match(page.html,/hola &lt;mundo&gt;/);
    const attachment=path+'/archivos/'+file.id;
    assert.equal(await (await fetch(origin+attachment)).text(),'Lista de ejemplo');
    assert.equal((await fetch(origin+path+'/archivos/otro')).status,404);
    assert.equal((await fetch(origin+'/api/notes')).status,401);
    await post(manage,{enabled:false},headers);
    assert.equal((await fetch(origin+path)).status,404);
    assert.equal((await fetch(origin+attachment)).status,404);
    const again=await (await post(manage,{enabled:true},headers)).json();assert.notEqual(again.path,path);
    store.notes.edit(note.id,{archived:true,version:1});store.notes.edit(note.id,{archived:false,version:2});
    assert.equal((await fetch(origin+again.path)).status,404);
  } finally {await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
