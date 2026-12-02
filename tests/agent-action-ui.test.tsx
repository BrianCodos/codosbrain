import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AgentActionCard } from '../src/agent-action.tsx';

test('applied deletion shows a meaningful result without raw JSON or confirmation buttons',()=>{
 const html=renderToStaticMarkup(<AgentActionCard action={{id:'a',turnId:'t',kind:'manage_record',input:{scope:'events',operation:'delete',ref:'events:123',version:2,dataJson:'{}'},title:'Reunión de diseño',status:'applied',createdAt:'2026-12-01'}} busy={false}/>);
 assert.match(html,/Eliminar registro/);assert.match(html,/Eliminado/);assert.match(html,/Reunión de diseño/);
 assert.doesNotMatch(html,/dataJson|Confirmar cambio|version|Guardado/);
});
test('a pending edit shows only proposed fields and its clarification question',()=>{
 const html=renderToStaticMarkup(<AgentActionCard action={{id:'a',turnId:'t',kind:'manage_record',input:{scope:'events',operation:'edit',ref:'events:123',version:2,dataJson:JSON.stringify({title:'Nuevo título'})},title:'Reunión',authorization:{clarity:'needs_confirmation',instructionQuote:'Cambia la reunión',question:'¿Confirmas este título?'},status:'pending',createdAt:'2026-12-01'}} busy={false}/>);
 assert.match(html,/Nuevo título/);assert.match(html,/¿Confirmas este título\?/);assert.match(html,/Confirmar cambio/);assert.doesNotMatch(html,/dataJson/);
});

test('new invoice categories show user-facing labels and linked budget names',()=>{
 const html=renderToStaticMarkup(<AgentActionCard action={{id:'a',turnId:'t',kind:'manage_record',input:{scope:'categories',operation:'create',dataJson:JSON.stringify({name:'Pintura',budgetId:'$action:b',allocatedCop:'0',group:''})},title:'Pintura',status:'applied',createdAt:'2026-12-02'}} busy={false} referenceLabels={{'$action:b':'Arreglo apartamento'}}/>);
 assert.match(html,/Categoría/);assert.match(html,/Asignado/);assert.match(html,/0 COP/);assert.match(html,/Arreglo apartamento/);assert.doesNotMatch(html,/allocatedCop|\$action:|Servicio/);
});
