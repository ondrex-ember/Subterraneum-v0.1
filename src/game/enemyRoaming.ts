import {dormantWinged} from './winged';
import {isCellaFriend} from './cellaSpider';
import {isSpider,sameBrood,inSpiderNest} from './spiderNest';
import {crackBetween} from './cracks';
import {effectiveLight} from './caveFire';
import {crateAt,isCaged} from './enemyCrates';
/** Deterministic map AI. No attack, damage, loot or RNG calls here.
 * Only real exploration turns and the explicitly queued aid tick move actors. */
import type {AwarenessLevel,Direction,DungeonEnemy,EnemyAwareness,EnemyRoam,GameState} from './types';
import {isStoneGiant,isDormantStoneGiant} from './stoneGiant';
import {getLocationInfo,tileAt,rememberEnemyRoam,generatedEnemyOrigin} from './world/worldStore';
import {hash32,VECTORS,chunkOf,CHUNK,caveChunk} from './world/coords';
import {worldLayout,roomAnchor} from './world/worldLayout';
import {isIced} from './spells';

export const ENEMY_ROAM={beastTerritory:2,guardTerritory:3,wraithTerritory:2,chaseTerritory:6,
 beastSense:3,noiseSense:5,darkSense:5,brightFuel:60,localRadius:9,investigationSteps:3,warningTurns:2,lostTurns:4,
 pickNoise:3,forceNoise:7,breachNoise:7,aidRange:6,stoneNoise:4} as const;
type Point={x:number;y:number};
export type ExplorationTrigger='step'|'lock_noise'|'force_noise'|'pick_noise'|'breach_noise'|'door_noise'|'smoke'|'shot';
export type ExplorationSignal={kind:'suspicious'|'alerted'|'aid'|'retreat';enemyId:string;x:number;y:number};
const traces=new WeakMap<GameState,ExplorationSignal[]>();
function signal(state:GameState,e:DungeonEnemy,kind:ExplorationSignal['kind']){
 const events=traces.get(state)??[];events.push({kind,enemyId:e.id,x:e.x,y:e.y});traces.set(state,events);
}
export const explorationSignals=(state:GameState):readonly ExplorationSignal[]=>traces.get(state)??[];
export const gridDistance=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const dist=gridDistance;
const key=(p:Point)=>p.x+','+p.y;
const neighbors=(p:Point)=>VECTORS.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
const idHash=(id:string)=>{let h=0;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return h>>>0;};
const kindOf=(e:DungeonEnemy)=>e.dnd.archetype;
const alive=(e:DungeonEnemy)=>!e.defeated&&e.hp>0;
const radiusOf=(e:DungeonEnemy)=>kindOf(e)==='beast'?ENEMY_ROAM.beastTerritory:kindOf(e)==='undead'?ENEMY_ROAM.wraithTerritory:ENEMY_ROAM.guardTerritory;
const face=(a:Point,b:Point):Direction=>Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?b.x>a.x?1:3:b.y>a.y?2:0;
export function awarenessOf(e:DungeonEnemy,state:Pick<GameState,'seed'>):EnemyAwareness{
 return e.roam?.awareness??{level:e.roam?.investigation?'suspicious':'unaware',facing:hash32(state.seed,idHash(e.id))%4 as Direction,
 warning:e.roam?.investigation?1:0,lost:0,...(e.roam?.investigation?{last:{x:e.roam.investigation.x,y:e.roam.investigation.y}}:{})};
}
export const facingParty=(state:GameState,e:DungeonEnemy)=>{
 const [dx,dy]=VECTORS[awarenessOf(e,state).facing];return (state.x-e.x)*dx+(state.y-e.y)*dy>0;
};
function terrain(state:GameState,e:DungeonEnemy,p:Point):boolean{
 const t=tileAt(state,e.floor,p.x,p.y);
 return !!t&&!t.gate&&!crateAt(state,e.floor,p.x,p.y)&&!t.loot&&!t.note&&!t.facility&&!t.wallFacility&&
  (t.kind==='floor'||t.kind==='door_open'||t.kind==='secret_open'||t.kind==='water');
}
const acousticOpen=(state:GameState,p:Point)=>{
 const t=tileAt(state,state.floor,p.x,p.y);
 return !!t&&!['wall','bush_wall','secret_wall','door_locked','sealed_deep','breachable_wall','fixture','cave_rock'].includes(t.kind);
};
/** Center-to-center ray; a solid tile or tightly closed diagonal corner blocks sight.
 * In contrast hearing follows connected corridors, not the ray. */
