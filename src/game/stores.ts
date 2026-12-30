import {cloneState} from './engine';
import {bondedCat,hasGift,pocketPlaces} from './catBond';
import {bagCount,changeBag,fitsInBag,ownCount} from './inventory';
import {ITEM_IDS,itemDef,itemName,type ItemId} from './itemCatalog';
import type {GameState} from './types';

/** Two places besides the bag: the cat's pocket goes along, the chest in the Foculus stays and remembers. */
export type StoreId='pocket'|'chest';
export type Stock=Partial<Record<ItemId,number>>;
export interface HomeChest {places:number;items:Stock}
/** Small finds without a place in the bag take one here, so that they can be kept safe as well. */
const LOOSE:ItemId[]=['antimony','forbidden_folio'];
/** Given for nothing at every start; what waits in the chest is taken off. The same as in createInitialGameState. */
export const FREE_SUPPLIES:Stock={bandage:3,smoke_pellet:2,lockpick:2};
const freeIds=Object.keys(FREE_SUPPLIES) as ItemId[];

export const storePlaces=(id:ItemId,n:number)=>Math.ceil(n/(itemDef(id).stack||5));
export const placesUsed=(items:Stock)=>(Object.keys(items) as ItemId[]).reduce((sum,id)=>sum+storePlaces(id,items[id]!),0);
export const storeItems=(s:GameState,which:StoreId):Stock=>(which==='pocket'?s.catBond?.pocket:s.monastery.chest?.items)??{};
export const storeSize=(s:GameState,which:StoreId):number=>which==='pocket'?(s.catBond&&!s.catBond.locked?pocketPlaces(s.catBond):0):s.monastery.chest?.places??0;
/** Scriptorium has no place for these: what is left in the chest waits there, the rest is gone with the expedition. */
export const staysBelow=(id:ItemId)=>id!=='flint_steel'&&(!!itemDef(id).localOnly||id in FREE_SUPPLIES);
/** What the chest remembers for the next game. Without Scriptorium there are no stores above, so the tonic waits there too. */
export const staysHome=(s:Pick<GameState,'launch'>,id:ItemId)=>staysBelow(id)||!s.launch&&id==='stamina_tonic';

/** Why this thing cannot go in at all; null = it can. */
export function storeRefuses(which:StoreId,id:ItemId):string|null{
 if(itemDef(id).stack===0&&!LOOSE.includes(id))return 'Tohle si nech po ruce.';
 if(id==='ember_coal')return which==='pocket'?'Pálí. Zkus to a uvidíš drápy.':'Žhavý uhlík do dřevěné truhly nepatří.';
 if(which==='chest'&&(id==='raw_meat'||id==='cave_mushroom'))return 'Do rána by se zkazilo. Nejdřív to upeč.';
 return null;
}
export function storeOpen(s:GameState,which:StoreId):boolean{
 if(s.mode!=='playing'||s.activeEnemyId)return false;
 return which==='pocket'?!!bondedCat(s):s.floor===-1&&s.activeInscription?.facility==='chest';
}
/** Moves up to `amount` pieces, as many as there is room for. */
export function moveStock(state:GameState,which:StoreId,id:ItemId,amount:number,into:'store'|'bag'):GameState{
 if(!storeOpen(state,which)||!ITEM_IDS.includes(id))return state;
 // What was lent from a cabinet stays with the party: stored away, it would pass for its own later
 const items=storeItems(state,which),have=into==='store'?Math.min(bagCount(state,id),ownCount(state,id)):items[id]??0;
 if(into==='store'&&storeRefuses(which,id))return state;
 let n=Math.min(Math.floor(amount),have);
 const fits=(k:number)=>into==='bag'?fitsInBag(state,[{item:id,amount:k}]):placesUsed({...items,[id]:(items[id]??0)+k})<=storeSize(state,which);
 while(n>0&&!fits(n))n--;
 if(n<1)return state;
 const next=cloneState(state),target=storeItems(next,which);
 const left=(items[id]??0)+(into==='store'?n:-n);
 if(left>0)target[id]=left;else delete target[id];
 changeBag(next,id,into==='store'?-n:n);
 if(id==='sling'&&!bagCount(next,'sling'))delete next.slingReady;
 return next;
}
/** What she carries home in her teeth when the party falls: the first places of the pocket, one per level, that are of use above. */
export function pocketSaved(s:GameState):Stock{
 const out:Stock={},b=s.catBond;if(!b||b.locked)return out;
 let left:number=b.level+(hasGift(b,'save2')?2:0);
 for(const id of Object.keys(b.pocket) as ItemId[]){
  if(staysBelow(id))continue;
  const places=Math.min(left,storePlaces(id,b.pocket[id]!));
  if(places>0)out[id]=Math.min(b.pocket[id]!,places*(itemDef(id).stack||5));
  left-=places;
 }
 return out;
}
/** Things that would be lost if the expedition ended now, although there is a chest for them. Free supplies only when there are more than the next start gives anyway. */
export function leftOutside(s:GameState):string[]{
 const room=storeSize(s,'chest');if(!room)return [];
 const names=new Set<string>(),add=(id:ItemId)=>{if(staysHome(s,id)&&!storeRefuses('chest',id)&&!(id in FREE_SUPPLIES)&&(ownCount(s,id)>0||!!s.catBond?.pocket[id]))names.add(itemName(id));};
 for(const from of [s.bag,s.catBond?.pocket??{}])for(const id of Object.keys(from) as ItemId[])add(id);
 for(const id of freeIds){const out=bagCount(s,id)+(s.catBond?.pocket[id]??0);if(out&&out+(s.monastery.chest!.items[id]??0)>FREE_SUPPLIES[id]!)names.add(itemName(id));}
 for(const c of s.containers)if(c.floor===-1)for(const i of c.items)if(i.item!=='grose'&&i.item!=='dust')names.add(itemName(i.item));
 return [...names];
}
/** The chest already holds some of the free supplies: only the rest is given. Changes the given state. */
export function openChest(s:GameState,chest:HomeChest):void{
 s.monastery.chest={places:chest.places,items:{...chest.items}};
 for(const id of freeIds){
  const less=Math.min(bagCount(s,id),chest.items[id]??0);
  if(!less)continue;
  changeBag(s,id,-less);
  if(s.startedWith?.items[id])s.startedWith.items[id]!-=less;
 }
}
