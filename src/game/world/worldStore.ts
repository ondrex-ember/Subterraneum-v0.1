import {onLevel} from './caveLevels';
import {shareChange,shareSeen} from '../connectors';
import {PRECINCT,chalkPrecinct} from '../precinctData';
import type { DungeonEnemy,DungeonTile,EnemyInvestigation,EnemyRoamMemory,FloorMap,GameState,LocationId,WorldState } from '../types';
import {generateChunk,GENERATOR_VERSION,type GeneratedChunk} from './generateChunk';
import {address,chunkOf,chunkKey,CHUNK} from './coords';
import {chunkEnemies,WORLD_LOOT_CAP} from './populate';
import {CAVE_PICKAXE} from './caveData';
import {withCaveRelief,reliefAt} from './caveRelief';
import {VECTORS} from './coords';
import {localDay} from '../day';
import {RECIPE_VERSION,recipeName,recipeOf} from './recipe';

export const WORLD_LOCATION=3 as const;
export const CACHE_LIMIT=64;
export const createWorld=(seed:number):WorldState=>({seed:seed>>>0,generatorVersion:GENERATOR_VERSION,breached:false,changes:{},explored:{},defeated:[]});
const cache=new Map<string,GeneratedChunk>();
export function getChunk(world:WorldState,cx:number,cy:number):GeneratedChunk{
 const id=`${world.seed}:${world.generatorVersion}:${chunkKey(cx,cy)}`;
 const found=cache.get(id);if(found){cache.delete(id);cache.set(id,found);return found;}
 const result=generateChunk(world.seed,world.generatorVersion,cx,cy);
 cache.set(id,result);if(cache.size>CACHE_LIMIT)cache.delete(cache.keys().next().value!);
 return result;
}
export function clearChunkCache(){cache.clear();}
export const chunkCacheSize=()=>cache.size;
export const WORLD_INFO={id:3 as const,name:'Subterra · Za průlomem',subtitle:'Přirozené vápencové podzemí',era:'Hlubiny pod Olomoucí',isOutdoors:false};
let named:{seed:number;info:typeof WORLD_INFO}|undefined;
/** The deep goes by the name of the world that lies there now. */
function worldInfo({seed,generatorVersion}:WorldState):typeof WORLD_INFO{
 if(generatorVersion!==RECIPE_VERSION)return WORLD_INFO;
 if(named?.seed!==seed)named={seed,info:{...WORLD_INFO,subtitle:recipeName(recipeOf(seed,generatorVersion))}};
 return named!.info;
}
export function getLocationInfo(state:GameState,location=state.floor){return location===3?worldInfo(state.world):state.floors[location];}
export function tileAt(state:GameState,location:LocationId,x:number,y:number):DungeonTile|undefined{
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;
 if(location!==3)return state.floors[location]?.tiles[y]?.[x];
 const {cx,cy,key,index}=address(x,y);
 const base=getChunk(state.world,cx,cy).tiles[index];
 const patch=state.world.changes[key]?.[index];
 // Callers can never mutate cached data. A patch is a replacement of whole fields (incl. loot).
 return withCaveRelief(patch?{...base,...structuredClone(patch)}:base,x,y);
}
/**
 * Existing expeditions may be saved on a square that was formerly flat. Move
 * only occupants of the newly blocked footprint to the nearest dry reachable
 * neighboring square, preserving all inventory, state, IDs and RNG.
 */