export function enemySight(state:GameState,from:Point,to:Point):boolean{
 let x=from.x,y=from.y;
 const dx=to.x-x,dy=to.y-y,sx=Math.sign(dx),sy=Math.sign(dy),ax=Math.abs(dx),ay=Math.abs(dy);
 let tx=ax ? .5/ax : Infinity,ty=ay ? .5/ay : Infinity;
 while(x!==to.x||y!==to.y){
  if(Math.abs(tx-ty)<1e-8){
   if(!acousticOpen(state,{x:x+sx,y})&&!acousticOpen(state,{x,y:y+sy}))return false;
   x+=sx;y+=sy;tx+=1/ax;ty+=1/ay;
  }else if(tx<ty){x+=sx;tx+=1/ax;}else{y+=sy;ty+=1/ay;}
  if(!acousticOpen(state,{x,y}))return false;
 }
 return true;
}
export function heardDistance(state:GameState,from:Point,to:Point,limit:number):number{
 return routeDistance(from,to,limit,p=>acousticOpen(state,p));
}
export function partyNoiseRadius(state:GameState):number{
 const mail=state.party.player.gear.armor==='mail_shirt'||state.party.havel.gear.armor==='mail_shirt';
 const wet=tileAt(state,state.floor,state.x,state.y)?.kind==='water'&&!isIced(state,state.floor,state.x,state.y)?2:0;
 // creeping makes no sound of its own, mail or not; water splashes all the same
 if(state.gait==='sneak')return wet;
 return 1+(mail?2:0)+wet+(state.gait==='run'?3:0);
}
export function smokeHidesParty(state:GameState):boolean{
 const s=state.explorationSmoke;
 return !!s&&s.floor===state.floor&&s.remaining>0&&dist(s,state)<=2;
}
export function ageExplorationSmoke(state:GameState):void{
 const s=state.explorationSmoke;if(s&&(s.floor!==state.floor||--s.remaining<=0))delete state.explorationSmoke;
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
  .filter(e=>away?e.d>here:e.d<here).sort((a,b)=>away?b.d-a.d:a.d-b.d);
 return ranked[0]?.p;
}
function homeOf(e:DungeonEnemy):Point{
 return generatedEnemyOrigin(e.id)??{x:e.roam?.homeX??e.x,y:e.roam?.homeY??e.y};
}
function memory(e:DungeonEnemy,state:GameState):EnemyRoam{
 const home=homeOf(e);
 return {homeX:home.x,homeY:home.y,...structuredClone(e.roam??{}),awareness:structuredClone(awarenessOf(e,state))};
}
function persist(state:GameState,e:DungeonEnemy,roam:EnemyRoam):void{
 e.roam=roam;
 rememberEnemyRoam(state,e,{x:roam.homeX,y:roam.homeY},roam.investigation);
}
function setLevel(state:GameState,e:DungeonEnemy,a:EnemyAwareness,level:AwarenessLevel){
 if(a.level===level)return;
 const previous=a.level;a.level=level;
 if(level==='alerted'||level==='suspicious'&&previous==='unaware')signal(state,e,level);
}
function walkFor(state:GameState,e:DungeonEnemy,occupied:Set<string>,containers:Set<string>){
 return (p:Point)=>dist(p,state)>0&&terrain(state,e,p)&&(!occupied.has(key(p))||key(p)===key(e))&&!containers.has(key(p));
}
const localEnemies=(s:GameState)=>s.enemies.filter(e=>alive(e)&&e.floor===s.floor&&!isCellaFriend(e));
const containerKeys=(s:GameState)=>new Set(s.containers.filter(c=>c.floor===s.floor).map(key));
function moveActor(state:GameState,e:DungeonEnemy,roam:EnemyRoam,p:Point,occupied:Set<string>){
 const a=roam.awareness!;a.facing=face(e,p);occupied.delete(key(e));e.x=p.x;e.y=p.y;occupied.add(key(e));
}
function noiseFor(s:GameState,t:ExplorationTrigger):number{
 return t==='step'?partyNoiseRadius(s):t==='pick_noise'?ENEMY_ROAM.pickNoise:t==='force_noise'?ENEMY_ROAM.forceNoise:t==='breach_noise'?ENEMY_ROAM.breachNoise:t==='door_noise'||t==='smoke'?2:t==='shot'?4:ENEMY_ROAM.noiseSense;
}
/** Contact uses the existing initiative resolver. Only its first roll may have
 * advantage; all existing attack actions, odds and cost of darkness remain intact. */
