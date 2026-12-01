import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { InputError, textField } from './store.ts';

export interface AgentSource { ref:string; title:string }
export interface AgentAction { id:string; turnId:string; kind:string; input:Record<string,unknown>; status:'pending'|'applied'|'cancelled'; result?:any; createdAt:string }
export interface AgentTurn { id:string; channel:string; key:string; text:string; status:'running'|'complete'|'failed'; reply:string; sources:AgentSource[]; trace:{tool:string;ok:boolean}[]; createdAt:string }
export function agentStore(db:DatabaseSync, owner:string) {
  db.exec(`CREATE TABLE IF NOT EXISTS agent_turns(owner TEXT NOT NULL,id TEXT NOT NULL,channel TEXT NOT NULL,key TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,channel,key));
    CREATE TABLE IF NOT EXISTS agent_actions(owner TEXT NOT NULL,id TEXT NOT NULL,turn_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id));
    CREATE TABLE IF NOT EXISTS agent_config(owner TEXT PRIMARY KEY,payload TEXT NOT NULL);`);
  const decode=<T>(row:any):T|undefined=>row?JSON.parse(row.payload):undefined;
  const get=(id:string)=>decode<AgentTurn>(db.prepare('SELECT payload FROM agent_turns WHERE owner=? AND id=?').get(owner,id));
  const find=(channel:string,key:string)=>decode<AgentTurn>(db.prepare('SELECT payload FROM agent_turns WHERE owner=? AND channel=? AND key=?').get(owner,channel,key));
  const put=(turn:AgentTurn)=>db.prepare('UPDATE agent_turns SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(turn),owner,turn.id);
  const actions=(id?:string):AgentAction[]=>db.prepare('SELECT payload FROM agent_actions WHERE owner=?'+(id?' AND turn_id=?':'')+' ORDER BY rowid').all(...(id?[owner,id]:[owner])).map(row=>JSON.parse(row.payload as string));
  const putAction=(action:AgentAction)=>db.prepare('UPDATE agent_actions SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(action),owner,action.id);
  const config=():{enabled:boolean;version:number}=>decode(db.prepare('SELECT payload FROM agent_config WHERE owner=?').get(owner))??{enabled:false,version:0};
  return {find,get,actions,config,
    configure(enabled:boolean,version:number) {
      if(typeof enabled!=='boolean'||version!==config().version)throw new InputError('Configuración inválida o desactualizada. Recarga.');
      const value={enabled,version:version+1};db.prepare('INSERT INTO agent_config VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload').run(owner,JSON.stringify(value));return value;
    },
    begin(channel:string,key:string,text:string) {
      if(!['web','telegram'].includes(channel))throw new InputError('Canal no admitido.');
      text=textField(text,'Mensaje',4000);key=textField(key,'Clave',100);
      const prior=find(channel,key);if(prior){if(prior.text!==text)throw new InputError('Clave utilizada con otro contenido.');return prior;}
      const turn:AgentTurn={id:randomUUID(),channel,key,text,status:'running',reply:'',sources:[],trace:[],createdAt:new Date().toISOString()};
      db.prepare('INSERT INTO agent_turns VALUES(?,?,?,?,?)').run(owner,turn.id,channel,key,JSON.stringify(turn));return turn;
    },
    trace(id:string,tool:string,ok:boolean) {const turn=get(id);if(!turn)throw new InputError('Conversación no encontrada.');turn.trace.push({tool,ok});put(turn);},
    finish(id:string,status:'complete'|'failed',reply:string,sources:AgentSource[]) {
      const turn=get(id);if(!turn)throw new InputError('Conversación no encontrada.');
      put({...turn,status,reply,sources});
      if(status==='failed')for(const action of actions(id).filter(a=>a.status==='pending'))putAction({...action,status:'cancelled'});
      return get(id)!;
    },
    propose(turnId:string,kind:string,input:Record<string,unknown>) {
      const turn=get(turnId);if(!turn||turn.status!=='running')throw new InputError('Conversación no disponible.');
      const previous=actions(turnId),encoded=JSON.stringify(input);
      const same=previous.find(a=>a.kind===kind&&JSON.stringify(a.input)===encoded);if(same)return same;
      if(previous.length>=4)throw new InputError('Máximo cuatro propuestas por mensaje.');
      const action:AgentAction={id:randomUUID(),turnId,kind,input,status:'pending',createdAt:new Date().toISOString()};
      db.prepare('INSERT INTO agent_actions VALUES(?,?,?,?)').run(owner,action.id,turnId,JSON.stringify(action));return action;
    },
    validate<T>(work:()=>T):T {
      db.exec('SAVEPOINT agent_validate');
      try{return work();}finally{db.exec('ROLLBACK TO agent_validate; RELEASE agent_validate');}
    },
    decide(id:string,confirm:boolean,apply:(action:AgentAction)=>any) {
      db.exec('SAVEPOINT agent_decision');
      try {
        const action=decode<AgentAction>(db.prepare('SELECT payload FROM agent_actions WHERE owner=? AND id=?').get(owner,id));
        if(!action)throw new InputError('Propuesta no encontrada.');
        if(action.status==='cancelled'&&confirm)throw new InputError('La propuesta fue cancelada.');
        if(action.status!=='pending'){db.exec('RELEASE agent_decision');return action;}
        const saved:AgentAction=confirm?{...action,status:'applied',result:apply(action)}:{...action,status:'cancelled'};
        putAction(saved);db.exec('RELEASE agent_decision');return saved;
      }catch(error){db.exec('ROLLBACK TO agent_decision; RELEASE agent_decision');throw error;}
    },
  };
}
