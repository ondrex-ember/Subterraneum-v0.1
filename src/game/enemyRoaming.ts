/** A small, deterministic exploration-only simulation. No rolls, combat stats,
 * damage, intents, tile mutations or rewards are touched here. The engine is
 * solely responsible for starting combat and spending torch fuel.
 */
import type {DungeonEnemy,EnemyRoam,GameState} from './types';
import {getLocationInfo,tileAt,rememberEnemyRoam,generatedEnemyOrigin} from './world/worldStore';
import {hash32,VECTORS} from './world/coords';

export const ENEMY_ROAM={beastTerritory:2,guardTerritory:3,wraithTerritory:2,
 beastSense:3,noiseSense:5,darkSense:5,brightFuel:60,localRadius:7,investigationSteps:3} as const;
type Point={x:number;y:number};
type Trigger='step'|'lock_noise';
const dist=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const key=(p:Point)=>p.x+','+p.y;
const neighbors=(p:Point)=>VECTORS.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
const idHash=(id:string)=>{let h=0;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return h>>>0;};
const kindOf=(e:DungeonEnemy)=>e.dnd.archetype;
const radiusOf=(e:DungeonEnemy)=>kindOf(e)==='beast'?ENEMY_ROAM.beastTerritory:kindOf(e)==='undead'?ENEMY_ROAM.wraithTerritory:ENEMY_ROAM.guardTerritory;

/** Normal, unoccupied terrain only. No stairs, portals, shrines, lore, loot,
 * closed doors, containers, gas or fixtures. An enemy never operates a door. */
function terrain(state:GameState,e:DungeonEnemy,p:Point):boolean{
 const t=tileAt(state,e.floor,p.x,p.y);
 return !!t&&!t.loot&&!t.note&&!t.facility&&!t.wallFacility&&
  (t.kind==='floor'||t.kind==='door_open'||t.kind==='secret_open'||t.kind==='water');
}
function routeDistance(from:Point,to:Point,limit:number,walk:(p:Point)=>boolean):number{
 if(dist(from,to)>limit)return Infinity;
 const seen=new Set([key(from)]),queue:[Point,number][]=[[from,0]];
 for(let i=0;i<queue.length;i++){
  const [p,d]=queue[i];if(dist(p,to)===0)return d;
  if(d>=limit)continue;
  for(const n of neighbors(p)){
   if(seen.has(key(n))||(!walk(n)&&dist(n,to)!==0))continue;
   seen.add(key(n));queue.push([n,d+1]);
  }
 }
 return Infinity;
}
function bestStep(from:Point,to:Point,limit:number,options:Point[],walk:(p:Point)=>boolean,away=false):Point|undefined{
 const here=routeDistance(from,to,limit,walk);
 if(!Number.isFinite(here))return undefined;
 const ranked=options.map(p=>({p,d:routeDistance(p,to,limit+1,walk)}))
  .filter(e=>away?e.d>here:e.d<here)
  .sort((a,b)=>away?b.d-a.d:a.d-b.d);
 return ranked[0]?.p;
}

/** Called exactly once after a successful ordinary party step, or once after
 * a failed lock attempt (only humanoids react to that noise). */
