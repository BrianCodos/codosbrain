import {useState} from 'react';
import {Globe2, Landmark} from 'lucide-react';
const issuers:Record<string,{name:string;image?:string}>={
 VOO:{name:'Vanguard',image:'/assets/issuers/vanguard.ico'},
 QQQM:{name:'Invesco',image:'/assets/issuers/invesco.png'},
 IBIT:{name:'iShares',image:'/assets/issuers/ishares.ico'},
 ETHA:{name:'iShares',image:'/assets/issuers/ishares.ico'},
 GOOGL:{name:'Google',image:'/assets/issuers/google.ico'},
 BKCH:{name:'Global X'},
};
export function AssetIcon({symbol}:{symbol:string}) {
 const issuer=issuers[symbol], [failed,setFailed]=useState('');
 return <span className="investment-symbol-icon" title={issuer?.name??symbol}>
  {issuer?.image&&failed!==issuer.image?<img src={issuer.image} alt={issuer.name} onError={()=>setFailed(issuer.image!)}/>:symbol==='BKCH'?<Globe2 aria-label="Global X"/>:<Landmark aria-label={issuer?.name??symbol}/>}
 </span>;
}
