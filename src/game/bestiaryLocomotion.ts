/** Rendering-only motion paths; explicit tile changes, not AI decisions. */
import {isAnimalEnemy,type DungeonEnemy,type GameState} from './types';
import {awarenessOf} from './enemyRoaming';
import {CreatureLocomotion} from './creatureLocomotion';
import {vitApproachDelay} from './vitLocomotion';
export const NAMED_WOLF='wolf_morava',NAMED_WRAITH='wraith_censer',NAMED_VIT='smuggler_vit';
export type ModelKind='vit'|'wolf'|'wraith';
export function namedModel(e:Pick<DungeonEnemy,'id'|'sprite'>,authored=true):ModelKind|undefined{
 if(!authored)return;
 if(e.id===NAMED_VIT&&e.sprite==='smuggler')return 'vit';
 if(e.id===NAMED_WOLF&&e.sprite==='wolf')return 'wolf';
 if(e.id===NAMED_WRAITH&&e.sprite==='wraith')return 'wraith';
}
export type ActorContact={enemyId:string;x:number;z:number;motion:'walk'|'turn';kind:'boot'|'paw'|'glide'|'spider'|'rat'|'snake'|'toad'};
export type ModelIds=ReadonlySet<string>|boolean;
export function modelAudible(ids:ModelIds,id:string){return typeof ids==='boolean'?ids&&id===NAMED_VIT:ids.has(id);}
const clamp=(t:number,a=0,b=1)=>Math.max(a,Math.min(b,t)),ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const delta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const angle=(a:number,b:number,t:number)=>a+delta(a,b)*t;
const turnBeats=(a:number,b:number)=>{const d=Math.abs(delta(a,b));return d<.018?0:Math.max(2,Math.ceil(d/(Math.PI/5))+1);};
const wolfBeats=(d:number)=>Math.max(2,Math.ceil(d/.38)+1);
const glidingTurn=(a:number,b:number)=>Math.abs(delta(a,b))<.018?0:.22+Math.abs(delta(a,b))*.18;
const wolfTurnSeconds=(a:number,b:number)=>turnBeats(a,b)*.155;
const wolfWalkSeconds=(d:number)=>wolfBeats(d)*.15;
const WRAITH_TRAVEL=1.38;
/** Same parameters as the gait queues. The opening damage remains immediate in
 * the simulation; only attack/impact audio and the presentation wait. */
export function modelApproachDelay(before:GameState,after:GameState,id:string,ids:ModelIds):number{
 if(!modelAudible(ids,id))return 0;
 if(id===NAMED_VIT)return vitApproachDelay(before,after,true);
 if(before.floor!==after.floor||before.activeEnemyId===id||after.activeEnemyId!==id)return 0;
 const a=before.enemies.find(e=>e.id===id),b=after.enemies.find(e=>e.id===id);
 if(!a||!b||b.defeated)return 0;const dx=b.x-a.x,dz=b.y-a.y,d=Math.abs(dx)+Math.abs(dz);
 if(d>1)return 0;
 const spider=b.sprite==='spider_mother'||b.sprite==='spiderling';
 const generic=(b.floor===3||!!b.look||isAnimalEnemy(b.sprite)||b.sprite==='fire_guardian')&&id!==NAMED_WOLF&&id!==NAMED_WRAITH&&!spider;
 const from=Math.PI-awarenessOf(a,before).facing*Math.PI/2,to=Math.atan2(after.x-b.x,after.y-b.y);
 const heading=d===1?Math.atan2(dx,dz):to,turn=spider?(x:number,y:number)=>Math.abs(delta(x,y))<.022?0:Math.max(2,Math.ceil(Math.abs(delta(x,y))/.6)+1)*.12:id===NAMED_WOLF?wolfTurnSeconds:generic?(x:number,y:number)=>Math.abs(delta(x,y))/7:glidingTurn;
 const walk=d===1?(spider?(b.sprite==='spider_mother'?1.188:1.275):id===NAMED_WOLF?wolfWalkSeconds(3):generic?(b.sprite==='wraith'?3/2.15:3/2.9):WRAITH_TRAVEL):0;
 return (turn(from,heading)+walk+turn(heading,to))/1.3+.045;
}
export const WOLF_PAWS=[{x:-.177,z:.40},{x:.177,z:.40},{x:-.155,z:-.49},{x:.155,z:-.49}] as const;
export const WOLF_ANKLE=.075;
export type Paw={x:number;z:number;yaw:number;lift:number;pitch:number};
type Paws=[Paw,Paw,Paw,Paw];
type WolfStance={x:number;z:number;yaw:number;paws:Paws};
export type WolfGround=WolfStance&{motion:'idle'|'walk'|'turn';phase:number;pace:number;pair:0|1};
const pairIndices=[[0,3],[1,2]] as const;
const pawAt=(x:number,z:number,yaw:number,i:number):Paw=>{const p=WOLF_PAWS[i],c=Math.cos(yaw),s=Math.sin(yaw);return {x:x+p.x*c+p.z*s,z:z-p.x*s+p.z*c,yaw,lift:0,pitch:0};};
const pawsAt=(x:number,z:number,yaw:number)=>WOLF_PAWS.map((_,i)=>pawAt(x,z,yaw,i)) as Paws;
export const wolfStanding=(x=0,z=0,yaw=0):WolfGround=>({x,z,yaw,paws:pawsAt(x,z,yaw),motion:'idle',phase:0,pace:0,pair:0});
type WolfStep={from:WolfStance;to:WolfStance;pair:0|1;seconds:number;kind:'walk'|'turn';first:boolean;last:boolean};
/** Diagonal pairs alternate on a natural trot; both supporting paws are fixed
 * in WORLD coordinates between contacts. Turning uses shorter steps, not yaw slides. */
