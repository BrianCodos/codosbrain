import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ChatMedia} from '../src/chat-media.tsx';
test('Media reúne archivos compartidos sin duplicar ni depender de la memoria compactada',()=>{
 const file={id:'photo',name:'recibo.png',mimeType:'image/png',size:1200};
 const base={text:'Archivo',reply:'Recibido',createdAt:'2026-12-03T10:00:00Z',idempotencyKey:'test',attachments:[file]};
 const html=renderToStaticMarkup(<ChatMedia entries={[{...base,id:'first'},{...base,id:'second'}]} onClose={()=>{}}/>);
 assert.equal((html.match(/download=""/g)??[]).length,1);assert.match(html,/\/api\/documents\/photo\/file/);assert.match(html,/Vista previa de recibo.png/);
 assert.match(renderToStaticMarkup(<ChatMedia entries={[]} onClose={()=>{}}/>),/Todavía no has compartido archivos/);
});