export function reconcileCaveRelief(state:GameState):void{
 // Rock and the pit are no place to stand; the pool can be swum, and a ledge of the pit or the rock is home.
 const bad=(p:{x:number;y:number})=>reliefAt(p.x,p.y)!==undefined;
 const occupied=new Set<string>();
 const key=(p:{x:number;y:number})=>p.x+','+p.y;
 const occupants:{x:number;y:number}[]=[
  ...(state.floor===3&&!onLevel(state)&&reliefAt(state.x,state.y)!=='cave_pool'?[state]:[]),
  ...state.enemies.filter(e=>e.floor===3),
  ...state.containers.filter(c=>c.floor===3),
  ...(state.crates??[]).filter(c=>c.floor===3),
  ...(state.world.remains??[])
 ];
 for(const p of occupants)if(!bad(p))occupied.add(key(p));
 const relocate=(p:{x:number;y:number})=>{
  if(!bad(p))return;
  const todo=[{x:p.x,y:p.y}],seen=new Set([key(p)]);
  for(let i=0;i<todo.length;i++){
   const here=todo[i];
   for(const [dx,dy] of VECTORS){
    const n={x:here.x+dx,y:here.y+dy},k=key(n);
    if(seen.has(k))continue;seen.add(k);
    if(bad(n)){todo.push(n);continue;}
    const t=tileAt(state,3,n.x,n.y);
    if(t?.kind==='floor'&&!occupied.has(k)){Object.assign(p,n);occupied.add(k);return;}
   }
  }
  // Even with all immediate rim squares occupied, find a nearby dry tile.
  for(let r=1;r<=6;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
   if(Math.abs(dx)+Math.abs(dy)!==r)continue;
   const n={x:p.x+dx,y:p.y+dy},k=key(n);
   if(tileAt(state,3,n.x,n.y)?.kind==='floor'&&!occupied.has(k)){Object.assign(p,n);occupied.add(k);return;}
  }
 };
 for(const p of occupants)relocate(p);
 for(const [id,p] of Object.entries(state.world.roaming??{})){
  const e=state.enemies.find(e=>e.id===id&&e.floor===3);
  if(e&&bad(p))Object.assign(p,{x:e.x,y:e.y});
  else relocate(p);
 }
}
export const getTile=(state:GameState,x:number,y:number)=>tileAt(state,state.floor,x,y);
export function patchTile(state:GameState,x:number,y:number,patch:Partial<DungeonTile>):void{
 if(state.floor===PRECINCT){chalkPrecinct(state.floors[PRECINCT],x,y,patch);shareChange(state.floors,state.floor,x,y,patch);return;}
 if(state.floor!==3){
  const tile=getTile(state,x,y);
  if(tile){Object.assign(tile,structuredClone(patch));shareChange(state.floors,state.floor,x,y,patch);}
  return;
 }
 const {key,index}=address(x,y);
 const chunk=state.world.changes[key]??(state.world.changes[key]={});
 chunk[index]={...chunk[index],...structuredClone(patch)};
}
const EMPTY='0'.repeat(64);
export function isExplored(state:GameState,location:LocationId,x:number,y:number):boolean{
 if(location!==3)return Boolean(state.floors[location]?.explored[y]?.[x]);
 const {key,index}=address(x,y), bits=state.world.explored[key]??EMPTY;
 return !!(parseInt(bits[index>>2],16)&(1<<(index&3)));
}
export function revealAt(state:GameState,location:LocationId,x:number,y:number,radius:number):void{
 for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
  const nx=x+dx,ny=y+dy;
  if(location!==3){
   const row=state.floors[location]?.explored[ny];
   if(row&&nx>=0&&nx<row.length){row[nx]=true;shareSeen(state.floors,location,nx,ny);}
   continue;
  }
  const {key,index}=address(nx,ny), bits=state.world.explored[key]??EMPTY,n=index>>2;
  const next=(parseInt(bits[n],16)|(1<<(index&3))).toString(16);
  if(next!==bits[n])state.world.explored[key]=bits.slice(0,n)+next+bits.slice(n+1);
 }
}
export const reveal=(state:GameState,x:number,y:number,radius:number)=>revealAt(state,state.floor,x,y,radius);
export function neighborhood(x:number,y:number):{cx:number;cy:number;key:string}[]{
 const cx=chunkOf(x),cy=chunkOf(y),result=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)result.push({cx:cx+dx,cy:cy+dy,key:chunkKey(cx+dx,cy+dy)});
 return result;
}
/** The generator identity remains a spawn identity, never a current position.
 * IDs stay byte-for-byte identical across previous generator versions. */
