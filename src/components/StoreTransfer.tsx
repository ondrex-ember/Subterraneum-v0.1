import {BAG_PLACES,bagCount,bagPlacesUsed,lentCount,ownCount} from '../game/inventory';
import {ITEM_IDS,itemDef,itemName,type ItemId} from '../game/itemCatalog';
import {moveStock,placesUsed,pocketSaved,storeItems,storeOpen,storeRefuses,storeSize,type StoreId} from '../game/stores';
import type {GameState} from '../game/types';
import {ItemIcon} from './ItemIcon';

export type MoveItem=(which:StoreId,id:ItemId,amount:number,into:'store'|'bag')=>void;

/** The bag and one other place side by side: the cat's pocket, or the chest. One piece or the whole pile at a time. */
export function StoreTransfer({state,which,onMove}:{state:GameState;which:StoreId;onMove:MoveItem}){
 const items=storeItems(state,which),size=storeSize(state,which),used=placesUsed(items),open=storeOpen(state,which);
 const kept=(Object.keys(items) as ItemId[]),bag=ITEM_IDS.filter(id=>bagCount(state,id)>0&&!(itemDef(id).stack===0&&storeRefuses(which,id)));
 const saved=which==='pocket'?pocketSaved(state):{};
 const row=(id:ItemId,n:number,into:'store'|'bag')=>{
  const refused=into==='store'?storeRefuses(which,id):null,fits=moveStock(state,which,id,1,into)!==state;
  const lent=into==='store'&&lentCount(state,id)>0&&!ownCount(state,id)?'Půjčené ze skříně v Celle, sem nepatří.':null;
  const why=refused??lent??(open&&!fits?(into==='bag'?'V batohu není místo.':which==='pocket'?'Kapsa je plná.':'Truhla je plná.'):null);
  const word=into==='store'?'Uložit':'Vzít';
  return <li key={id}>
   <ItemIcon name={itemDef(id).icon}/>
   <span><strong>{itemName(id)} <b>×{n}</b></strong>{why?<small>{why}</small>:into==='bag'&&saved[id]?<small data-safe="true">Zachrání ×{saved[id]}, i když padnete</small>:null}</span>
   <button type="button" disabled={!open||!fits} aria-label={`${word}: ${itemName(id)}, 1 kus`} onClick={()=>onMove(which,id,1,into)}>{word}</button>
   {n>1&&<button type="button" disabled={!open||!fits} aria-label={`${word}: ${itemName(id)}, vše`} onClick={()=>onMove(which,id,n,into)}>Vše</button>}
  </li>;
 };
 return <div className="store-transfer" data-testid={'store-'+which}>
  <h4>{which==='pocket'?'V kapse':'V truhle'} <b data-full={used>=size||undefined}>{used} / {size} míst</b></h4>
  {kept.length?<ul>{kept.map(id=>row(id,items[id]!,'bag'))}</ul>:<p>Zatím prázdná.</p>}
  <h4>V batohu <b data-full={bagPlacesUsed(state)>=BAG_PLACES||undefined}>{bagPlacesUsed(state)} / {BAG_PLACES} míst</b></h4>
  {bag.length?<ul>{bag.map(id=>row(id,bagCount(state,id),'store'))}</ul>:<p>Batoh je prázdný.</p>}
 </div>;
}
