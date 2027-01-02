/** What stands in a library container, and the page or map opened over the whole screen. */
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {LIBRARY_KIND,containerItems,studied,type ContainerId,type LibraryItem} from '../game/library';
import type {GameState} from '../game/types';
import {PLAN,siteById} from '../game/precinctData';
import {bookShown} from '../game/cellaFeatures';
import {MONASTERY_FLOOR} from '../game/monasteryData';
import {MonasteryMap} from './MonasteryMap';

export function LibraryShelf({state,container,onStudy}:{state:GameState;container:ContainerId;onStudy:(item:string)=>void}){
 const [open,setOpen]=useState<LibraryItem|null>(null);
 const [zoom,setZoom]=useState(false);
 const [asked,setAsked]=useState(false);
 const frame=useRef<HTMLDivElement>(null);
 // the big sheet opens over the place where the reader stands, not in its corner
 useLayoutEffect(()=>{
  const el=frame.current,at=siteById('cella')!;
  if(zoom&&el)el.scrollLeft=(at.x+at.w/2-PLAN.x0)/(PLAN.x1-PLAN.x0+1)*el.scrollWidth-el.clientWidth/2;
 },[zoom]);
 const show=(item:LibraryItem|null)=>{setOpen(item);setZoom(false);setAsked(false);};
 // what the list of the Cella hides does not stand on the shelf (cellaFeatures.ts)
 const items=containerItems(container).filter(item=>bookShown(state.floors[MONASTERY_FLOOR],item.id));
 return <>
  <ul className="lib-list" data-testid="library-shelf">{items.map(item=>
   <li key={item.id}><button type="button" className="fc08-action" data-testid={'library-'+item.id} onClick={()=>show(item)}>
    <small>{LIBRARY_KIND[item.kind]}{studied(state,item)?' · prostudováno':''}</small>{item.title}
   </button></li>)}</ul>
  {!items.length&&<small>Police jsou zatím prázdné.</small>}
  {/* out of the panel: it is moved with a transform and would hold the page inside itself */}
  {open&&createPortal(<div className="lib-reader" role="dialog" aria-label={open.title}>
   <div className="fc08-panel-head"><div><small>{open.latin}</small><strong>{open.title}</strong></div>
    <button type="button" className="fc08-close" aria-label="Vrátit na polici" onClick={()=>show(null)}>×</button></div>
   <div className="lib-body">
    <p className="lib-blurb">{open.blurb}</p>
    {open.pages?.map(p=><section key={p.heading??p.text}>{p.heading&&<h3>{p.heading}</h3>}<p>{p.text}</p></section>)}
    {open.map&&<>
     <button type="button" className="fc08-action" data-testid="library-zoom" onClick={()=>setZoom(z=>!z)}>{zoom?'Celý list':'Přiblížit'}</button>
     <div ref={frame} className={'lib-map-frame'+(zoom?' zoomed':'')}><MonasteryMap here="cella"/></div>
    </>}
    {open.study&&(studied(state,open)
     ?<p className="lib-done">Prostudováno. Formule Aranea má 2. úroveň: v pavoučím těle se klávesou F proměníš v matku.</p>
     :<div className="lib-study">
      {asked
       ?<><p>Studovat spis? Formule Aranea získá 2. úroveň.</p>
        <button type="button" className="fc08-action" data-testid="library-study-confirm" onClick={()=>{onStudy(open.id);setAsked(false);}}>Ano, studovat</button>
        <button type="button" className="fc08-action" onClick={()=>setAsked(false)}>Zatím ne</button></>
       :<button type="button" className="fc08-action" data-testid="library-study" onClick={()=>setAsked(true)}>Studovat spis</button>}
     </div>)}
   </div>
  </div>,document.fullscreenElement??document.body)}
 </>;
}
