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
  res.set('X-Robots-Tag','noindex, nofollow, noarchive');
  res.set('Content-Security-Policy',"default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const view=store.finance.fromShare(String(req.params.token));if(!view){res.status(404).type('text').send('Enlace no disponible.');return;}
  const b=view.budget;
  res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/s/presupuestos/reader.css"><title>${escape(b.name)} · CodosBrain</title></head><body><main><p>CodosBrain · Presupuesto compartido</p><h1>${escape(b.name)}</h1><p>${escape(b.start)} — ${escape(b.end)}</p><dl><dt>Asignado</dt><dd>${money(b.limitCop)}</dd><dt>Ejecutado</dt><dd>${money(b.executedCop)}</dd></dl><div class="reader-table"><table><caption>Categorías del presupuesto</caption><thead><tr><th>Grupo</th><th>Categoría</th><th>Asignado</th><th>Gastos registrados</th></tr></thead><tbody>${view.categories.map(c=>`<tr><td>${escape(c.group)}</td><td>${escape(c.name)}</td><td>${money(c.allocatedCop)}</td><td>${money(c.spentCop)}</td></tr>`).join('')}</tbody></table></div></main></body></html>`);
 });
}
