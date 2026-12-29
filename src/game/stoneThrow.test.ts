import test from 'node:test';
import assert from 'node:assert/strict';
import {aimPoint,flightAt,launch,simulateThrow,throwSpeed,BUILDS,type Flight,type ThrowWorld,type V3} from './stoneThrow';
import {handPoint,handThrow,throwFrom,verdict,THROW_KEY,type Eye} from './stoneHand';
import {createInitialGameState} from './engine';
import {DUMMIES,YARD_ENTRY} from './physicsYard';
import {PRECINCT} from './precinctData';
import {TILE_METERS as S} from './world/coords';

const open:ThrowWorld={floorAt:()=>({y:0}),wallAt:()=>0,ceiling:Infinity,solids:[],bodies:[]};
const EYE=1.46;
/** An eye at the origin looking east, at the point `y` high `d` metres away. */
const looking=(d:number,y:number):Eye=>({x:0,y:EYE,z:0,yaw:0,pitch:Math.atan2(y-EYE,d)});
const nearest=(f:Flight,p:V3)=>{let best=Infinity;for(let t=0;t<=f.duration;t+=.002){const a=flightAt(f,t);best=Math.min(best,Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z));}return best;};
const seeded=(seed:number)=>()=>(seed=(seed*48271)%2147483647)/2147483647;

test('a throw passes through the point it is aimed at, flicked or swung',()=>{
 const from={x:0,y:1.34,z:.2};
 for(const charge of [0,1])for(const to of [{x:3,y:1.2,z:0},{x:6,y:1.68,z:0},{x:9,y:.4,z:0},{x:8,y:2.4,z:1}]){
  const f=simulateThrow(open,from,launch(from,to,throwSpeed(charge)));
  assert.ok(nearest(f,to)<.06,`${charge} ${JSON.stringify(to)}: ${nearest(f,to)}`);
 }
});

test('a swung stone flies flatter and arrives sooner than a flicked one',()=>{
 const from={x:0,y:1.34,z:0},to={x:9,y:1.2,z:0};
 const flight=(charge:number)=>simulateThrow(open,from,launch(from,to,throwSpeed(charge)));
 const top=(f:Flight)=>Math.max(...f.path.filter((_,i)=>i%3===1));
 assert.ok(top(flight(1))<top(flight(0)));
 assert.ok(flight(1).duration<flight(0).duration);
});

test('it hops once and lies on the ground, a little further than it came down',()=>{
 const f=simulateThrow(open,{x:0,y:1.34,z:0},{x:8,y:1,z:0});
 assert.deepEqual(f.knocks.map(k=>k.on),['ground','ground']);
 assert.equal(f.rest?.y,0);assert.ok(f.rest!.x>f.knocks[0].x);assert.equal(f.lost,null);
});

test('a wall throws it back, a hedge stops a low throw and lets a high one over',()=>{
 const wall={...open,wallAt:(x:number)=>x>=5?Infinity:0};
 const back=simulateThrow(wall,{x:0,y:1.34,z:0},{x:14,y:1,z:0});
 assert.equal(back.knocks[0].on,'wall');assert.ok(back.rest!.x<5);
 const hedge={...open,wallAt:(x:number)=>x>=4&&x<5?1.3:0};
 const low=simulateThrow(hedge,{x:0,y:1,z:0},{x:12,y:0,z:0});
 assert.ok(low.rest!.x<4,`${low.rest!.x}`);
 const high=simulateThrow(hedge,{x:0,y:1.34,z:0},{x:9,y:6,z:0});
 assert.ok(high.rest!.x>5,`${high.rest!.x}`);
});

test('water and a hole take the stone for good',()=>{
 const pond={...open,floorAt:(x:number)=>x>4?{y:-1,water:-.5}:{y:0}};
 const wet=simulateThrow(pond,{x:0,y:1.34,z:0},{x:12,y:2,z:0});
 assert.equal(wet.lost,'water');assert.equal(wet.rest,null);assert.equal(wet.knocks.at(-1)?.on,'water');
 const hole={...open,floorAt:(x:number)=>x>4?{y:0,pit:true}:{y:0}};
 const gone=simulateThrow(hole,{x:0,y:1.34,z:0},{x:12,y:2,z:0});
 assert.equal(gone.lost,'pit');assert.equal(gone.rest,null);
 assert.equal(verdict(gone,false)?.text,'Kámen zmizel v hlubině.');
});