export function openingSurprise(state:GameState,e:DungeonEnemy,partyApproached:boolean):'party'|'enemy'|null{
 if(e.sprite==='giant_snake'&&awarenessOf(e,state).level!=='alerted'&&10+state.party.player.stats.vul<13)return 'enemy';
 if(!partyApproached||e.dnd.archetype!=='humanoid'||awarenessOf(e,state).level!=='unaware'||facingParty(state,e))return null;
 const dim=!getLocationInfo(state).isOutdoors&&effectiveLight(state)<=25;
 return (dim||smokeHidesParty(state))&&partyNoiseRadius(state)<=2?'party':null;
}
/** Only deliberate attack paths call this; light, sound and contact never do. */
export function provokeStoneGiant(state:GameState,e:DungeonEnemy):boolean{
 if(!isDormantStoneGiant(e))return false;
 const roam=memory(e,state);roam.giantProvoked=true;persist(state,e,roam);markEnemyEngaged(state,e);return true;
}
export function provokeWinged(state:GameState,e:DungeonEnemy):boolean{
 if(!dormantWinged(e))return false;
 const roam=memory(e,state);roam.wingedProvoked=true;persist(state,e,roam);markEnemyEngaged(state,e);return true;
}
export function markEnemyEngaged(state:GameState,e:DungeonEnemy):void{
 if(isDormantStoneGiant(e)||dormantWinged(e))return;
 const roam=memory(e,state),a=roam.awareness!;
 a.level='alerted';a.last={x:state.x,y:state.y};a.warning=0;a.lost=0;a.facing=face(e,state);
 delete roam.investigation;delete roam.retreat;delete roam.aid;persist(state,e,roam);
}
function nearestFeature(state:GameState,e:DungeonEnemy,home:Point,kind:'water'|'prey'):Point|undefined{
 const points:Point[]=[];
 if(kind==='water'){
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const p={x:home.x+dx,y:home.y+dy};
   if(dist(home,p)<=2&&tileAt(state,e.floor,p.x,p.y)?.kind==='water')points.push(p);
  }
 }else{
  points.push(...state.containers.filter(c=>c.floor===e.floor&&c.kind==='corpse'&&dist(c,home)<=3));
  points.push(...state.enemies.filter(c=>c.floor===e.floor&&c.defeated&&!c.fled&&!c.spared&&dist(c,home)<=3));
 }
 return points.sort((a,b)=>dist(a,e)-dist(b,e)||a.y-b.y||a.x-b.x)[0];
}
function patrolGoal(state:GameState,e:DungeonEnemy,home:Point,containers:Set<string>){
 const endpoints=neighbors(home).filter(p=>terrain(state,e,p)&&!containers.has(key(p)));
 const other=endpoints[hash32(state.seed,idHash(e.id))%Math.max(1,endpoints.length)];
 return dist(e,home)===0?other:home;
}
/** Which foes would go and look when a stone clatters down: people and beasts that are not already on to the party.
 * The dead, the armour of the forge, the giant, spiders and a coiled snake pay a falling stone no mind. */
export const followsNoise=(state:GameState,e:DungeonEnemy)=>alive(e)&&e.floor===state.floor&&!isCellaFriend(e)&&!isCaged(state,e)&&e.moraleState==='steady'&&
 (kindOf(e)==='humanoid'||kindOf(e)==='beast')&&!isStoneGiant(e)&&!dormantWinged(e)&&!isSpider(e.sprite)&&e.sprite!=='giant_snake'&&e.sprite!=='fire_guardian';
/** The square next on the way to `to`, or undefined when there is no way within `limit` squares. */
export const routeStep=(from:Point,to:Point,limit:number,walk:(p:Point)=>boolean):Point|undefined=>
 bestStep(from,to,limit,neighbors(from).filter(walk),walk);
/** A noise at `spot` draws those who hear it: they turn to it, take a first step and go on looking on the next
 * turns. It says nothing of the party, so whoever did not know of it still does not. Writes into the state and gives
 * those drawn. */
export function drawToNoise(state:GameState,spot:Point):DungeonEnemy[]{
 if(state.mode!=='playing'||state.activeEnemyId||state.floor===-1)return [];
 const active=localEnemies(state),occupied=new Set(active.map(key)),containers=containerKeys(state),party={x:state.x,y:state.y};
 const drawn:DungeonEnemy[]=[];
 for(const e of active){
  if(!followsNoise(state,e)||heardDistance(state,e,spot,ENEMY_ROAM.stoneNoise)>ENEMY_ROAM.stoneNoise)continue;
  const roam=memory(e,state),a=roam.awareness!;
  if(a.level==='alerted'||roam.aid||roam.retreat)continue;
  a.facing=face(e,spot);
  roam.investigation={x:spot.x,y:spot.y,remaining:ENEMY_ROAM.investigationSteps};
  const home={x:roam.homeX,y:roam.homeY},walk=walkFor(state,e,occupied,containers);
  const radius=a.level!=='unaware'&&kindOf(e)==='humanoid'?ENEMY_ROAM.chaseTerritory:radiusOf(e);
  // it does not step up against the party here: contact is settled by a turn of the map, not by a noise
  const choices=neighbors(e).filter(p=>dist(p,home)<=Math.max(radius,dist(e,home))&&walk(p)&&!crackBetween(e.floor,e,p)&&dist(p,party)>1);
  const move=bestStep(e,spot,ENEMY_ROAM.noiseSense+2,choices,walk);
  if(move)moveActor(state,e,roam,move,occupied);
  persist(state,e,roam);drawn.push(e);
 }
 return drawn;
}
/** One map tick, sorted nearest-first. A successful step or a meaningful real
 * noise, never a camera turn, UI click or wall bump. */
