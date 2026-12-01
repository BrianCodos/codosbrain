import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { AgentTools } from '../server/agent-tools.ts';

test('chat memory deletion stays deleted after compaction; Violeta changes preserve reference integrity',()=>{
 const store=openStore(':memory:');let n=0;
 const change=(scope:string,operation:string,data:any={},id='',version=0)=>{
  const tools=new AgentTools(store),turn=store.agent.begin('web','t'+n++,'Gestiona el registro');const ref=id?scope+':'+id:'';
  if(ref)tools.read('get_record',{ref},turn.id);
  const action=tools.propose(turn.id,'manage_record',{scope,operation,ref,version,dataJson:JSON.stringify(data),clarity:'clear',instructionQuote:turn.text,question:''});
  store.agent.finish(turn.id,'complete','',[]);return tools.decide(action.id,true).result;
 };
 try {
  store.sendCommand({text:'Dato de prueba',idempotencyKey:'m'});const doc=store.chatMemory.list()[0];
  change('chat_memories','delete',{},doc.id,doc.version);store.chatMemory.compact(store.listChat());assert.equal(store.chatMemory.list().length,0);
  const note=change('chat_memories','create',{summary:'Nota manual'});assert.equal(note.summary,'Nota manual');
  const edited=change('chat_memories','edit',{summary:'Nota corregida'},note.id,note.version);assert.equal(edited.summary,'Nota corregida');
  change('violeta','create',{path:'users/test',data:{uid:'test',displayName:'Responsable'}});
  change('violeta','create',{path:'children/child',data:{name:'Perfil de prueba',parentIds:['test']}});
  assert.throws(()=>change('violeta','delete',{},'users/test',1),/vinculad/i);
  const appointment=change('violeta','create',{path:'children/child/appointments/a',data:{title:'Cita',date:'2026-12-01'}});
  const revised=change('violeta','edit',{data:{title:'Cita revisada'}},appointment.path,appointment.version);assert.equal(revised.data.title,'Cita revisada');
  change('violeta','delete',{},revised.path,revised.version);assert.equal(store.pappy.get(revised.path),undefined);
  const recreated=change('violeta','create',{path:revised.path,data:{title:'Otra cita',date:'2026-12-02'}});
  assert.ok(recreated.version>revised.version);change('violeta','delete',{},recreated.path,recreated.version);
  change('violeta','delete',{},'children/child',1);change('violeta','delete',{},'users/test',1);
  const settings=new AgentTools(store).read('get_record',{ref:'personality:bot'});
  change('personality','edit',{instructions:'Responde breve'},'bot',JSON.parse(settings.content).version);
  assert.equal(store.chatMemory.personality().instructions,'Responde breve');
 }finally{store.close();}
});
test('deleting incorporated information is local, versioned, and does not reimport the same message',()=>{
 const store=openStore(':memory:');try {
  const mail={account:'test@example.test',id:'mail1',threadId:'thread1',subject:'Nota',from:'test@example.test',receivedAt:'2026-12-01T10:00:00Z',text:'Nota de prueba',attachments:false,truncated:false};
  store.information.enqueue([mail]);const row=store.information.list()[0];
  const tools=new AgentTools(store),turn=store.agent.begin('web','remove-info','Borra la información Nota');const ref='information:'+row.key;
  const record=tools.read('get_record',{ref},turn.id);const data=JSON.parse(record.content);
  const action=tools.propose(turn.id,'manage_record',{scope:'information',operation:'delete',ref,version:data.version,dataJson:'{}',clarity:'clear',instructionQuote:turn.text,question:''});
  store.agent.finish(turn.id,'complete','',[]);tools.decide(action.id,true);
  store.information.enqueue([mail]);assert.equal(store.information.list().length,0);
 }finally{store.close();}
});
