import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,moveParty,takeRelief} from './engine';
import {deriveAudioCues,footstep} from './audio/events';
import {
 CAMPANILE_HEIGHT,CLIMB_PACE,FLIGHTS,FLOORS,LOFT_HEIGHT,SPECULA_HEIGHT,TOWER_DOOR,TOWER_LANDING,clampToFloor,climbStep,floorCell,floorSpot,
 stairExit,towerDoor,towerPoint,type Climb,type FloorId,type StairId,
} from './churchTower';
import {CHURCH_AT} from './churchSolids';
import {createFreeCameraFromState} from './freeLook';
import {terrainHeight} from './ground';
import {PRECINCT} from './precinctData';
import {readExpedition,serializeExpedition} from './saveState';
import {inRect} from './stairFlight';
import {onLevel} from './world/caveLevels';
import {TILE_METERS as S} from './world/coords';
import type {Direction,GameState} from './types';

const roll=()=>20;
const NORTH:Direction=0,EAST:Direction=1,SOUTH:Direction=2,WEST:Direction=3;
const FLOOR_IDS:readonly FloorId[]=['loft','campanile','specula'];
/** The square of the tower's plot, as the floors name them. */
const square=(col:number,row:number)=>({x:TOWER_DOOR.x+col-2,y:TOWER_DOOR.y+row-2});
const name=(s:GameState)=>(s.x-TOWER_DOOR.x+2)+','+(s.y-TOWER_DOOR.y+2);

function party(relief:FloorId,at=TOWER_LANDING,dir:Direction=SOUTH):GameState{
 const s=createInitialGameState(1465,true);
 s.enemies=[];s.crates=[];s.floor=PRECINCT;s.x=at.x;s.y=at.y;s.dir=dir;s.relief=relief;s.mode='playing';
 return s;
}
/** Steps on the way one faces until the stair lets out. */
function climb(s:GameState,stair:StairId):GameState{
 for(let n=0;n<40&&s.relief===stair;n++){
  const r=moveParty(s,'forward',roll);
  assert.ok(r.moved,`${stair} at ${s.climb}: ${r.bumpReason}`);
  s=r.state;
 }
 return s;
}

test('tower top: from the loft the key leads onto the stair to the bells, and the stair walks or is skipped',()=>{
 const loft=party('loft');
 assert.equal(getContextualInteractLabel(loft),'Po schodech nahoru ke zvonům');
 const on=takeRelief(loft);
 assert.deepEqual([on.relief,on.x,on.y],['turris_alta',FLIGHTS.turris_alta.stand.x,FLIGHTS.turris_alta.stand.y]);
 assert.equal(getContextualInteractLabel(on),'Vyjít až ke zvonům');
 const skipped=takeRelief(on);
 assert.deepEqual([skipped.relief,skipped.climb,name(skipped)],['campanile',undefined,'2,2']);
 assert.equal(getContextualInteractLabel(skipped),'Po schodech dolů na kruchtu');
 const walked=climb(on,'turris_alta');
 assert.deepEqual([walked.relief,name(walked),walked.dir],['campanile','2,2',SOUTH]);
 assert.equal(terrainHeight(walked,CHURCH_AT.x+4.5,CHURCH_AT.z+13),CAMPANILE_HEIGHT);
 // facing down the stair the key goes down
 assert.equal(getContextualInteractLabel({...on,dir:(on.dir+2)%4 as Direction}),'Sejít až na kruchtu');
 // down on foot: back through the mouth of the landing
 const back=moveParty({...walked,dir:WEST},'forward',roll);
 assert.equal(back.state.relief,'turris_alta');
 const down=climb(back.state,'turris_alta');
 assert.deepEqual([down.relief,name(down)],['loft','2,2']);
 assert.equal(terrainHeight(down,CHURCH_AT.x+4.5,CHURCH_AT.z+13),LOFT_HEIGHT);
});

test('tower top: the oak stair from the bells to the lookout, and back',()=>{
 const before=party('campanile',square(2,3),WEST);
 assert.equal(getContextualInteractLabel(before),'Po schodech nahoru na vyhlídku');
 const first=moveParty(before,'forward',roll);
 assert.equal(first.state.relief,'scala');
 const up=climb(first.state,'scala');
 assert.deepEqual([up.relief,name(up),up.dir],['specula','2,4',EAST]);
 assert.equal(terrainHeight(up,CHURCH_AT.x+4.5,CHURCH_AT.z+10),SPECULA_HEIGHT);
 assert.equal(getContextualInteractLabel(up),'Po schodech dolů ke zvonům');
 assert.equal(takeRelief(takeRelief(up)).relief,'campanile');
 const down=climb(moveParty({...up,dir:WEST},'forward',roll).state,'scala');
 assert.deepEqual([down.relief,name(down)],['campanile','2,3']);
});

test('tower top: the step sounds of oak on the oak stair, and of stone on the floors and the stone stairs',()=>{
 const bells=party('campanile',square(2,3),WEST),first=moveParty(bells,'forward',roll).state;
 assert.deepEqual([footstep(bells),footstep(first)],['stepStone','stepOak']);
 assert.deepEqual(deriveAudioCues(bells,first,{kind:'move',moved:true}).map(c=>c.id),['stepOak']);
 const skipped=takeRelief(first);
 const byKey=deriveAudioCues(first,skipped,{kind:'interact',result:'none'}).map(c=>c.id);
 assert.deepEqual(byKey,['stepOak','stepOak','stepOak','stepOak']);
 assert.equal(footstep(skipped),'stepStone');
 const stone=takeRelief(party('loft'));
 assert.equal(footstep(stone),'stepStone');
});

