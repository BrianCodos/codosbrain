import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {Cards} from '../src/cards.tsx';
test('tarjeta de presentación bancaria aparece sin guardar ni mezclar ejemplos con las tarjetas propias',()=>{
 let writes=0;const props={accounts:[],save:async()=>{writes++;}};
 const empty=renderToStaticMarkup(<Cards {...props} rows={[]}/>);
 assert.match(empty,/aria-label="Vista de tarjeta Bancolombia/);
 assert.match(empty,/•••• 4821/);assert.match(empty,/Día 15/);assert.match(empty,/Día 5/);
 assert.doesNotMatch(empty,/Añade una tarjeta/);assert.equal(writes,0);
 const actual=renderToStaticMarkup(<Cards {...props} rows={[{id:'own',version:1,createdAt:'',name:'Personal',bank:'Nu',network:'mastercard',type:'credit',last4:'1234'}]}/>);
 assert.match(actual,/Vista de tarjeta Nu/);assert.doesNotMatch(actual,/4821|Bancolombia/);assert.equal(writes,0);
});
