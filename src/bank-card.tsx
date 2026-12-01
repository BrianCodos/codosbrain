import {Nfc} from 'lucide-react';
import type {FinanceRecord} from '../server/finance.ts';
export function BankCard({card}:{card:FinanceRecord}) {
 const brand=card.bank.toLowerCase().includes('bancolombia')?'bancolombia':card.bank.toLowerCase()==='nu'?'nu':'default';
 return <div className="bank-card" data-brand={brand} role="img" aria-label={`Vista de tarjeta ${card.bank} terminada en ${card.last4}`}>
  <div className="bank-card-top">{brand==='bancolombia'?<img className="bank-card-logo" src="/banks/bancolombia.svg" alt="Bancolombia"/>:<strong>{card.bank}</strong>}<span>{card.type==='credit'?'Crédito':'Débito'}</span></div>
  <div className="bank-card-chip-row" aria-hidden="true"><svg className="bank-card-chip" viewBox="0 0 48 36"><rect x="1" y="1" width="46" height="34" rx="7"/><path d="M17 1v10H1m30-10v10h16M17 35V25H1m30 10V25h16M17 11h14v14H17zM1 18h16m14 0h16"/></svg><Nfc/></div>
  <p className="bank-card-number">•••• •••• •••• {card.last4}</p>
  <div className="bank-card-bottom"><span>{card.name}</span>{card.network==='mastercard'?<span className="bank-card-mastercard" aria-label="Mastercard"><i/><i/></span>:<strong className="bank-card-network">{card.network==='visa'?'VISA':card.network==='amex'?'AMEX':card.network.toUpperCase()}</strong>}</div>
 </div>;
}
