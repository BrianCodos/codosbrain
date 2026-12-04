import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';

test('el formato persiste con el texto y una edición en texto plano descarta los rangos obsoletos',()=>{
  const store=openStore(':memory:');
  try {
    const format={size:'large',align:'justify',marks:[[0,4,1]]};
    const note=store.notes.create({title:'Idea',text:'Idea nueva',format,idempotencyKey:'demo'},'Web');
    assert.deepEqual(store.notes.get(note.id).format,format);
    assert.throws(()=>store.notes.edit(note.id,{format:{...format,marks:[[0,30,3]]},version:1}),/formato/i);
    const renamed=store.notes.edit(note.id,{title:'Otra',version:1});
    assert.deepEqual(renamed.format,format);
    assert.equal(store.notes.edit(note.id,{text:'Otro texto',version:2}).format,undefined);
  } finally {store.close();}
});