export function advanceEnemyExploration(state:GameState,trigger:ExplorationTrigger,shotTargetId?:string,heldId?:string):{moves:number;heardNoise:boolean;approaching?:DungeonEnemy}{
 const result:{moves:number;heardNoise:boolean;approaching?:DungeonEnemy}={moves:0,heardNoise:false};
 if(state.mode!=='playing'||state.activeEnemyId||state.floor===-1)return result;
 const party={x:state.x,y:state.y},indoors=!getLocationInfo(state).isOutdoors;
 const bright=indoors&&effectiveLight(state)>=ENEMY_ROAM.brightFuel,dark=indoors&&effectiveLight(state)===0;
 const obscured=smokeHidesParty(state),active=localEnemies(state),occupied=new Set(active.map(key)),containers=containerKeys(state);
 const candidates=active.filter(e=>!isCaged(state,e)&&(dist(e,party)<=ENEMY_ROAM.localRadius||e.roam?.awareness?.level==='alerted'||e.roam?.aid||e.roam?.retreat))
  .sort((a,b)=>dist(a,party)-dist(b,party)||(a.id<b.id?-1:a.id>b.id?1:0));
 // A breach calls the nearest reachable human, not every nearby actor in the world.
 const breachTarget=trigger==='breach_noise'?candidates.filter(e=>kindOf(e)==='humanoid'&&heardDistance(state,e,party,ENEMY_ROAM.breachNoise)<=ENEMY_ROAM.breachNoise)
   .sort((a,b)=>heardDistance(state,a,party,7)-heardDistance(state,b,party,7)||a.id.localeCompare(b.id))[0]?.id:undefined;
 for(const e of candidates){
  if(dormantWinged(e))continue;
  if(isStoneGiant(e)){if(!isDormantStoneGiant(e)&&dist(e,party)===1&&!result.approaching)result.approaching=e;continue;}
  const archetype=kindOf(e),roam=memory(e,state),a=roam.awareness!,home={x:roam.homeX,y:roam.homeY};
  const shotTarget=(trigger==='shot'||trigger==='step')&&e.id===shotTargetId;
  if(e.id===heldId){
   // hit in the legs: it knows where the stone came from, and stands where it is for this move
   setLevel(state,e,a,'alerted');a.last={...party};a.lost=0;a.warning=0;a.facing=face(e,party);
   delete roam.retreat;delete roam.investigation;delete roam.aid;persist(state,e,roam);
   continue;
  }
  if(isSpider(e.sprite)){
   if(trigger==='step'||trigger==='shot'){
    const moved=spiderStep(state,e,occupied,containers,shotTarget);
    if(moved)result.moves++;
    if(dist(e,party)===1&&!result.approaching)result.approaching=e;
   }
   continue;
  }
  if(!shotTarget&&trigger!=='step'&&archetype!=='humanoid'&&trigger!=='smoke')continue;
  if(trigger==='breach_noise'&&e.id!==breachTarget)continue;
  if(!shotTarget&&trigger!=='step'&&trigger!=='smoke'&&heardDistance(state,e,party,noiseFor(state,trigger))>noiseFor(state,trigger))continue;
  const radius=shotTarget||roam.aid||archetype==='humanoid'&&(a.level!=='unaware'||roam.retreatWound)?ENEMY_ROAM.chaseTerritory:radiusOf(e);
  const walk=walkFor(state,e,occupied,containers);
  const choices=neighbors(e).filter(p=>dist(p,home)<=Math.max(radius,dist(e,home))&&walk(p)&&!crackBetween(e.floor,e,p));
  const sensed=(to:Point,limit:number)=>routeDistance(e,to,limit,walk);
  const visible=!obscured&&(indoors?effectiveLight(state)>=50&&dist(e,party)<=5:dist(e,party)<=4&&facingParty(state,e))&&enemySight(state,e,party);
  const hears=heardDistance(state,e,party,noiseFor(state,trigger))<=noiseFor(state,trigger);
  let move:Point|undefined;
  if(shotTarget){
   setLevel(state,e,a,'alerted');a.last={...party};a.lost=0;a.warning=0;a.facing=face(e,party);
   delete roam.retreat;delete roam.investigation;delete roam.aid;
   // Being fired at is direct provocation, including a coiled snake or an
   // illuminated apparition; no enemy takes a melee swing at range.
   move=bestStep(e,party,9,choices,walk);
  }else if(roam.retreat){
   move=choices.find(p=>dist(p,roam.retreat!)===0);
   delete roam.retreat;a.level='suspicious';a.warning=2;a.lost=0;
  }else if(roam.aid){
   if(roam.aid.remaining>0)roam.aid.remaining--;
   if(roam.aid.remaining===0){
    a.level='alerted';a.last={x:roam.aid.x,y:roam.aid.y};a.lost=0;
    move=bestStep(e,roam.aid,10,choices,walk);
    if(!move||dist(move,roam.aid)<=1)delete roam.aid;
   }
  }else if(archetype==='humanoid'){
   const explicitlyHeard=trigger!=='step'&&trigger!=='smoke'&&hears;
   const contact=visible||hears;
   if(contact){
    if(a.level==='unaware'){setLevel(state,e,a,'suspicious');a.warning=ENEMY_ROAM.warningTurns;}
    else if(a.level==='suspicious'&&--a.warning<=0){a.warning=0;setLevel(state,e,a,'alerted');}
    a.last={...party};a.lost=0;
    if(explicitlyHeard){
     roam.investigation={...party,remaining:ENEMY_ROAM.investigationSteps};result.heardNoise=true;
    }
   }else if(a.level!=='unaware'){
    a.lost=Math.min(ENEMY_ROAM.lostTurns,a.lost+1);
    if(a.level==='alerted'&&a.lost>=ENEMY_ROAM.lostTurns){setLevel(state,e,a,'suspicious');a.warning=2;a.lost=0;delete roam.investigation;}
    else if(a.level==='suspicious'&&a.lost>=ENEMY_ROAM.investigationSteps&&!roam.investigation){
     a.level='unaware';a.warning=0;a.lost=0;delete a.last;
    }
   }
   if(a.level==='alerted'&&a.last)move=bestStep(e,a.last,10,choices,walk);
   else if(roam.investigation){
    const target=roam.investigation;
    move=bestStep(e,target,ENEMY_ROAM.noiseSense+2,choices,walk);
    target.remaining--;
    if((move&&dist(move,target)===0)||(!move&&dist(e,target)<=1)||target.remaining<=0)delete roam.investigation;
   }else if(a.level==='suspicious'&&a.last){
    // Give the party two genuine opportunities to withdraw from the glow.
    // A suspicious guard turns toward it but stops short of contact.
    a.facing=face(e,a.last);
    if(a.lost>0)move=bestStep(e,a.last,7,choices.filter(p=>dist(p,party)>1),walk);
   }else if(trigger==='step'&&state.steps%2===0){
    const goal=dist(e,home)>ENEMY_ROAM.guardTerritory?home:patrolGoal(state,e,home,containers);
    if(goal)move=choices.find(p=>dist(p,goal)===0)??bestStep(e,goal,10,choices,walk);
   }
  }else if(archetype==='beast'){
   const nose=state.gait==='sneak'?ENEMY_ROAM.beastSense-1:ENEMY_ROAM.beastSense;
   const range=e.sprite==='giant_fly'?1:e.sprite==='giant_snake'?2:e.sprite==='wolf'||e.sprite==='giant_rat'?Math.max(nose,partyNoiseRadius(state)):nose;
   const detected=sensed(party,range)<=range;
   const canWalk=e.sprite!=='giant_toad'||tileAt(state,e.floor,e.x,e.y)?.kind==='water'||state.steps%2===0;
   if(detected){
    // A coiled snake waits; its passive-perception ambush is resolved at contact.
    if(e.sprite!=='giant_snake')a.level='alerted';
    a.last={...party};a.lost=0;
    if(canWalk&&e.sprite!=='giant_snake')move=bestStep(e,party,range,choices,walk,bright);
   }else if(roam.investigation){
    // something clattered over there: it goes to look before it turns back to its own affairs
    const target=roam.investigation;a.level='unaware';a.lost=0;delete a.last;
    if(canWalk)move=bestStep(e,target,ENEMY_ROAM.noiseSense+2,choices,walk);
    target.remaining--;
    if((move&&dist(move,target)===0)||(!move&&dist(e,target)<=1)||target.remaining<=0)delete roam.investigation;
   }else{
    if(e.sprite!=='giant_snake'||a.level!=='alerted')a.level='unaware';a.lost=0;delete a.last;
    if(canWalk&&e.sprite!=='giant_snake'&&e.sprite!=='giant_fly'&&(e.sprite==='giant_toad'&&tileAt(state,e.floor,e.x,e.y)?.kind==='water'||state.steps%2===0)){
     const feature=dist(e,home)>radiusOf(e)?home:e.sprite==='giant_toad'?nearestFeature(state,e,home,'water'):nearestFeature(state,e,home,'prey');
     if(feature){
      if(e.sprite==='giant_toad'&&dist(e,feature)>0)move=bestStep(e,feature,4,choices,walk);
      else if(e.sprite!=='giant_toad'&&dist(e,feature)>1)move=bestStep(e,feature,5,choices.filter(p=>dist(p,feature)>0),walk);
     }else if(choices.length)move=choices[hash32(state.seed,state.steps,idHash(e.id),e.x,e.y)%choices.length];
    }
   }
  }else if(e.sprite==='fire_guardian'){
   // An animated suit of armor defends its forge even in full torchlight.
   if(sensed(party,3)<=3&&!obscured){
    setLevel(state,e,a,'alerted');a.last={...party};a.lost=0;move=bestStep(e,party,3,choices,walk);
   }else{
    a.level='unaware';delete a.last;a.lost=0;
    if(dist(e,home)>0)move=bestStep(e,home,radius+1,choices,walk);
   }
  }else if(archetype==='undead'){
   if(dark&&sensed(party,ENEMY_ROAM.darkSense)<=ENEMY_ROAM.darkSense){
    a.level='alerted';a.last={...party};a.lost=0;move=bestStep(e,party,ENEMY_ROAM.darkSense,choices,walk);
   }else if(!dark){
    a.level='unaware';delete a.last;a.lost=0;
    if(dist(e,home)>0)move=choices.find(p=>dist(p,home)===0)??bestStep(e,home,radius+1,choices,walk);
   }
  }
  if(move){moveActor(state,e,roam,move,occupied);result.moves++;}
  // Store only meaningful memory, not a pristine unaware default at home.
  if(move||e.roam||a.level!=='unaware'||roam.aid||roam.investigation||roam.retreatWound)persist(state,e,roam);
  if(move&&dist(e,party)===1){result.approaching=e;break;}
 }
 return result;
}

