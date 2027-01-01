import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,moveParty,takeRelief} from './engine';
import {deriveAudioCues,footstep} from './audio/events';
import {
 CLIMB_PACE,FLIGHTS,FLOORS,KROV_HEIGHT,LOFT_HEIGHT,SPECULA_HEIGHT,TOWER_DOOR,TOWER_LANDING,TRIFORIUM_HEIGHT,clampToFloor,climbStep,floorCell,
 floorSpot,stairExit,towerDoor,towerPoint,upperStairPlace,type Climb,type FloorId,type StairId,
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
const FLOOR_IDS=Object.keys(FLOORS) as FloorId[];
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

/** The stone stair floor by floor, from the loft to the bells. */
const STOREYS=[
 {from:'loft',stair:'turris_alta',to:'triforium',up:'Po schodech nahoru na triforium',ahead:'Vyjít až na triforium',back:'Sejít až na kruchtu'},
 {from:'triforium',stair:'turris_tri',to:'krov',up:'Po schodech nahoru do krovu',ahead:'Vyjít až do krovu',back:'Sejít až na triforium'},
 {from:'krov',stair:'turris_krov',to:'campanile',up:'Po schodech nahoru ke zvonům',ahead:'Vyjít až ke zvonům',back:'Sejít až do krovu'},
] as const;

test('tower top: the stone stair goes on from floor to floor, up by the key and down by walking into it',()=>{
 let s=party('loft');
 for(const {from,stair,to,up,ahead,back} of STOREYS){
  assert.equal(getContextualInteractLabel(s),up);
  const on=takeRelief(s);
  assert.deepEqual([on.relief,on.x,on.y],[stair,FLIGHTS[stair].stand.x,FLIGHTS[stair].stand.y]);
  assert.equal(getContextualInteractLabel(on),ahead);
  const skipped=takeRelief(on);
  assert.deepEqual([skipped.relief,skipped.climb,name(skipped)],[to,undefined,'2,2']);
  // facing down the stair the key goes down
  const turned={...on,dir:(on.dir+2)%4 as Direction};
  assert.equal(getContextualInteractLabel(turned),back);
  assert.equal(takeRelief(turned).relief,from);
  s=climb(on,stair);
  assert.deepEqual([s.relief,name(s),s.dir],[to,'2,2',SOUTH]);
  assert.equal(terrainHeight(s,CHURCH_AT.x+4.5,CHURCH_AT.z+13),FLOORS[to].height);
 }
 // on the bell floor no stone stair leads higher, so the key offers the way down
 assert.equal(getContextualInteractLabel(s),'Po schodech dolů do krovu');
 // down on foot: through the mouth of each landing
 for(const {from,stair} of [...STOREYS].reverse()){
  const mouth=moveParty({...s,dir:WEST},'forward',roll);
  assert.equal(mouth.state.relief,stair);
  s=climb(mouth.state,stair);
  assert.deepEqual([s.relief,name(s)],[from,'2,2']);
 }
 assert.equal(terrainHeight(s,CHURCH_AT.x+4.5,CHURCH_AT.z+13),LOFT_HEIGHT);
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

test('tower top: on the floors the step sounds of what is laid there',()=>{
 for(const [relief,col,row,sound] of [
  // the room of the tower is boarded, the galleries are stone
  ['triforium',1,5,'stepOak'],['triforium',5,3,'stepStone'],
  // under the ridge the walks are planks and the ledges outside are stone
  ['krov',5,5,'stepOak'],['krov',7,4,'stepOak'],['krov',19,6,'stepOak'],['krov',5,3,'stepStone'],['krov',19,7,'stepStone'],
 ] as const)assert.equal(footstep(party(relief,square(col,row))),sound,`${relief} ${col},${row}`);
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

test('tower top: the grid walks every square of every floor',()=>{
 for(const floor of FLOOR_IDS)
  assert.deepEqual([...reach(party(floor,floor==='specula'?square(2,4):TOWER_LANDING))].sort(),Object.keys(FLOORS[floor].spots).sort(),floor);
 // the balustrade keeps one in the gallery of the triforium
 const gallery=moveParty(party('triforium',square(5,3),SOUTH),'forward',roll);
 assert.ok(!gallery.moved);assert.match(gallery.bumpReason!,/Zábradlí/);
 // the rail round the head of the stair bars the middle of the lookout from the south
 const north=party('specula',square(1,3),SOUTH),r=moveParty(north,'forward',roll);
 assert.ok(!r.moved);assert.match(r.bumpReason!,/Zábradlí|zábradlí/);
});

test('tower top: every place to stand is in its own square, on its floor and inside its rails',()=>{
 for(const id of FLOOR_IDS){
  const floor=FLOORS[id];
  for(const [key,[x,z]] of Object.entries(floor.spots)){
   assert.equal(Math.floor(x/S)+','+Math.floor(z/S),key,`${id} ${key}`);
   assert.ok(floor.rects.some(([x0,x1,z0,z1])=>inRect([x0-1e-9,x1+1e-9,z0-1e-9,z1+1e-9],x,z)),`${id} ${key} outside the rails`);
  }
 }
});

test('tower top: wherever a floor holds the body, it stands on a square of that floor',()=>{
 for(const id of FLOOR_IDS){
  const [x0,x1,z0,z1]=FLOORS[id].over;
  for(let x=x0-1;x<=x1+1;x+=.15)for(let z=z0-1;z<=z1+1;z+=.15){
   const p=clampToFloor(id,(CHURCH_AT.x+x)/S,(CHURCH_AT.z+z)/S);
   assert.ok(floorCell(id,Math.floor(p.x),Math.floor(p.y)),`${id} ${x.toFixed(2)},${z.toFixed(2)}`);
  }
 }
});

/** Holds W from a mouth until the stair lets out; gives the floor and how long it took. */
function run(c:Climb,look:number){
 let p=climbStep(c,1,look,0),view=look+p.turn,frames=0;
 while(!p.done&&frames<6000){p=climbStep(c,1,view,CLIMB_PACE/30);view+=p.turn;frames++;}
 return {...p,seconds:frames/30};
}

test('tower top: in the free view one walks into the mouths and climbs floor by floor to the lookout and down',()=>{
 const into=(relief:FloorId,x:number,z:number,flight:StairId)=>{
  const c=towerDoor(PRECINCT,relief,CHURCH_AT.x+x,CHURCH_AT.z+z,-1,0)!;
  assert.ok(c,`${relief} ${x},${z}`);assert.equal(c.flight,flight);
  return c;
 };
 // on a landing the south side goes up and the north side down
 into('loft',6.8,7.3,'turris');
 for(const [relief,x,z,flight,done] of [
  ['loft',6.75,7.9,'turris_alta','triforium'],['triforium',6.75,7.3,'turris_alta','loft'],
  ['triforium',6.75,7.9,'turris_tri','krov'],['krov',6.75,7.3,'turris_tri','triforium'],
  ['krov',6.75,7.9,'turris_krov','campanile'],['campanile',6.75,7.9,'turris_krov','krov'],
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
  // the last piece, from the roof to the bells, is the shortest
  assert.ok(p.seconds>3&&p.seconds<40,`${flight}: ${p.seconds} s`);
 }
});

test('tower top: a save made up there comes back there',()=>{
 for(const s of [party('triforium',square(5,3)),party('krov',square(19,7)),party('campanile'),party('specula',square(2,4)),
  takeRelief(party('loft')),takeRelief(party('triforium')),takeRelief(party('krov')),takeRelief(party('campanile',square(2,3)))]){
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

test('tower top: a save from the one long stair comes back on the flight that has its step',()=>{
 const first=FLIGHTS.turris_alta.path;
 // on the old stair the metres ran on past the first landing, so much for each degree round the newel
 const old=(deg:number)=>first.metres(750)+(deg-750)*.95*Math.PI/180;
 assert.deepEqual(upperStairPlace(first.length-1),{relief:'turris_alta',climb:first.length-1});
 for(const [deg,relief,height] of [
  [2500,'turris_tri',TRIFORIUM_HEIGHT+(2500-1786)*(KROV_HEIGHT-TRIFORIUM_HEIGHT)/(3589-1786)],
  [3750,'turris_krov',KROV_HEIGHT+(3750-3589)*3/(3950-3589)],
 ] as const){
  const place=upperStairPlace(old(deg));
  assert.equal(place.relief,relief);
  assert.ok(Math.abs(FLIGHTS[relief].path.at(place.climb).y-height)<.05,`${deg}°: ${FLIGHTS[relief].path.at(place.climb).y}`);
  const back=readExpedition(serializeExpedition({...takeRelief(party('loft')),climb:old(deg)}))!;
  assert.deepEqual([back.relief,back.climb],[relief,place.climb]);
 }
});