export class WolfLocomotion{
 private now:WolfStance=wolfStanding();private queue:WolfStep[]=[];private events:ActorContact[]=[];
 private t=0;private last=0;private ready=false;private x=0;private z=0;private pair:0|1=0;
 private continuous=false;private gait=0;private swingFrom:Paws=pawsAt(0,0,0);
 constructor(private id=NAMED_WOLF){}
 resetVisual(){this.ready=false;this.queue=[];this.events=[];this.continuous=false;this.gait=0;}
 drainContacts(){const e=this.events;this.events=[];return e;}
 private init(t:number,x:number,z:number,yaw:number):WolfGround{this.resetVisual();this.ready=true;this.x=x;this.z=z;this.last=t;this.t=0;this.pair=0;return this.now=wolfStanding(x,z,yaw) as WolfGround;}
 private end(){return this.queue.at(-1)?.to??this.now;}
 private step(from:WolfStance,x:number,z:number,yaw:number,landX:number,landZ:number,landYaw:number,kind:'walk'|'turn',i:number,n:number){
  const paws=[...from.paws] as Paws;for(const j of pairIndices[this.pair])paws[j]=pawAt(landX,landZ,landYaw,j);
  const to={x,z,yaw,paws};this.queue.push({from,to,pair:this.pair,seconds:kind==='turn'?.155:.15,kind,first:i===0,last:i===n-1});this.pair=this.pair===0?1:0;return to;
 }
 private turn(yaw:number){const o=this.end(),d=delta(o.yaw,yaw),n=turnBeats(o.yaw,yaw);if(!n)return;
  let from=o;for(let i=0;i<n;i++){const y=o.yaw+d*Math.min(1,(i+.5)/(n-1)),p=o.yaw+d*Math.min(1,(i+1)/(n-1));from=this.step(from,o.x,o.z,y,o.x,o.z,p,'turn',i,n);}
 }
 private walk(x:number,z:number){const start=this.end(),dx=x-start.x,dz=z-start.z,d=Math.hypot(dx,dz);if(d<.003)return;
  this.turn(Math.atan2(dx,dz));const o=this.end(),n=wolfBeats(d);let from=o;
  for(let i=0;i<n;i++){const t=Math.min(1,(i+.5)/(n-1)),p=Math.min(1,(i+1)/(n-1));from=this.step(from,o.x+dx*t,o.z+dz*t,o.yaw,o.x+dx*p,o.z+dz*p,o.yaw,'walk',i,n);}
 }
 /** Continuous real-time snapshots are not tile teleports. Plant support
  * paws in world space, move alternate diagonal pairs, and advance by actual
  * distance (including turning). Finish the remaining step on stopping. */
 updateContinuous(time:number,x:number,z:number,yaw:number):WolfGround{
  if(!this.continuous||!this.ready||time<this.last||Math.hypot(x-this.x,z-this.z)>1.5){
   const g=this.init(time,x,z,yaw);this.continuous=true;this.swingFrom=g.paws;return g;
  }
  const dt=clamp(time-this.last,0,.10),dx=x-this.x,dz=z-this.z,dist=Math.hypot(dx,dz);
  const turn=clamp(delta(this.now.yaw,yaw),-dt*7,dt*7);yaw=this.now.yaw+turn;
  const movement=dist+Math.abs(turn)*.23,kind=dist>.0005?'walk':'turn';
  this.last=time;this.x=x;this.z=z;
  if(movement<.0004&&this.gait===0){
   const ideal=pawsAt(x,z,yaw),needs=(pair:0|1)=>pairIndices[pair].some(i=>Math.hypot(ideal[i].x-this.now.paws[i].x,ideal[i].z-this.now.paws[i].z)>.028);
   if(!needs(this.pair)&&needs(this.pair===0?1:0))this.pair=this.pair===0?1:0;
   if(!needs(this.pair)){this.now={x,z,yaw,paws:ideal};return {...this.now,motion:'idle',phase:0,pace:0,pair:this.pair};}
  }
  if(this.gait===0)this.swingFrom=this.now.paws.map(p=>({...p})) as Paws;
  this.gait=Math.min(1,this.gait+(movement>.0004?movement/.27:dt*5));
  const progress=this.gait,weight=ease(progress),lead=movement>.0004?Math.min(.13,dist/Math.max(dt,.001)*.085):0;
  const goalX=x+(dist>0?dx/dist*lead:0),goalZ=z+(dist>0?dz/dist*lead:0);
  const paws=this.now.paws.map(p=>({...p})) as Paws;
  for(const i of pairIndices[this.pair]){
   const a=this.swingFrom[i],b=pawAt(goalX,goalZ,yaw,i);
   paws[i]={x:mix(a.x,b.x,weight),z:mix(a.z,b.z,weight),yaw:angle(a.yaw,b.yaw,weight),lift:Math.sin(progress*Math.PI)*(kind==='walk'?.12:.075),pitch:.18*Math.sin(progress*Math.PI*2)};
  }
  this.now={x,z,yaw,paws};const pair=this.pair;
  if(progress>=1){for(const i of pairIndices[pair])this.events.push({enemyId:this.id,x:paws[i].x,z:paws[i].z,kind:'paw',motion:kind});this.gait=0;this.pair=pair===0?1:0;}
  return {...this.now,motion:kind,phase:progress,pace:Math.min(1,movement/Math.max(dt,.001)*.85+.22),pair};
 }
 update(time:number,x:number,z:number,yaw:number,engaged=false):WolfGround{
  if(this.continuous||!this.ready||time<this.last)return this.init(time,x,z,yaw);
  const dx=x-this.x,dz=z-this.z,shift=Math.hypot(dx,dz);if(shift>.003){if(Math.abs(shift-3)>.02||Math.abs(dx)>.01&&Math.abs(dz)>.01)return this.init(time,x,z,yaw);this.walk(x,z);this.x=x;this.z=z;}
  let dt=clamp(time-this.last,0,.15)*(this.queue.length>20?1.95:this.queue.length>11?1.5:engaged?1.3:1);this.last=time;
  if(!this.queue.length)this.turn(yaw);
  while(this.queue.length&&dt>0){const s=this.queue[0],left=s.seconds-this.t;if(dt>=left-1e-8){
   dt-=left;this.t=0;this.queue.shift();this.now=s.to;
   // One contact per real paw, sound mix will distinguish the close diagonal pair.
   for(const i of pairIndices[s.pair])this.events.push({enemyId:this.id,x:s.to.paws[i].x,z:s.to.paws[i].z,kind:'paw',motion:s.kind});
   if(!this.queue.length)this.turn(yaw);
  }else{this.t+=dt;dt=0;}}
  if(!this.queue.length)return {...this.now,motion:'idle',phase:0,pace:0,pair:this.pair};
  const s=this.queue[0],t=clamp(this.t/s.seconds),k=ease(t),lift=Math.sin(t*Math.PI),paws=[...s.from.paws] as Paws;
  for(const i of pairIndices[s.pair]){const a=s.from.paws[i],b=s.to.paws[i];paws[i]={x:mix(a.x,b.x,k),z:mix(a.z,b.z,k),yaw:angle(a.yaw,b.yaw,k),lift:(s.kind==='walk'?.10:.07)*lift,pitch:.16*Math.sin(t*Math.PI*2)*lift};}
  const r=s.kind==='turn'?k:t,pace=(s.first?k:1)*(s.last?1-k:1);
  return {x:mix(s.from.x,s.to.x,r),z:mix(s.from.z,s.to.z,r),yaw:angle(s.from.yaw,s.to.yaw,r),paws,phase:t,pace,pair:s.pair,motion:s.kind};
 }
}
export type WraithGround={x:number;z:number;yaw:number;motion:'idle'|'walk'|'turn';phase:number;pace:number;drift:number;};
export const wraithStanding=(x=0,z=0,yaw=0):WraithGround=>({x,z,yaw,motion:'idle',phase:0,pace:0,drift:0});
type Glide={from:WraithGround;to:WraithGround;seconds:number;kind:'walk'|'turn';};
/** A supernatural hovering actor has no fake boot contact. Audible cloth/air
 * pulses follow committed glides and pivots, with a trailing cloak pose. */
