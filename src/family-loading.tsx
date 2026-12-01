import {useSyncExternalStore,type ReactNode} from 'react';
import {getInitialLoadCount,subscribeInitialLoads} from './pappy/local-db.ts';
import {LoadingState} from './loading.tsx';
/** Children stay mounted to fetch their collections; polling never replaces existing content. */
export function FamilyLoading({children}:{children:ReactNode}) {
 const loading=useSyncExternalStore(subscribeInitialLoads,getInitialLoadCount,()=>0)>0;
 return <div aria-busy={loading}>{loading&&<LoadingState variant="page" label="Cargando registros familiares…"/>}<div hidden={loading} className="ui-load-reveal">{children}</div></div>;
}
