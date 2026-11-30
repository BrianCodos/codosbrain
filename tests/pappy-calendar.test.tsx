import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarView } from '../src/pappy/components/CalendarView.tsx';
import { DashboardOverview } from '../src/pappy/components/DashboardOverview.tsx';
test('Pappy usa el calendario compartido y selección de día accesible en resumen y custodia',()=>{
 const props={childId:'c',parentIds:['p'],currentUser:{uid:'p'}};
 for(const view of [<CalendarView {...props}/>,<DashboardOverview {...props} setActiveTab={()=>{}}/>]){
  const html=renderToStaticMarkup(view);
  assert.match(html,/aria-label="Calendario mensual"/);
  assert.match(html,/aria-label="\d{4}-\d{2}-\d{2}, \d+ eventos"/);
 }
});