/** One real nearby ally, no spawns. The original opponent remains the only
 * combatant; two full enemy turns must pass before the ally starts moving. */
export function callForAid(state:GameState,e:DungeonEnemy):boolean{
 if(e.roam?.calledForAid||e.conditions.includes('blinded')||e.conditions.includes('unbalanced')||!alive(e))return false;
 const family=(o:DungeonEnemy)=>e.dnd.archetype==='humanoid'?o.dnd.archetype==='humanoid':o.sprite===e.sprite;
 if(e.sprite!=='wolf'&&e.sprite!=='giant_rat'&&e.dnd.archetype!=='humanoid')return false;
 const ally=localEnemies(state).filter(o=>o.id!==e.id&&!isCaged(state,o)&&family(o)&&!o.roam?.aid&&!o.roam?.retreat&&heardDistance(state,o,e,ENEMY_ROAM.aidRange)<=ENEMY_ROAM.aidRange)
 .sort((a,b)=>heardDistance(state,a,e,6)-heardDistance(state,b,e,6)||a.id.localeCompare(b.id))[0];
 if(!ally)return false;
 const caller=memory(e,state);caller.calledForAid=true;persist(state,e,caller);
 const target=memory(ally,state);target.aid={x:state.x,y:state.y,remaining:2};target.awareness!.level='suspicious';target.awareness!.last={x:state.x,y:state.y};target.awareness!.warning=2;
 persist(state,ally,target);signal(state,e,'aid');return true;
}
export function advanceCombatAid(state:GameState,active: DungeonEnemy):number{
 if(state.mode!=='playing')return 0;
 const all=localEnemies(state),occupied=new Set(all.map(key)),containers=containerKeys(state);let moves=0;
 for(const e of all.filter(e=>e.id!==active.id&&e.roam?.aid&&!isSpider(e.sprite)).sort((a,b)=>a.id.localeCompare(b.id))){
  const roam=memory(e,state),a=roam.awareness!,aid=roam.aid!;
  if(aid.remaining>0){aid.remaining--;if(aid.remaining>0){persist(state,e,roam);continue;}}
  a.level='alerted';a.last={x:aid.x,y:aid.y};a.lost=0;
  const home=homeOf(e),walk=walkFor(state,e,occupied,containers);
  // Do not surround the player with an unannounced immediate extra attack.
  const choices=neighbors(e).filter(p=>dist(p,home)<=ENEMY_ROAM.chaseTerritory&&dist(p,state)>=2&&walk(p));
  const move=bestStep(e,aid,10,choices,walk);
  if(move){moveActor(state,e,roam,move,occupied);moves++;}
  if(!move||dist(e,state)<=2)delete roam.aid;
  persist(state,e,roam);
 }
 return moves;
}
function campPoint(state:GameState,e:DungeonEnemy):Point|undefined{
 if(e.floor!==3)return;
 const cx=chunkOf(e.x),cy=chunkOf(e.y);
 if(caveChunk(cx,cy)){const p={x:6,y:24};return dist(p,e)<=6?p:undefined;}
 if(worldLayout(state.world.seed,cx,cy,state.world.generatorVersion)!=='camp')return;
 const [x,y]=roomAnchor('camp');return {x:cx*CHUNK+x,y:cy*CHUNK+y};
}
/** A morale-driven retreat is not a kill or reward. Reserve a safe two-step
 * escape route; do the first real step now, the second on the next map tick.
 * Corner or camp preferred. If trapped, the caller can instead surrender. */
