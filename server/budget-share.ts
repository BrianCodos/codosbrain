import type {Express} from 'express';
import type {openStore} from './store.ts';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const money=(value:string)=>BigInt(value??'0').toLocaleString('es-CO')+' COP';
export function budgetShareRoutes(app:Express,store:ReturnType<typeof openStore>){
 app.get('/s/presupuestos/reader.css',(_req,res)=>res.type('css').send(readFileSync(resolve('src/tokens.css'),'utf8')+'\n'+readFileSync(resolve('src/shared-reader.css'),'utf8')));
 app.get('/api/budgets/:id/share',(req,res)=>res.json(store.finance.shareStatus(String(req.params.id))));
 app.post('/api/budgets/:id/share',(req,res)=>res.json(store.finance.setShare(String(req.params.id),req.body?.enabled)));
 app.get('/s/presupuestos/:token',(req,res)=>{
  res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');
  res.set('X-Robots-Tag','noindex, nofollow, noarchive');
  res.set('Content-Security-Policy',"default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const view=store.finance.fromShare(String(req.params.token));if(!view){res.status(404).type('html').send('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/s/presupuestos/reader.css"><title>Enlace no disponible · CodosBrain</title></head><body><main><p>CodosBrain · Presupuesto compartido</p><h1>Enlace no disponible</h1><p>El enlace puede haber sido revocado o el presupuesto archivado. Solicita un nuevo enlace al propietario.</p></main></body></html>');return;}
  const b=view.budget;
  res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/s/presupuestos/reader.css"><title>${escape(b.name)} · CodosBrain</title></head><body><main><header class="reader-heading"><p>CodosBrain · Presupuesto compartido</p><span class="reader-badge">Solo lectura</span></header><h1>${escape(b.name)}</h1><p>${escape(b.start)} — ${escape(b.end)}</p><dl><dt>Asignado</dt><dd>${money(b.limitCop)}</dd><dt>Ejecutado</dt><dd>${money(b.executedCop)}</dd><dt>Disponible</dt><dd>${money((BigInt(b.limitCop)-BigInt(b.executedCop)).toString())}</dd></dl><p>Consulta los importes y las categorías. Este enlace no permite modificar el presupuesto.</p><div class="reader-table"><table><caption>Categorías del presupuesto</caption><thead><tr><th>Grupo</th><th>Categoría</th><th>Asignado</th><th>Gastos registrados</th><th>Estado</th></tr></thead><tbody>${view.categories.map(c=>`<tr><td>${escape(c.group)}</td><td>${escape(c.name)}</td><td>${money(c.allocatedCop)}</td><td>${money(c.spentCop)}</td><td>${c.completed?'Completada':'En curso'}</td></tr>`).join('')}</tbody></table></div><footer class="reader-footer">Vista actualizada al abrir el enlace · El propietario puede revocar el acceso en cualquier momento.</footer></main></body></html>`);
 });
}
