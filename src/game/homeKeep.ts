import {PUBLIC_EDITION,SLOT} from './edition';
import {BOND_MAX,catBondNow,joinCat,NAMELESS,SCROLL_IDS,strayCat,type CatLevel,validCatMemory,validStock,type CatMemory,type CatMood} from './catBond';
import {openChest,staysHome,type Stock} from './stores';
import type {ItemId} from './itemCatalog';
import type {GameState} from './types';

/** Memory of a standalone game: the bond with the cat and the chest in the Foculus. A linked expedition leaves both to Scriptorium. */
export const HOME_KEY='subterraneum_home_v1'+SLOT;
/** The chest of a standalone game is the small one. */
export const LOCAL_CHEST=24;
export interface HomeKeep {cat:CatMemory;chest:Stock}
const empty=():HomeKeep=>({cat:{bond:0,level:1,scrolls:[],lore:[]},chest:{}});
export const validHome=(v:any):v is HomeKeep=>typeof v==='object'&&v!==null&&validCatMemory(v.cat)&&validStock(v.chest);
function readHome():HomeKeep{
 try{
  const v=JSON.parse(window.localStorage.getItem(HOME_KEY)??'null');
  return validHome(v)?v:empty();
 }catch{return empty();}
}
/** The part of the chest that waits for the next expedition; the rest went up to the stores. */
export function chestKept(s:GameState):Stock{
 return Object.fromEntries(Object.entries(s.monastery.chest?.items??{}).filter(([id])=>staysHome(s,id as ItemId)));
}
/** `?felis=1` to `?felis=5` puts her on that level with all four scrolls in hand, in a new standalone game as well as in one
 * that is being continued, to try the powers and the ritual. Such an expedition is not remembered at home. */
function trialLevel():CatLevel|null{
 const n=typeof window==='undefined'||PUBLIC_EDITION?NaN:Number(new URLSearchParams(window.location?.search).get('felis'));
 return [1,2,3,4,5].includes(n)?n as CatLevel:null;
}
function tryLevel(s:GameState,level:CatLevel):void{
 const b=s.catBond!;delete b.locked;delete b.trip.giant;delete b.trip.glow;
 Object.assign(b,{level,bond:BOND_MAX,scrolls:[...SCROLL_IDS],trial:level});callCat(s);
}
/** Gives a state its cat and chest once: a new game, or an expedition saved before they existed. */
export function moveIn(state:GameState):GameState{
 if(state.mode==='title')return state;
 const trial=trialLevel();
 if(state.catBond){
  // Once for each asked level, so that a scroll read afterwards still lifts her
  if(!trial||state.launch||state.mode==='gameover'||state.catBond.trial===trial)return state;
  const next=structuredClone(state);tryLevel(next,trial);return next;
 }
 const next=structuredClone(state);
 if(state.launch){next.catBond=strayCat();return next;}
 const home=readHome();
 joinCat(next,{...home.cat,name:NAMELESS,coat:'black',mood:(['playful','hunting','mystic'] as CatMood[])[state.seed%3]});
 if(trial)tryLevel(next,trial);else if(home.cat.bond>0)callCat(next);
 if(state.steps===0&&state.mode==='playing')openChest(next,{places:LOCAL_CHEST,items:home.chest});
 else next.monastery.chest={places:LOCAL_CHEST,items:home.chest};
 return next;
}
/** She has already chosen him, so she does not wait in the Foculus. */
export function callCat(s:GameState):void{
 s.friendlyCat={...s.friendlyCat!,following:true,floor:s.floor,x:s.x,y:s.y};
}
/** Written when the expedition ends, also badly. */
export function rememberHome(s:GameState):void{
 const b=s.catBond;if(s.mode!=='gameover'||s.launch||!b||b.locked||b.trial)return;
 try{window.localStorage.setItem(HOME_KEY,JSON.stringify({cat:{bond:catBondNow(b),level:b.level,scrolls:b.scrolls,lore:b.lore,gifts:b.gifts??[]},chest:chestKept(s)} satisfies HomeKeep));}catch{/* the game goes on without the memory */}
}