function retreatRoutes(state:GameState,e:DungeonEnemy){
 if(e.dnd.archetype!=='humanoid'||e.guardian||e.guardsObjective||e.hp<=0||e.hp/e.maxHp>.35)return [];
 const home=homeOf(e),occupied=new Set(localEnemies(state).map(key)),containers=containerKeys(state),walk=walkFor(state,e,occupied,containers),camp=campPoint(state,e);
 const routes=neighbors(e).filter(p=>walk(p)&&dist(p,state)>dist(e,state)&&dist(p,home)<=6)
 .flatMap(first=>neighbors(first).filter(second=>walk(second)&&dist(second,state)>dist(first,state)&&dist(second,home)<=6&&dist(second,e)===2)
 .map(second=>({first,second,score:(!enemySight(state,state,second)?6:0)+(camp?Math.max(0,5-dist(second,camp)):0)+dist(second,state)*.2})));
 routes.sort((a,b)=>b.score-a.score||a.second.y-b.second.y||a.second.x-b.second.x);
 return routes;
}
export const hasLivingRetreat=(s:GameState,e:DungeonEnemy)=>retreatRoutes(s,e).length>0;
export function retreatLivingHumanoid(state:GameState,e:DungeonEnemy):boolean{
 const routes=retreatRoutes(state,e);if(!routes.length)return false;
 const occupied=new Set(localEnemies(state).map(key));
 const {first,second}=routes[0],roam=memory(e,state);roam.retreat=second;roam.retreatWound=true;roam.awareness!.level='suspicious';roam.awareness!.warning=2;roam.awareness!.lost=0;
 delete roam.investigation;delete roam.aid;delete roam.awareness!.last;
 moveActor(state,e,roam,first,occupied);persist(state,e,roam);signal(state,e,'retreat');return true;
}

