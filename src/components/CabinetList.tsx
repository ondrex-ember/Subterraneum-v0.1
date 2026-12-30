import {CABINET_STOCK,type CabinetId} from '../game/cabinets';
import {BAG_PLACES,bagCount,bagPlacesUsed,fitsInBag,lentCount} from '../game/inventory';
import {itemDef,itemName} from '../game/itemCatalog';
import type {HomeAction} from '../game/monasteryData';
import type {GameState} from '../game/types';
import {ItemIcon} from './ItemIcon';

/** What hangs in a cabinet of the Cella. It never runs out; a piece taken is lent until it is given back. */
export function CabinetList({state,which,onAction}:{state:GameState;which:CabinetId;onAction:(a:HomeAction)=>void}){
 const used=bagPlacesUsed(state);
 return <div className="store-transfer" data-testid={'cabinet-'+which}>
  <h4>Ve skříni <b data-full={used>=BAG_PLACES||undefined}>batoh {used} / {BAG_PLACES} míst</b></h4>
  <ul>{CABINET_STOCK[which].map(id=>{
   const inBag=bagCount(state,id),lent=lentCount(state,id),fits=fitsInBag(state,[{item:id,amount:1}]);
   const note=[inBag&&'v batohu ×'+inBag,lent&&'půjčeno ×'+lent,!fits&&'v batohu není místo',lent&&!inBag&&'nejdřív sundej'].filter(Boolean).join(' · ');
   return <li key={id}>
    <ItemIcon name={itemDef(id).icon}/>
    <span><strong>{itemName(id)}</strong>{note&&<small>{note}</small>}</span>
    <button type="button" disabled={!fits} aria-label={'Vzít: '+itemName(id)} onClick={()=>onAction({kind:'take',item:id})}>Vzít</button>
    <button type="button" disabled={!lent||!inBag} aria-label={'Vrátit: '+itemName(id)} onClick={()=>onAction({kind:'giveBack',item:id})}>Vrátit</button>
   </li>;
  })}</ul>
 </div>;
}
