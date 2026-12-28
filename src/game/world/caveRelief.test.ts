import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CAVE_PIT,CAVE_POOL,CAVE_BUTTRESS,CAVE_RELIEF,isCaveRelief,reliefAt,reliefCells} from './caveRelief';
import {caveReliefTriangles} from './caveReliefMesh';
import {caveTile,CAVE_ENTRY,CAVE_RETURN} from './caveData';
import {CAVE_SKYLIGHT,CAVE_HIGH_DOOR} from './caveDaylight';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {createInitialGameState,isPassable,moveParty,takeRelief,toggleDive,getContextualInteractLabel,interactDungeon} from '../engine';
import {swimming} from '../swim';
import {onLevel,reliefAction,clampToLevel,levelCell,LEVELS} from './caveLevels';
import {fireInReach} from '../caveFire';
import {CAVE_CAMP,CAVE_SPRING} from './caveRelief';
import {POOL_DRAINS} from './caveReliefMesh';
import {collidesAt,isFreeTileWalkable,isPartyTileWalkable,FREE_PLAYER_RADIUS} from '../freeLook';
import {getTile,reconcileCaveRelief,patchTile} from './worldStore';
import {generateChunk} from './generateChunk';
import {VECTORS} from './coords';
import {waterSource} from '../water';
import {loadExpeditionState,saveExpeditionState} from '../saveState';
import {deriveAudioCues} from '../audio/events';
import type {GameState} from '../types';
const stateAt=(x:number,y:number,dir:0|1|2|3=0)=>{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.x=x;s.y=y;s.dir=dir;s.mode='playing';return s;
};
test('fixed relief is limited to the two authored halls; skylight, doors and all existing portal paths stay open',()=>{
 for(const seed of [0,1465,570334,0xffffffff])for(const version of [1,2] as const){
  const live=stateAt(10,22);live.world.seed=seed;live.world.generatorVersion=version;
  for(const f of CAVE_RELIEF)for(const {x,y} of reliefCells(f)){
   const c=generateChunk(seed,version,Math.floor(x/16),Math.floor(y/16));
   assert.equal(c.tiles[(y%16)*16+x%16].kind,'floor','generator is frozen');
   assert.equal(getTile(live,x,y)?.kind,f.kind);
   assert.equal(isPassable(getTile(live,x,y)!),false);
  }
  for(const p of [CAVE_ENTRY,CAVE_RETURN,{x:CAVE_SKYLIGHT.tx,y:CAVE_SKYLIGHT.ty},{x:CAVE_HIGH_DOOR.tx,y:CAVE_HIGH_DOOR.ty}])assert.ok(isPassable(caveTile(p.x,p.y)));
  const seen=new Set<string>(),q=[{x:CAVE_ENTRY.x,y:CAVE_ENTRY.y}];
  for(let i=0;i<q.length;i++){
   const p=q[i],key=p.x+','+p.y;
   if(seen.has(key)||p.x<0||p.x>31||p.y<0||p.y>31||!isPassable(getTile(live,p.x,p.y)!))continue;
   seen.add(key);for(const [dx,dy] of VECTORS)q.push({x:p.x+dx,y:p.y+dy});
  }
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(isPassable(getTile(live,x,y)!))assert.ok(seen.has(x+','+y),'disconnected dry route '+x+','+y);
  assert.ok(generateChunk(seed,version,2,0).tiles.every(t=>!isCaveRelief(t.kind)));
 }
});
test('real excavation and overhang triangles: rim attached at grade, deep floor and water physically below it',()=>{
 for(const f of CAVE_RELIEF){
  const tr=caveReliefTriangles(f.kind);
  assert.ok(tr.length>64);
  for(const t of tr){const a=new THREE.Vector3(...t.a),b=new THREE.Vector3(...t.b),c=new THREE.Vector3(...t.c);assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-10);}
  const ys=tr.flatMap(t=>[t.a[1],t.b[1],t.c[1]]);
  if(f.kind==='cave_pit'){
   assert.equal(Math.min(...ys),-CAVE_PIT.depth);assert.ok(tr.some(t=>t.surface==='ledge'&&t.a[1]<-2));
  }else if(f.kind==='cave_pool'){
   assert.equal(Math.min(...ys),-CAVE_POOL.depth);assert.ok(tr.filter(t=>t.surface==='water').every(t=>[t.a,t.b,t.c].every(v=>v[1]===CAVE_POOL.waterY)));
  }else assert.ok(Math.max(...ys)>=CAVE_BUTTRESS.upperY);
 }
});
test('merged chunk has actual missing ground, a ledge down the pit, deep water and an overhead solid rock canopy',()=>{
 const s=stateAt(10,22),before=JSON.stringify(s),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,1);
 r.root.updateMatrixWorld(true);
 const first=r.root.getObjectByName('Cave 0,1')!,second=r.root.getObjectByName('Cave 0,0')!;
 assert.deepEqual(first.userData.relief,['cave_pit']);assert.deepEqual(second.userData.relief,['cave_pool','cave_rock']);
 const pit=first.getObjectByName('merged cave rock') as THREE.Mesh,pool=second.getObjectByName('merged cave rock') as THREE.Mesh;
 const cast=(m:THREE.Mesh,x:number,y:number,z:number,dy:number)=>{
  const ray=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,dy,0));
  return ray.intersectObject(m,false);
 };
 const hit=cast(pit,CAVE_PIT.cx,1.4,CAVE_PIT.cz,-1)[0];assert.ok(hit&&hit.point.y < -9.2,'old floor must be physically removed');
 const rim=cast(pit,CAVE_PIT.cx+3.1,1.4,CAVE_PIT.cz,-1)[0];assert.ok(rim&&Math.abs(rim.point.y)<.01,'flat original floor remains around pit');
 const shelf=cast(pit,CAVE_PIT.cx+2.10,1.4,CAVE_PIT.cz,-1)[0];assert.ok(shelf&&shelf.point.y<-2&&shelf.point.y>-3.2);
 const wet=cast(pool,CAVE_POOL.cx,1.4,CAVE_POOL.cz,-1)[0];assert.ok(wet&&Math.abs(wet.point.y-CAVE_POOL.waterY)<.01);
 const below=cast(pool,CAVE_POOL.cx,-.85,CAVE_POOL.cz,-1)[0];assert.ok(below&&below.point.y<-2.3,'pool includes true submerged basin');
 // At eastern bank the rock begins overhead, not as a solid column across the basin.
 const under=cast(pool,CAVE_POOL.cx+1.6,1.4,CAVE_POOL.cz,1)[0];assert.ok(under&&under.point.y>2&&under.point.y<3.6,'real air space beneath the overhang');
 const above=cast(pool,CAVE_POOL.cx+1.6,4.3,CAVE_POOL.cz,-1)[0];assert.ok(above&&above.point.y>=3.0,'upper shelf exists in 3D');
 assert.equal(JSON.stringify(s),before);
 r.dispose();
});
const stored=()=>{
 const storage=new Map<string,string>(),g=globalThis as any,win=g.window;
 g.window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 return ()=>{if(win===undefined)delete g.window;else g.window=win;};
};
test('the pit and the solid foot of the rock still stop walking and jumping; the pool is swum, dived and left again',()=>{
 for(const [x,y,dir,kind] of [[10,22,0,'cave_pit'],[13,8,3,'cave_rock']] as const){
  const s=stateAt(x,y,dir),[dx,dy]=VECTORS[dir],t=getTile(s,x+dx,y+dy)!;
  assert.equal(t.kind,kind);
  assert.equal(isFreeTileWalkable(s,x+dx,y+dy),false);
  assert.ok(collidesAt(x+dx+.5,y+dy+.5,FREE_PLAYER_RADIUS,(a,b)=>isFreeTileWalkable(s,a,b)));
  const r=moveParty(s,'forward');assert.equal(r.moved,false);assert.ok(r.bumpReason);
  assert.equal(moveParty(s,'forward',undefined,undefined,false,true).moved,false);
  assert.equal(r.state.steps,s.steps);
 }
 const bank=stateAt(10,9,0);assert.equal(waterSource(bank),'pool');
 assert.equal(isPartyTileWalkable(bank,10,8),true);assert.equal(isFreeTileWalkable(bank,10,8),false,'enemies and the cat stay out');assert.equal(swimming(bank),false);
 const wet=moveParty(bank,'forward');assert.equal(wet.moved,true);assert.ok(swimming(wet.state));
 const under=toggleDive(wet.state);assert.ok(under.dive&&under.dive.air>0);assert.equal(under.torchFuel,0);assert.ok(under.torchReserve!>=0);
 const up=toggleDive(under);assert.equal(up.dive,undefined);
 const out=moveParty(up,'backward');assert.equal(out.moved,true);assert.equal(swimming(out.state),false);
});
test('down the old rope, along the bottom of the pit and back; nothing else leads in or out',()=>{
 const lip=stateAt(10,22,0);assert.equal(reliefAction(lip),'rope_down');assert.match(getContextualInteractLabel(lip)??'',/po laně/);
 const low=interactDungeon(lip).state;
 assert.equal(onLevel(low),'pit');assert.deepEqual([low.x,low.y],[10,21]);assert.equal(low.steps,lip.steps+1);
 assert.equal(fireInReach(low),undefined);
 let s=moveParty(low,'forward').state;assert.deepEqual([s.x,s.y],[10,20]);
 const wall=moveParty(s,'forward');assert.equal(wall.moved,false);assert.match(wall.bumpReason!,/po laně/);
 assert.equal(isPartyTileWalkable(s,10,22),false);assert.equal(isPartyTileWalkable(s,9,21),true);
 s=takeRelief(s);assert.equal(onLevel(s),undefined);assert.equal(s.relief,undefined);assert.deepEqual([s.x,s.y],[10,22]);
 // the free view is held inside the round bottom
 const d=LEVELS.pit.disc,p=clampToLevel('pit',9.01,20.01);
 assert.ok(Math.hypot(p.x*3-d.x,p.y*3-d.z)<=d.r+1e-9);assert.ok(levelCell('pit',Math.floor(p.x),Math.floor(p.y)));
});
test('up the cut steps, along the overhang and off its edge into the pool',()=>{
 for(const y of [7,8]){
  const foot=stateAt(13,y,3);assert.equal(reliefAction(foot),'climb_up');
  const top=takeRelief(foot);assert.equal(onLevel(top),'top');assert.equal(swimming(top),false);assert.equal(waterSource(top),null);
  let s=moveParty(top,'forward').state;s=moveParty(s,'forward').state;assert.deepEqual([s.x,s.y],[10,y]);assert.equal(swimming(s),false);
  const edge=moveParty(s,'forward');assert.equal(edge.moved,false);assert.match(edge.bumpReason!,/skočit/);
  assert.equal(reliefAction(s),'jump');
  const flown=takeRelief(s);assert.equal(flown.relief,undefined);assert.deepEqual([flown.x,flown.y],[9,y]);assert.ok(swimming(flown)&&!flown.dive,'he comes up by himself');assert.equal(flown.torchFuel,0,'the splash has put the torch out');
  const back={...top,dir:1 as const};assert.equal(reliefAction(back),'climb_down');assert.deepEqual([takeRelief(back).x,takeRelief(back).y],[13,y]);
 }
});
test('the camp by the water comes with its fire; the spring and the three blind holes lie where the water is',()=>{
 const s=createInitialGameState(1465,true);
 assert.equal(s.world.fires?.[CAVE_CAMP.x+','+CAVE_CAMP.y]?.stage,'camp');
 const at=stateAt(CAVE_CAMP.x,CAVE_CAMP.y+1,0);assert.equal(reliefAt(CAVE_CAMP.x,CAVE_CAMP.y),undefined);assert.ok(fireInReach(at));
 assert.equal(CAVE_SPRING.landing[1],CAVE_POOL.waterY);assert.ok(CAVE_SPRING.mouth[1]>2);
 assert.equal(POOL_DRAINS.length,3);
 for(const d of POOL_DRAINS){assert.ok(d.at[1]<-2.5,'near the bottom');assert.ok(Math.max(d.w,d.h)<.6,'too small to get into');}
});
test('old saves stay playable: out of the pit, afloat in the pool, and a party on a ledge or in the water keeps its place',()=>{
 const s=stateAt(10,21);
 patchTile(s,10,21,{kind:'floor',chalkMark:true});
 assert.equal(getTile(s,10,21)?.kind,'cave_pit');
 const before=JSON.stringify({bag:s.bag,party:s.party,world:s.world,steps:s.steps,rng:s.rngState});
 reconcileCaveRelief(s);
 assert.equal(reliefAt(s.x,s.y),undefined);assert.equal(getTile(s,s.x,s.y)?.kind,'floor');
 assert.equal(JSON.stringify({bag:s.bag,party:s.party,world:s.world,steps:s.steps,rng:s.rngState}),before);
 const restore=stored();
 try{
  const reload=(g:GameState)=>{assert.ok(saveExpeditionState(g));const l=loadExpeditionState();assert.ok(l);return l;};
  const old=stateAt(9,8);delete old.world.fires;
  const wet=reload(old);assert.deepEqual([wet.x,wet.y],[9,8]);assert.ok(swimming(wet));assert.deepEqual(wet.bag,old.bag);assert.equal(wet.steps,old.steps);
  assert.ok(wet.world.fires?.[CAVE_CAMP.x+','+CAVE_CAMP.y],'an old save finds the camp too');
  const top=takeRelief(stateAt(13,7,3));const kept=reload(top);assert.equal(onLevel(kept),'top');assert.deepEqual([kept.x,kept.y],[12,7]);
  const low=takeRelief(stateAt(10,22,0));assert.equal(onLevel(reload(low)),'pit');
  // a mark of a ledge with nobody on it is dropped
  const stray=stateAt(10,22);stray.relief='pit';assert.equal(reload(stray).relief,undefined);
 }finally{restore();}
});
test('the leap is heard as one splash; rope and steps as four footfalls',()=>{
 const sounds=(a:GameState,b:GameState)=>deriveAudioCues(a,b,{kind:'interact',result:'none'}).map(c=>c.id);
 const top=takeRelief(stateAt(13,8,3)),edge=moveParty(moveParty(top,'forward').state,'forward').state;
 assert.deepEqual(sounds(edge,takeRelief(edge)).filter(id=>id==='diveSplash'),['diveSplash']);
 const down={...top,dir:1 as const};
 assert.equal(sounds(down,takeRelief(down)).filter(id=>id==='diveSplash').length,0);
 const lip=stateAt(10,22,0);assert.equal(sounds(lip,takeRelief(lip)).filter(id=>id==='stepStone').length,4);
});