/** Visible map markers only: explored geometry is not omniscient live radar. */
export function visibleEnemyIds(state:GameState):Set<string>{
 const range=smokeHidesParty(state)?2:getLocationInfo(state).isOutdoors?5:effectiveLight(state)===0?1:effectiveLight(state)<=25?3:6;
 return new Set(localEnemies(state).filter(e=>e.id===state.activeEnemyId||dist(e,state)<=range&&enemySight(state,state,e)).map(e=>e.id));
}

/** Store a ranged wound in sparse world data, independently of retreating humans. */
export function rememberRangedWound(state:GameState,e:DungeonEnemy):void{const roam=memory(e,state);roam.rangedWound=true;persist(state,e,roam);}

/** Real camp threats only: paths to a neighbouring tile, max six steps from
 * enemy home, no passage through walls, closed doors, other enemies or loot. */
export interface CampThreat {enemyId:string;path:Point[]}
export function campThreats(state:GameState):CampThreat[]{
 const active=localEnemies(state),occupied=new Set(active.map(key)),containers=containerKeys(state);
 const results:CampThreat[]=[];
 for(const e of active){
  if(isStoneGiant(e)||dormantWinged(e)||dist(e,state)>6||e.sprite==='spider_mother'&&dist(e,state)!==1)continue;
  const home=homeOf(e),walk=walkFor(state,e,occupied,containers);
  const seen=new Set([key(e)]),queue:{p:Point;path:Point[]}[]=[{p:e,path:[]}];
  for(let i=0;i<queue.length;i++){
   const {p,path}=queue[i];
   if(dist(p,state)===1){results.push({enemyId:e.id,path});break;}
   if(path.length>=5)continue;
   for(const n of neighbors(p)){
    if(seen.has(key(n))||dist(n,home)>ENEMY_ROAM.chaseTerritory||!walk(n))continue;
    seen.add(key(n));queue.push({p:n,path:[...path,n]});
   }
  }
 }
 return results.sort((a,b)=>a.path.length-b.path.length||a.enemyId.localeCompare(b.enemyId));
}
/** Move the selected existing threat along the vetted path during the rest
 * interval, then use the normal contact-combat resolver in engine. */