test('it strikes the part of the body the eye was on',()=>{
 const world={...open,bodies:[{id:'a',x:6,z:0,base:0,build:'man' as const}]};
 for(const [zone,y] of [['head',1.66],['body',1.2],['legs',.45]] as const){
  const f=handThrow(world,looking(5.8,y),1,1,()=>.5+1e-9);
  // the middle of the dice leaves a slight scatter; ask the unscattered flight too
  const from=handPoint(world,looking(5.8,y)),clean=simulateThrow(world,from,launch(from,aimPoint(world,looking(5.8,y),0,Math.atan2(y-EYE,5.8)),throwSpeed(1)));
  assert.equal(clean.hit?.zone,zone);assert.equal(clean.hit?.id,'a');
  assert.ok(f.duration>0);
  assert.match(verdict(clean,false)!.text,/Zásah/);
 }
});

test('a stone that has bounced is spent: it bumps into a body but strikes nobody',()=>{
 const world={...open,bodies:[{id:'a',x:6,z:0,base:0,build:'small' as const}]};
 const f=simulateThrow(world,{x:0,y:1.34,z:0},launch({x:0,y:1.34,z:0},{x:4.6,y:0,z:0},throwSpeed(1)));
 assert.deepEqual(f.knocks.map(k=>k.on).slice(0,2),['ground','body']);
 assert.equal(f.hit,null);
});

test('a full swing of an unpractised hand hits a standing man about 80, 45 and 25 times in a hundred',()=>{
 const rate=(d:number,build:'man'|'hound'|'small',aim:number)=>{
  const world={...open,bodies:[{id:'a',x:d,z:0,base:0,build}]},rand=seeded(7),eye=looking(d-BUILDS[build][0].r,aim);
  let hits=0;for(let i=0;i<3000;i++)if(handThrow(world,eye,1,1,rand).hit)hits++;
  return hits/30;
 };
 const man=[3,6,9].map(d=>rate(d,'man',1.2)),wolf=[3,6,9].map(d=>rate(d,'hound',.5)),spiderling=[3,6,9].map(d=>rate(d,'small',.22));
 for(const [i,want] of [80,45,25].entries())assert.ok(Math.abs(man[i]-want)<=10,`${(i+1)*3} m: ${man[i]}`);
 // a lower and narrower target is harder
 for(const i of [0,1,2]){assert.ok(wolf[i]<man[i]+1);assert.ok(spiderling[i]<wolf[i]);}
});

test('the straw men of the yard are hit from the place of arrival',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=PRECINCT;s.yard=true;s.x=YARD_ENTRY.x;s.y=YARD_ENTRY.y;
 const x=(s.x+.5)*S,z=(s.y+.5)*S;
 for(const d of DUMMIES){
  const dx=d.x-x,dz=d.z-z,far=Math.hypot(dx,dz);
  let hits=0;const rand=seeded(11);
  for(let i=0;i<60;i++){
   const f=throwFrom(s,{x,y:EYE,z,yaw:Math.atan2(dz,dx),pitch:Math.atan2(1.2-EYE,far-.27)},1,rand);
   if(f.hit){assert.equal(f.hit.id,d.id,`aimed at ${d.id}`);hits++;}
  }
  assert.ok(hits>=(d.squares===1?36:d.squares===2?18:6),`${d.id}: ${hits}`);
 }
});

test('against a wall the stone leaves from before the eye, not from inside the stone',()=>{
 const wall={...open,wallAt:(x:number)=>x>=.2?Infinity:0};
 assert.equal(handPoint(wall,looking(3,1.46)).x,0);
 const f=handThrow(wall,looking(3,1.46),1,1,seeded(3));
 assert.ok(f.rest!.x<.2);
});

test('the key of the throw is its own',()=>{
 assert.ok(!'wasdqervftzxcbgjmlhiopukn'.includes(THROW_KEY));
});
