import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { agentStore } from '../server/agent-store.ts';

test('agent turns and reviewed actions are persistent, idempotent and transactional', () => {
  const db=new DatabaseSync(':memory:');const agent=agentStore(db,'local');
  try {
    const turn=agent.begin('web','request-1','Guarda un recuerdo');
    assert.equal(agent.begin('web','request-1','Guarda un recuerdo').id,turn.id);
    assert.throws(()=>agent.begin('web','request-1','Otro texto'),/contenido/);
    const action=agent.propose(turn.id,'remember',{text:'Recuerdo explícito'});
    assert.equal(agent.actions(turn.id)[0].status,'pending');
    db.exec('CREATE TABLE action_test(value TEXT)');
    assert.throws(()=>agent.decide(action.id,true,()=>{db.exec("INSERT INTO action_test VALUES('rollback')");throw new Error('failure');}));
    assert.equal(db.prepare('SELECT * FROM action_test').all().length,0);
    let calls=0;
    const first=agent.decide(action.id,true,()=>{calls++;return {id:'saved'};});
    assert.equal(first.status,'applied');
    assert.equal(agent.decide(action.id,true,()=>{calls++;return {};}).result.id,'saved');
    assert.equal(calls,1);
    const second=agent.propose(turn.id,'remember',{text:'Otra cosa'});
    agent.decide(second.id,false,()=>assert.fail());
    assert.throws(()=>agent.decide(second.id,true,()=>assert.fail()),/cancelada/);
    agent.finish(turn.id,'complete','Respuesta guardada',[]);
    assert.equal(agentStore(db,'local').find('web','request-1')?.reply,'Respuesta guardada');
    assert.equal(agentStore(db,'other').actions(turn.id).length,0);
  } finally {db.close();}
});