export function approachCamp(state:GameState,threat:CampThreat):DungeonEnemy|undefined{
 const e=localEnemies(state).find(e=>e.id===threat.enemyId);if(!e)return;
 const checked=campThreats(state).find(t=>t.enemyId===e.id);if(!checked)return;
 const occupied=new Set(localEnemies(state).map(key)),roam=memory(e,state);
 for(const p of checked.path)moveActor(state,e,roam,p,occupied);
 persist(state,e,roam);return e;
}

/** Shared deterministic movement for exploration and a real combat round. The
 * mother is physically anchored at the egg sac; a provoked mother merely turns. */
function spiderStep(state:GameState,e:DungeonEnemy,occupied:Set<string>,containers:Set<string>,provoked=false,combat=false):boolean{
 const roam=memory(e,state),a=roam.awareness!,home=homeOf(e),walk=walkFor(state,e,occupied,containers);
 const b=e.spiderBrood,party={x:state.x,y:state.y};
 const same=localEnemies(state).filter(q=>sameBrood(e,q));
 const alarm=provoked||combat||!!roam.spiderAngry||same.some(q=>q.roam?.spiderAngry||q.roam?.awareness?.level==='alerted')||
   heardDistance(state,e,party,5)<=5;
 if(e.sprite==='spider_mother'){
  // No pursuit, not even after a ranged attack or an alarm outside the nest.
  if(alarm&&(provoked||roam.spiderAngry||inSpiderNest(party,b??{id:e.id,homeX:home.x,homeY:home.y,x0:home.x-3,y0:home.y-3}))){
   setLevel(state,e,a,'alerted');a.facing=face(e,party);if(dist(e,party)<=12)a.last={...party};
   persist(state,e,roam);
  }
  return false;
 }
 const choices=neighbors(e).filter(p=>walk(p)&&dist(p,home)<=6&&(!b||dist(p,{x:b.homeX,y:b.homeY})<=8));
 const detectable=alarm&&dist(e,party)<=8&&heardDistance(state,e,party,9)<=9;
 let move:Point|undefined;
 if(detectable){setLevel(state,e,a,'alerted');a.last={...party};a.lost=0;a.facing=face(e,party);
  if(dist(e,party)>1)move=bestStep(e,party,10,choices,walk);
 }else if(!combat){a.level='unaware';delete a.last;if(dist(e,home)>0)move=bestStep(e,home,8,choices,walk);}
 if(move)moveActor(state,e,roam,move,occupied);
 if(move||e.roam||a.level!=='unaware')persist(state,e,roam);
 return !!move;
}
/** Any attack on a juvenile alarms only its own family, persisted in sparse memory. */
export function provokeSpiderBrood(state:GameState,e:DungeonEnemy):boolean{
 if(!isSpider(e.sprite))return false;
 let newlyAngry=false;
 for(const member of localEnemies(state).filter(q=>q.id===e.id||sameBrood(q,e))){
  const roam=memory(member,state),a=roam.awareness!;
  if(member.sprite==='spider_mother'&&!roam.spiderAngry)newlyAngry=true;
  roam.spiderAngry=true;setLevel(state,member,a,'alerted');a.facing=face(member,state);
  if(dist(member,state)<=12)a.last={x:state.x,y:state.y};persist(state,member,roam);
 }
 return newlyAngry;
}
/** All young advance once each enemy round. At most two already-adjacent
 * juveniles attack in addition to the selected target; newly arrived creatures
 * telegraph their next strike. Mother can assist only from her anchor. */
export function spiderRound(state:GameState,primary:DungeonEnemy):DungeonEnemy[]{
 if(!isSpider(primary.sprite)||!primary.spiderBrood?.id)return [];
 const all=localEnemies(state),occupied=new Set(all.map(key)),containers=containerKeys(state);
 const siblings=all.filter(e=>e.id!==primary.id&&sameBrood(e,primary)).sort((a,b)=>dist(a,state)-dist(b,state)||a.id.localeCompare(b.id));
 const strike=siblings.filter(e=>dist(e,state)===1&&!e.conditions.includes('blinded')&&!e.conditions.includes('unbalanced')&&(e.sprite==='spiderling'||e.roam?.spiderAngry)).slice(0,2);
 for(const e of siblings)spiderStep(state,e,occupied,containers,false,true);
 return strike;
}
