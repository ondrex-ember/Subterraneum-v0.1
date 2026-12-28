/** Tonikum síly: Scriptorium's `stamina_tonic`, down here. What it does and where it turns up. */
import {cloneState,appendLog} from './engine';
import {bagCount,changeBag} from './inventory';
import {placesUsed} from './stores';
import type {DungeonEnemy,GameState,PartyMember,WorldContainer} from './types';

export const TONIC='stamina_tonic' as const;
export const TONIC_HEAL=30;
/** Per cent. */
export const TONIC_DROP={olda:50,mother:35} as const;

/** The more wounded of those on their feet; the fallen are not raised by it. */
export function tonicTarget(s:Pick<GameState,'party'>):PartyMember|undefined{
 return [s.party.player,s.party.havel].filter(m=>m.hp>0&&m.hp<m.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
}
/** One vial from the bag into the more wounded one. Changes the given state. */
export function drinkTonic(s:GameState):{target:PartyMember;healed:number}|null{
 const target=tonicTarget(s);
 if(!target||bagCount(s,TONIC)<1)return null;
 changeBag(s,TONIC,-1);
 const before=target.hp;
 target.hp=Math.min(target.maxHp,target.hp+TONIC_HEAL);
 return {target,healed:target.hp-before};
}

/** Whose death may leave a vial behind: Olda's guardian of the first cave forge, and a mother spider of the cave. */
export function tonicSource(e:Pick<DungeonEnemy,'floor'|'sprite'|'id'|'look'>):keyof typeof TONIC_DROP|null{
 if(e.floor!==3)return null;
 if(e.sprite==='spider_mother')return 'mother';
 const olda=e.look?e.look==='fire_guardian_olda':e.id.startsWith('f:1,3:');
 return e.sprite==='fire_guardian'&&olda?'olda':null;
}

/** The vial found in the cocoon; it lies where the mother kept watch. */
export function cocoonOf(mother:DungeonEnemy):WorldContainer{
 const home=mother.spiderBrood;
 return {id:`box_${mother.id}`,kind:'cocoon',label:'Kokon pavoučí matky',subtitle:'V hedvábí uvízla lahvička. Komu patřila, se už nedozvíte.',
  floor:mother.floor,x:home?.homeX??mother.x,y:home?.homeY??mother.y,looted:false,sourceEnemyId:mother.id,
  items:[{id:`${mother.id}_${TONIC}`,item:TONIC,amount:1}]};
}

/** A loose brick above the flooded passage of the crypt. */
export const TONIC_BRICK={floor:2,x:4,y:0,lootId:'tonic_brick'} as const;
/** Puts the brick into the crypt, of a new game as of an older one. A floor somebody has rebuilt is left alone. */
export function installTonicBrick(s:Pick<GameState,'floors'>):void{
 const f=s.floors[TONIC_BRICK.floor];
 if(!f||f.width!==11||f.height!==29)return;
 const {x,y}=TONIC_BRICK,wall=f.tiles[y][x];
 if(wall.kind!=='wall'||wall.looseBrick||wall.loot||wall.note||wall.wallFacility||wall.catHole||f.tiles[y+1][x].kind!=='water')return;
 f.tiles[y][x]={...wall,looseBrick:true,loot:{id:TONIC_BRICK.lootId,label:'Zazděná lahvička tonika síly',collected:false,items:[{item:TONIC,amount:1}]}};
}

/** When the last daily vial was put into the chest; kept by this browser across expeditions. */
export const TONIC_DAY_KEY='subterraneum_tonic_day';
export const localDay=(d=new Date()):string=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
type DayStore=Pick<Storage,'getItem'|'setItem'>;
const browserStore=():DayStore|undefined=>{try{return window.localStorage;}catch{return undefined;}};

/** One vial a day waits in the chest of the Cella. Missed days do not add up, and one still lying there is not doubled. */
export function stockDailyTonic(s:GameState,day=localDay(),store:DayStore|undefined=browserStore()):GameState{
 const chest=s.monastery.chest;
 if(s.mode!=='playing'||s.activeInscription?.facility!=='chest'||!chest?.places||chest.items[TONIC]||!store)return s;
 if(placesUsed({...chest.items,[TONIC]:1})>chest.places)return s;
 try{
  if(store.getItem(TONIC_DAY_KEY)===day)return s;
  store.setItem(TONIC_DAY_KEY,day);
 }catch{return s;}
 const next=cloneState(s);
 next.monastery.chest!.items[TONIC]=1;
 appendLog(next,'loot','V truhle stojí čerstvá lahvička tonika síly.');
 return next;
}