export function advanceEnemyExploration(state:GameState,trigger:Trigger):{moves:number;heardNoise:boolean;approaching?:DungeonEnemy}{
 const result:{moves:number;heardNoise:boolean;approaching?:DungeonEnemy}={moves:0,heardNoise:false};
 if(state.mode!=='playing'||state.activeEnemyId||state.floor===-1)return result;
 const party={x:state.x,y:state.y};
 const bright=!getLocationInfo(state).isOutdoors&&state.torchFuel>=ENEMY_ROAM.brightFuel;
 const dark=!getLocationInfo(state).isOutdoors&&state.torchFuel===0;
 const active=state.enemies.filter(e=>!e.defeated&&e.hp>0&&e.floor===state.floor);
 const occupied=new Set(active.map(key));
 const containers=new Set(state.containers.filter(c=>c.floor===state.floor&&!c.looted).map(key));
 // The original order in state.enemies is preserved (including combat UI).
 const candidates=active.filter(e=>dist(e,party)<=ENEMY_ROAM.localRadius)
  .sort((a,b)=>dist(a,party)-dist(b,party)||(a.id<b.id?-1:a.id>b.id?1:0));
 for(const e of candidates){
  const archetype=kindOf(e);
  if(trigger==='lock_noise'&&archetype!=='humanoid')continue;
  // Holds on to an absolute anchor even after leaving and re-entering a chunk.
  const generated=e.floor===3?generatedEnemyOrigin(e.id):null;
  const roam:EnemyRoam={
   homeX:generated?.x??e.roam?.homeX??e.x,homeY:generated?.y??e.roam?.homeY??e.y,
   ...(e.roam?.investigation?{investigation:{...e.roam.investigation}}:{})
  };
  const home={x:roam.homeX,y:roam.homeY},radius=radiusOf(e);
  const old=key(e);
  const walk=(p:Point)=>dist(p,party)>0&&terrain(state,e,p)&&(!occupied.has(key(p))||key(p)===old)&&!containers.has(key(p));
  // The target tile itself is allowed for path sensing but never for stepping.
  const choices=neighbors(e).filter(p=>dist(p,home)<=radius&&dist(p,party)>0&&walk(p));
  const sensed=(to:Point,limit:number)=>routeDistance(e,to,limit,walk);
  let move:Point|undefined,changed=false;
  if(archetype==='beast'){
   if(sensed(party,ENEMY_ROAM.beastSense)<=ENEMY_ROAM.beastSense){
    move=bestStep(e,party,ENEMY_ROAM.beastSense,choices,walk,bright);
   }else if(state.steps%2===0&&choices.length){
    // Hash-only wandering: no use of the combat RNG stream.
    const n=hash32(state.seed,state.steps,idHash(e.id),e.x,e.y);
    move=choices[n%choices.length];
   }
  }else if(archetype==='humanoid'){
   if(trigger==='lock_noise'){
    if(sensed(party,ENEMY_ROAM.noiseSense)>ENEMY_ROAM.noiseSense)continue;
    roam.investigation={...party,remaining:ENEMY_ROAM.investigationSteps};changed=true;
    result.heardNoise=true;
   }
   if(roam.investigation){
    const target=roam.investigation;
    // Investigate the location that made the noise, not the unseen player's position.
    move=bestStep(e,target,ENEMY_ROAM.noiseSense,choices,walk);
    target.remaining--;
    if((move&&dist(move,target)===0)||(!move&&dist(e,target)<=1)||target.remaining<=0)delete roam.investigation;
    changed=true;
   }else if(trigger==='step'&&state.steps%2===0){
    // Stable two-point, reversible patrol. If blocked by another actor, wait.
    const endpoints=neighbors(home).filter(p=>terrain(state,e,p)&&!containers.has(key(p)));
    const other=endpoints[hash32(state.seed,idHash(e.id))%Math.max(1,endpoints.length)];
    const goal=dist(e,home)===0?other:home;
    if(goal)move=choices.find(p=>dist(p,goal)===0)??bestStep(e,goal,ENEMY_ROAM.guardTerritory+1,choices,walk);
   }
  }else if(archetype==='undead'){
   if(dark&&sensed(party,ENEMY_ROAM.darkSense)<=ENEMY_ROAM.darkSense){
    move=bestStep(e,party,ENEMY_ROAM.darkSense,choices,walk);
   }else if(!dark&&dist(e,home)>0){
    move=choices.find(p=>dist(p,home)===0)??bestStep(e,home,radius+1,choices,walk);
   }
  }
  if(move){
   occupied.delete(old);e.x=move.x;e.y=move.y;occupied.add(key(e));result.moves++;changed=true;
  }
  if(changed){
   e.roam=roam;
   // Clear an idle anchor at exactly its original location, keeping old save
   // payloads as small as possible. Generated memory is otherwise sparse.
   if(dist(e,home)===0&&!roam.investigation)delete e.roam;
   rememberEnemyRoam(state,e,home,roam.investigation);
  }
  if(move&&dist(e,party)===1){result.approaching=e;break;}
 }
 return result;
}
