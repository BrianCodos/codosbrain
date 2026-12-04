import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createApp } from '../server/app.ts';
import { openStore } from '../server/store.ts';
import { hashPassword } from '../server/access.ts';

test('private API requires login, per-session CSRF and revokes access on logout', async () => {
  const store = openStore(':memory:');
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as {port:number}).port}`;
  const password = 'synthetic access password';
  const passwordHash = await hashPassword(password);
  server.on('request', createApp(store, { origin, access: { passwordHash, secure: false } }));
  const post = (path: string, body: unknown, headers = {}) => fetch(origin + path, { method:'POST', headers:{ Origin:origin, 'Content-Type':'application/json', ...headers }, body:JSON.stringify(body) });
  try {
    for (const path of ['/api/state', '/api/finance', '/api/connections', '/api/chat-memory', '/api/bot', '/api/pappy/records', '/api/usage', '/api/health-profile','/api/clinical?subject=self']) assert.equal((await fetch(origin + path)).status, 401);
    const anonymous = await (await fetch(origin + '/api/session')).json() as any;
    assert.equal(anonymous.authenticated, false); assert.equal(anonymous.token, undefined);
    assert.equal((await post('/api/access/login', {password}, {Origin:'https://evil.example'})).status, 403);
    assert.equal((await post('/api/access/login', {password:'wrong'})).status, 401);
    const login = await post('/api/access/login', {password});
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Lax/);
    const headers = {Cookie:cookie.split(';')[0]};
    const session = await (await fetch(origin+'/api/session', {headers})).json() as any;
    assert.equal(session.authenticated, true); assert.ok(session.token);
    assert.equal((await fetch(origin+'/api/state', {headers})).status, 200);
    assert.equal((await post('/api/chat', {text:'/ayuda', idempotencyKey:'private'}, headers)).status, 403);
    assert.equal((await post('/api/chat', {text:'/ayuda', idempotencyKey:'private'}, {...headers,'X-CodosBrain-Token':session.token})).status, 201);
    const medical=await fetch(origin+'/api/health-profile',{headers});
    assert.equal(medical.headers.get('cache-control'),'no-store');
    const profile=await medical.json() as any;
    assert.equal(profile.version,0);
    assert.equal((await post('/api/health-profile',{...profile,eps:'Prueba'},headers)).status,403);
    assert.equal((await post('/api/health-profile',{...profile,eps:'Prueba'},{...headers,'X-CodosBrain-Token':session.token})).status,200);
    assert.equal((await (await fetch(origin+'/api/health-profile',{headers})).json() as any).eps,'Prueba');
    const clinicalHeaders={...headers,'X-CodosBrain-Token':session.token};
    const clinical=await fetch(origin+'/api/clinical?subject=self',{headers});assert.equal(clinical.status,200);assert.equal(clinical.headers.get('cache-control'),'no-store');
    assert.equal((await fetch(origin+'/api/clinical?subject=child:missing',{headers})).status,400);
    const upload={subject:'self',file:{name:'prueba.txt',mimeType:'text/plain',data:Buffer.from('Sin alergias conocidas.').toString('base64'),idempotencyKey:'clinical-http'},text:'Sin alergias conocidas.',date:'2026-12-01',authorized:true};
    assert.equal((await post('/api/clinical/upload',upload,headers)).status,403);
    const savedClinical=await post('/api/clinical/upload',upload,clinicalHeaders);assert.equal(savedClinical.status,200);const clinicalData=await savedClinical.json() as any;
    assert.equal(clinicalData.sources.length,1);assert.equal((await fetch(origin+'/api/documents/'+clinicalData.sources[0].fileId+'/file')).status,401);
    assert.equal((await post('/api/clinical/summary',{subject:'self'},clinicalHeaders)).status,400);
    assert.equal((await post('/api/clinical/authorize',{subject:'self',id:clinicalData.sources[0].id,authorized:false},clinicalHeaders)).status,200);
    const another = await post('/api/access/login', {password});
    const second = await another.json() as any;
    assert.notEqual(session.token, second.token);
    assert.equal((await post('/api/access/logout', {}, {...headers,'X-CodosBrain-Token':second.token})).status, 403);
    assert.equal((await post('/api/access/logout', {}, {...headers,'X-CodosBrain-Token':session.token})).status, 200);
    assert.equal((await fetch(origin+'/api/state', {headers})).status, 401);
  } finally { await new Promise<void>(resolve => server.close(()=>resolve())); store.close(); }
});

test('HTTPS origin uses a secure host-only cookie; forwarded headers cannot bypass origin or login guards', async () => {
  const store=openStore(':memory:');const server=createServer();
  const origin='https://brain.example.com';const password='another synthetic passphrase';
  const passwordHash=await hashPassword(password);
  server.on('request',createApp(store,{origin,access:{passwordHash,secure:true}}));
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=(server.address() as {port:number}).port;
  const send=(path:string,method='GET',body='',headers:Record<string,string>={})=>new Promise<{status:number;headers:import('node:http').IncomingHttpHeaders;body:any}>((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port,path,method,headers:{Host:'brain.example.com',Origin:origin,'Content-Type':'application/json',...headers}},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode!,headers:res.headers,body:JSON.parse(data)}));});req.on('error',reject);req.end(body);
  });
  try {
    assert.equal((await send('/api/state','GET','',{'X-Forwarded-For':'127.0.0.1','X-Forwarded-Host':'brain.example.com'})).status,401);
    assert.equal((await send('/api/state','GET','',{Host:'evil.example','X-Forwarded-Host':'brain.example.com'})).status,403);
    const login=await send('/api/access/login','POST',JSON.stringify({password}));
    assert.equal(login.status,200);
    const cookie=login.headers['set-cookie']![0];
    assert.match(cookie,/^__Host-codos_session=/);assert.match(cookie,/; Secure/);assert.doesNotMatch(cookie,/Domain=/);
    assert.equal(login.headers['strict-transport-security'],'max-age=31536000');
    assert.equal((await send('/API/state')).status,401);
    assert.equal((await send('/api/state','GET','',{Cookie:cookie.split(';')[0]})).status,200);
    for(let i=0;i<9;i++) assert.equal((await send('/api/access/login','POST','{}')).status,401);
    assert.equal((await send('/api/access/login','POST',JSON.stringify({password}))).status,429);
  } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));store.close();}
});