export class WraithLocomotion{
 private now=wraithStanding();private queue:Glide[]=[];private events:ActorContact[]=[];private ready=false;private t=0;private last=0;private x=0;private z=0;private pulse=0;
 private continuous:CreatureLocomotion;private rt=false;
 constructor(private id=NAMED_WRAITH){this.continuous=new CreatureLocomotion(id,'glide',.95,2.2);}
 resetVisual(){this.ready=false;this.queue=[];this.events=[];this.rt=false;this.continuous.resetVisual();}
 drainContacts(){const e=[...this.events,...this.continuous.drainContacts()];this.events=[];return e;}
 updateContinuous(time:number,x:number,z:number,yaw:number):WraithGround{if(!this.rt){this.resetVisual();this.rt=true;}const g=this.continuous.update(time,x,z,yaw,false,true);return {...g,drift:Math.sin(g.phase*Math.PI*2)*g.pace*.16};}
 private init(time:number,x:number,z:number,yaw:number){this.resetVisual();this.ready=true;this.t=0;this.pulse=0;this.last=time;this.x=x;this.z=z;return this.now=wraithStanding(x,z,yaw);}
 private end(){return this.queue.at(-1)?.to??this.now;}
 private turn(yaw:number){const from=this.end(),d=glidingTurn(from.yaw,yaw);if(d>0)this.queue.push({from,to:wraithStanding(from.x,from.z,yaw),seconds:d,kind:'turn'});}
 private walk(x:number,z:number){const from=this.end();this.turn(Math.atan2(x-from.x,z-from.z));const a=this.end();this.queue.push({from:a,to:wraithStanding(x,z,a.yaw),seconds:WRAITH_TRAVEL,kind:'walk'});}
 private at(s:Glide,t:number):WraithGround{const k=ease(t),d=delta(s.from.yaw,s.to.yaw);return {x:mix(s.from.x,s.to.x,k),z:mix(s.from.z,s.to.z,k),yaw:angle(s.from.yaw,s.to.yaw,k),motion:s.kind,phase:t,pace:Math.sin(Math.PI*t),drift:s.kind==='turn'?d*Math.sin(Math.PI*t):Math.sin(t*Math.PI*3)*.10};}
 update(time:number,x:number,z:number,yaw:number,engaged=false):WraithGround{
  if(this.rt)this.resetVisual();
  if(!this.ready||time<this.last)return this.init(time,x,z,yaw);
  const dx=x-this.x,dz=z-this.z,shift=Math.hypot(dx,dz);if(shift>.003){if(Math.abs(shift-3)>.02||Math.abs(dx)>.01&&Math.abs(dz)>.01)return this.init(time,x,z,yaw);this.walk(x,z);this.x=x;this.z=z;}
  let dt=clamp(time-this.last,0,.15)*(this.queue.length>4?1.85:this.queue.length>2?1.5:engaged?1.3:1);this.last=time;if(!this.queue.length)this.turn(yaw);
  while(this.queue.length&&dt>0){const s=this.queue[0],next=Math.min(s.seconds,this.t+dt),marks=s.kind==='walk'?[.18,.52,.86]:[.48];
   while(this.pulse<marks.length&&next/s.seconds>=marks[this.pulse]){const p=this.at(s,marks[this.pulse++]);this.events.push({enemyId:this.id,x:p.x,z:p.z,kind:'glide',motion:s.kind});}
   if(next>=s.seconds-1e-8){dt-=s.seconds-this.t;this.now=s.to;this.queue.shift();this.t=0;this.pulse=0;if(!this.queue.length)this.turn(yaw);}else{this.t=next;dt=0;}
  }
  return this.queue.length?this.at(this.queue[0],clamp(this.t/this.queue[0].seconds)):this.now;
 }
}