export function generatedEnemyOrigin(id:string):{x:number;y:number}|null{
 const m=/^[wafsgm]:(-?\d+),(-?\d+):(\d+)$/.exec(id);if(!m)return null;
 const cx=Number(m[1]),cy=Number(m[2]),i=Number(m[3]),x=cx*CHUNK+i%CHUNK,y=cy*CHUNK+Math.floor(i/CHUNK);
 return Number.isSafeInteger(i)&&i>=0&&i<CHUNK*CHUNK&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)?{x,y}:null;
}
/** Only displaced live enemies or pending investigations need a persistent
 * generated record. Other combat state retains the original window behavior. */
export function rememberEnemyRoam(state:GameState,e:DungeonEnemy,home:{x:number;y:number},investigation?:EnemyInvestigation):void{
 if(e.floor!==3||!generatedEnemyOrigin(e.id))return;
 const {awareness,aid,calledForAid,retreat,retreatWound,rangedWound,spiderAngry,giantProvoked,wingedProvoked}=e.roam??{};
 const memory:EnemyRoamMemory={...(investigation?{investigation:{...investigation}}:{}),
  ...(awareness?{awareness:structuredClone(awareness)}:{}),...(aid?{aid:{...aid}}:{}),
  ...(calledForAid?{calledForAid:true}:{}),...(retreat?{retreat:{...retreat}}:{}),...(retreatWound?{retreatWound:true}:{}),...(rangedWound?{rangedWound:true}:{}),...(spiderAngry?{spiderAngry:true}:{}),...(giantProvoked?{giantProvoked:true}:{}),...(wingedProvoked?{wingedProvoked:true}:{})};
 if(e.x===home.x&&e.y===home.y&&!Object.keys(memory).length&&!((e.spiderBrood||e.sprite==='giant_fly')&&e.hp<e.maxHp)){
  if(state.world.roaming)delete state.world.roaming[e.id];
  return;
 }
 const roaming=state.world.roaming??(state.world.roaming={});
 roaming[e.id]={x:e.x,y:e.y,...memory,...(retreatWound||rangedWound||giantProvoked||wingedProvoked||(e.spiderBrood||e.sprite==='giant_fly')&&e.hp<e.maxHp?{hp:e.hp}:{})};
}
/** Active simulated foes are exactly 3x3 around the party. Combat locks movement. */
export function syncWorldEnemies(state:GameState):void{
 const fixed=state.enemies.filter(e=>e.floor!==3);
 if(state.floor!==3){state.enemies=fixed;return;}
 const active=new Map(state.enemies.filter(e=>e.floor===3).map(e=>[e.id,e]));
 const defeated=new Set(state.world.defeated);
 const current:DungeonEnemy[]=[];
 for(const {cx,cy} of neighborhood(state.x,state.y)){
  for(const enemy of chunkEnemies(state.world.seed,state.world.generatorVersion,cx,cy,getChunk(state.world,cx,cy).tiles)){
   const existing=active.get(enemy.id);
   if(defeated.has(enemy.id)){if(existing?.defeated)current.push(existing);continue;}
   if(existing){current.push(existing);continue;}
   const memory=state.world.roaming?.[enemy.id];
   if((enemy.sprite==='fire_guardian'||enemy.sprite==='stone_giant'||enemy.sprite==='giant_fly'||enemy.spiderBrood)&&!memory){
    const same=(p:{x:number;y:number})=>p.x===enemy.x&&p.y===enemy.y;
    if(same(state)||[...active.values(),...current].some(e=>!e.defeated&&same(e))||
      Object.entries(state.world.roaming??{}).some(([id,p])=>id!==enemy.id&&same(p)))continue;
   }
   if(memory){
    const {x,y,hp,...persistent}=memory;
    enemy.roam={homeX:enemy.x,homeY:enemy.y,...structuredClone(persistent)};
    enemy.x=x;enemy.y=y;
    if((memory.retreatWound||memory.rangedWound||memory.giantProvoked||memory.wingedProvoked||enemy.spiderBrood||enemy.sprite==='giant_fly')&&hp!==undefined){enemy.hp=Math.max(1,Math.min(enemy.maxHp,hp));if(memory.retreatWound)enemy.moraleState='shaken';}
   }
   current.push(enemy);
  }
 }
 // Keep the combatant if a restored combat state sits just beyond the normal window.
 const fighting=state.activeEnemyId&&active.get(state.activeEnemyId);
 if(fighting&&!current.some(e=>e.id===fighting.id))current.push(fighting);
 state.enemies=[...fixed,...current];
}
export function markDefeated(state:GameState,enemy:DungeonEnemy){
 if(enemy.floor===3){
  if(!state.world.defeated.includes(enemy.id)){
   if(state.spoils&&isDeepFoe(enemy.id))state.spoils={...today(state),foes:deepFoesToday(state)+1};
   state.world.defeated.push(enemy.id);
  }
  if(state.world.roaming)delete state.world.roaming[enemy.id];
 }
}
export function worldLootClaims(state:GameState):number{
 let n=0;for(const chunk of Object.values(state.world.changes))for(const patch of Object.values(chunk))if(patch.loot?.collected)n++;
 return n;
}
/** The deep gives supplies and experience by the real day, whichever world they come from: opening new worlds
 * brings nothing extra. A save without the count goes by what was taken from its world. */
