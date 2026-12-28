import {createEnemyPreset,isSpecies,speciesOf,type SpeciesId} from './enemyCatalog';
import type {DungeonEnemy,GameState,LocationId} from './types';
import {tileAt} from './world/worldStore';

/** Creatures that wait until the party lets them out: a crate that bursts, or a cage in the Bestiary.
 * A crate blocks its tile while it is whole. Pure data and queries; the engine does the logging. */
export type CrateTrigger='use'|'near'|'both';
export interface EnemyCrate{
 id:string; floor:LocationId; x:number; y:number;
 species:SpeciesId; count:number;
 /** [F] in front of it, coming within one step of it, or whichever happens first. */
 trigger:CrateTrigger;
 opened:boolean;
 /** For trying things out: what comes out gives no experience and leaves nothing behind. */
 training?:true;
}
export const CRATE_MAX=4;
export const CRATE_TRIGGERS:Record<CrateTrigger,string>={use:'jen [F]',near:'jen přiblížením',both:'[F] nebo přiblížením'};
export const validCrate=(v:unknown):v is EnemyCrate=>{
 if(typeof v!=='object'||v===null)return false;
 const c=v as Record<string,unknown>,int=(n:unknown)=>Number.isSafeInteger(n);
 return typeof c.id==='string'&&int(c.floor)&&int(c.x)&&int(c.y)&&isSpecies(c.species)&&c.species!=='stone_giant'&&int(c.count)&&(c.count as number)>=1&&(c.count as number)<=CRATE_MAX
  &&Object.hasOwn(CRATE_TRIGGERS,c.trigger as string)&&typeof c.opened==='boolean'&&(c.training===undefined||c.training===true);
};
export const crateAt=(state:Pick<GameState,'crates'>,floor:LocationId,x:number,y:number):EnemyCrate|undefined=>
 state.crates?.find(c=>!c.opened&&c.floor===floor&&c.x===x&&c.y===y);

const OPEN=new Set(['floor','door_open','secret_open','water','gas','alcove','inscription']);
const SIDES=[[0,-1],[1,0],[0,1],[-1,0]] as const;
/** Free tiles around the crate, its own first, nearest next; never the party's tile and never through a grate. */
function room(state:GameState,crate:EnemyCrate,wanted:number):{x:number;y:number}[]{
 const seen=new Set([crate.x+','+crate.y]),queue=[{x:crate.x,y:crate.y}],free:{x:number;y:number}[]=[];
 for(let i=0;i<queue.length&&free.length<wanted&&i<40;i++){
  const p=queue[i],party=p.x===state.x&&p.y===state.y;
  if(!party&&!state.enemies.some(e=>!e.defeated&&e.floor===crate.floor&&e.x===p.x&&e.y===p.y)&&(i===0||!crateAt(state,crate.floor,p.x,p.y)))free.push(p);
  for(const [dx,dy] of SIDES){
   const n={x:p.x+dx,y:p.y+dy},k=n.x+','+n.y;
   if(seen.has(k)||!OPEN.has(tileAt(state,crate.floor,n.x,n.y)?.kind??'wall'))continue;
   seen.add(k);queue.push(n);
  }
 }
 return free;
}
/** Breaks the crate in the given (already cloned) state and returns what came out. */
export function burstCrate(state:GameState,crate:EnemyCrate):DungeonEnemy[]{
 crate.opened=true;
 const out=room(state,crate,crate.count).map((p,i)=>{
  const e=createEnemyPreset(crate.species,crate.floor,p.x,p.y,`${crate.id}_${i}`);
  if(crate.training)asTraining(e);
  return e;
 });
 state.enemies.push(...out);
 return out;
}
export function asTraining(e:DungeonEnemy):DungeonEnemy{e.training=true;e.xpReward=0;e.loot=[];return e;}
/** The whole crate within one step that opens by itself. */
export const crateSensing=(state:GameState):EnemyCrate|undefined=>
 state.crates?.find(c=>!c.opened&&c.floor===state.floor&&c.trigger!=='use'&&Math.abs(c.x-state.x)+Math.abs(c.y-state.y)<=1);
export const crateLabel=(c:EnemyCrate):string=>`${speciesOf(c.species).label}${c.count>1?` ×${c.count}`:''}`;

/** A cage holds as long as no way leads out of it. Opening its grate frees the creature, closing it again holds it. */
export function isCaged(state:GameState,e:DungeonEnemy):boolean{
 if(!e.caged)return false;
 const seen=new Set([e.x+','+e.y]),queue=[{x:e.x,y:e.y}];
 for(let i=0;i<queue.length;i++){
  if(queue.length>4)return false;
  for(const [dx,dy] of SIDES){
   const x=queue[i].x+dx,y=queue[i].y+dy,k=x+','+y;
   if(seen.has(k)||!OPEN.has(tileAt(state,e.floor,x,y)?.kind??'wall'))continue;
   seen.add(k);queue.push({x,y});
  }
 }
 return true;
}
/** Whoever lives behind this grate; names the cage before the party opens it. */
export function cagedBehind(state:GameState,x:number,y:number):DungeonEnemy|undefined{
 return state.enemies.find(e=>!e.defeated&&e.floor===state.floor&&Math.abs(e.x-x)+Math.abs(e.y-y)===1&&isCaged(state,e));
}