/** The squares the grid reaches from where `s` stands, walking its floor without taking a stair. */
function reach(s:GameState):Set<string>{
 const seen=new Set([name(s)]),queue=[s];
 for(let q=queue.shift();q;q=queue.shift())for(const dir of [NORTH,EAST,SOUTH,WEST]){
  const r=moveParty({...q,dir},'forward',roll);
  if(!r.moved||r.state.relief!==s.relief||seen.has(name(r.state)))continue;
  seen.add(name(r.state));queue.push(r.state);
 }
 return seen;
}

test('tower top: the grid walks every square of the bell floor and of the lookout',()=>{
 for(const [floor,at] of [['campanile',TOWER_LANDING],['specula',square(2,4)]] as const)
  assert.deepEqual([...reach(party(floor,at))].sort(),Object.keys(FLOORS[floor].spots).sort(),floor);
 // the rail round the head of the stair bars the middle of the lookout from the south
 const north=party('specula',square(1,3),SOUTH),r=moveParty(north,'forward',roll);
 assert.ok(!r.moved);assert.match(r.bumpReason!,/Zábradlí|zábradlí/);
});

test('tower top: every place to stand is in its own square, on its floor and inside its rails',()=>{
 for(const id of ['campanile','specula'] as const){
  const floor=FLOORS[id];
  for(const [key,[x,z]] of Object.entries(floor.spots)){
   assert.equal(Math.floor(x/S)+','+Math.floor(z/S),key,`${id} ${key}`);
   assert.ok(floor.rects.some(([x0,x1,z0,z1])=>inRect([x0-1e-9,x1+1e-9,z0-1e-9,z1+1e-9],x,z)),`${id} ${key} outside the rails`);
  }
 }
});

test('tower top: wherever a floor holds the body, it stands on a square of that floor',()=>{
 for(const id of FLOOR_IDS)for(let x=0;x<=10;x+=.15)for(let z=5;z<=25;z+=.15){
  const p=clampToFloor(id,(CHURCH_AT.x+x)/S,(CHURCH_AT.z+z)/S);
  assert.ok(floorCell(id,Math.floor(p.x),Math.floor(p.y)),`${id} ${x.toFixed(2)},${z.toFixed(2)}`);
 }
});

/** Holds W from a mouth until the stair lets out; gives the floor and how long it took. */
function run(c:Climb,look:number){
 let p=climbStep(c,1,look,0),view=look+p.turn,frames=0;
 while(!p.done&&frames<6000){p=climbStep(c,1,view,CLIMB_PACE/30);view+=p.turn;frames++;}
 return {...p,seconds:frames/30};
}

test('tower top: in the free view one walks into the mouths and climbs to the bells, the lookout and down',()=>{
 const into=(relief:FloorId,x:number,z:number,flight:StairId)=>{
  const c=towerDoor(PRECINCT,relief,CHURCH_AT.x+x,CHURCH_AT.z+z,-1,0)!;
  assert.ok(c,`${relief} ${x},${z}`);assert.equal(c.flight,flight);
  return c;
 };
 // on the loft: the south side of the landing goes up, the north side down
 into('loft',6.8,7.3,'turris');
 for(const [relief,x,z,flight,done] of [
  ['loft',6.75,7.9,'turris_alta','campanile'],['campanile',6.75,7.9,'turris_alta','loft'],
  ['campanile',6.2,11.55,'scala','specula'],['specula',6.7,11.55,'scala','campanile'],
 ] as const){
  const p=run(into(relief,x,z,flight),Math.PI);
  assert.equal(p.done,done,`${flight} from ${relief}`);
  assert.equal(p.y,FLOORS[done].height);
  // out of the stair one stands on the floor, inside its rails, on the square the state is given
  const out=stairExit(flight,p.done as FloorId,SOUTH);
  assert.equal(out.relief,done);
  assert.equal(Math.floor(p.x/S)+','+Math.floor(p.z/S),out.x+','+out.y,`${flight} to ${done}`);
  const held=clampToFloor(done,p.x/S,p.z/S);
  assert.ok(Math.hypot(held.x-p.x/S,held.y-p.z/S)<1e-9,`out of ${flight} one is within the rails of ${done}`);
  assert.ok(p.seconds>8&&p.seconds<40,`${p.seconds} s`);
 }
});

test('tower top: a save made up there comes back there',()=>{
 for(const s of [party('campanile'),party('specula',square(2,4)),takeRelief(party('loft')),takeRelief(party('campanile',square(2,3)))]){
  const back=readExpedition(serializeExpedition(s))!;
  assert.deepEqual([back.relief,back.climb,back.x,back.y],[s.relief,s.climb,s.x,s.y]);
  assert.equal(onLevel(back),s.relief);
  const pose=createFreeCameraFromState(back);
  if(back.climb!==undefined)assert.ok(Math.abs(pose.climbY!-towerPoint(back.climb,back.relief as StairId).y)<1e-9,`${back.relief}: ${pose.climbY}`);
  else{
   // on a floor the view stands where the grid does, at the floor's height
   const spot=floorSpot(back.relief as FloorId,back.x,back.y);
   assert.ok(Math.hypot(pose.x*S-spot.x,pose.y*S-spot.z)<1e-6,back.relief!);
   assert.equal(terrainHeight(back,pose.x*S,pose.y*S),FLOORS[back.relief as FloorId].height);
  }
 }
});