export const DEEP_FOES_WITH_XP=12;
const isDeepFoe=(id:string)=>id.startsWith('w:')||id.startsWith('f:');
function today(state:GameState,day=localDay()):NonNullable<GameState['spoils']>{
 const s=state.spoils;
 return s?s.day===day?s:{day,loot:0,foes:0}:{day,loot:worldLootClaims(state),foes:state.world.defeated.filter(isDeepFoe).length};
}
export const deepFoesToday=(state:GameState)=>today(state).foes;
export function noteDeepLoot(state:GameState):void{const t=today(state);state.spoils={...t,loot:t.loot+1};}
/** Starts the count on a save that has none yet. */
export function countSpoils(state:GameState):void{state.spoils??=today(state);}
export const canCollectWorldLoot=(state:GameState)=>state.floor!==3||today(state).loot<WORLD_LOOT_CAP;
/** No full generated map is persisted; this is a transient 21x21 view for the HUD. */
export type MapView=Omit<FloorMap,'id'>&{id:LocationId;originX?:number;originY?:number};
export function getMapView(state:GameState):MapView{
 if(state.floor!==3)return state.floors[state.floor];
 const ox=state.x-10,oy=state.y-10;
 const explored=Array.from({length:21},(_,y)=>Array.from({length:21},(_,x)=>isExplored(state,3,ox+x,oy+y)));
 const tiles=explored.map((r,y)=>r.map((visible,x)=>visible?getTile(state,ox+x,oy+y)!:{kind:'wall'} as DungeonTile));
 return {...WORLD_INFO,width:21,height:21,tiles,explored,originX:ox,originY:oy};
}
/** Retrofit the abandoned tool into old saves, without replacing existing loot or respawning a collected item. */
export function installCavePickaxe(state:GameState){
 const tile=state.floors[2]?.tiles[CAVE_PICKAXE.y]?.[CAVE_PICKAXE.x];
 if(tile?.kind!=='floor'||tile.loot)return;
 Object.assign(tile,{kind:'alcove',loot:{id:CAVE_PICKAXE.lootId,label:'Pohozený krumpáč',items:[{item:'worn_iron_pickaxe',amount:1}],collected:false}} satisfies Partial<DungeonTile>);
}
