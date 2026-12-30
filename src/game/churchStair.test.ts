import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,moveParty,takeStair} from './engine';
import {standing,stops} from './body';
import {catCanStep} from './catWays';
import {LANDING,LANE,LANE_EYE} from './churchStair';
import {gardenSolids} from './cloisterData';
import {CHURCH_AT,stairSolids} from './churchSolids';
import {FLIGHT,flightDepth} from './flight';
import {createFreeCameraFromState,padGlide,stepFree3DPosition,stepPadGlide,type PadGlide} from './freeLook';
import {installGallery} from './galleryData';
import {terrainHeight} from './ground';
import {PRECINCT} from './precinctData';
import {loadExpeditionState,saveExpeditionState} from './saveState';
import {STAIR_LANDING,UNDERCROFT,UNDER_SHIFT,churchAt,installUndercroft,stairArrow,stairLead,stairPassage,stairShift,stairSpot,stairTorch} from './undercroft';
import {TILE_METERS as S} from './world/coords';
import type {Direction,GameState} from './types';

const roll=()=>20;
const HEAD=churchAt(LANE[0].col,LANE[0].row),MID=churchAt(LANE[1].col,LANE[1].row),FOOT=churchAt(LANE[2].col,LANE[2].row);
const at=(s:GameState)=>[s.floor,s.x,s.y];
function party(floor:number,x:number,y:number,dir:Direction):GameState{
 const s=createInitialGameState(1465,true);installGallery(s);
 s.enemies=[];s.crates=[];s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.mode='playing';
 return s;
}
function forward(s:GameState,dir:Direction):GameState{
 const r=moveParty({...s,dir},'forward',roll);
 assert.ok(r.moved,`${at(s)} facing ${dir}: ${r.bumpReason}`);
 return r.state;
}

test('stair: a flight drops 3.2 m in 6.12 m and no further',()=>{
 assert.deepEqual([flightDepth(-1),flightDepth(0),flightDepth(FLIGHT.run),flightDepth(20)],[0,0,3.2,3.2]);
 assert.ok(Math.abs(flightDepth(FLIGHT.run/2)-1.6)<1e-9);
});

test('stair: on the grid it is walked down into the crypt and up again, the floors changing on the way',()=>{
 let s=party(PRECINCT,HEAD.x,HEAD.y,1);
 delete (s.floors as Partial<GameState['floors']>)[UNDERCROFT];
 s=forward(s,1);assert.deepEqual(at(s),[PRECINCT,MID.x,MID.y]);
 s=forward(s,1);assert.deepEqual(at(s),[PRECINCT,FOOT.x,FOOT.y]);
 s=forward(s,2);assert.deepEqual(at(s),[UNDERCROFT,STAIR_LANDING[1].x,STAIR_LANDING[1].y]);
 assert.ok(s.floors[UNDERCROFT]);
 s=forward(s,2);assert.deepEqual(at(s),[UNDERCROFT,18,14]);
 s=forward(s,0);assert.deepEqual(at(s),[UNDERCROFT,STAIR_LANDING[1].x,STAIR_LANDING[1].y]);
 s=forward(s,0);assert.deepEqual(at(s),[PRECINCT,FOOT.x,FOOT.y]);
 s=forward(s,3);s=forward(s,3);assert.deepEqual(at(s),[PRECINCT,HEAD.x,HEAD.y]);
});

test('stair: on the grid the rail keeps the sides of the well, for the party and the cat',()=>{
 const shut=(col:number,row:number,dir:Direction)=>{
  const from=churchAt(col,row),[dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][dir];
  const s=party(PRECINCT,from.x,from.y,dir);
  assert.equal(moveParty(s,'forward',roll).moved,false,`${col},${row} facing ${dir}`);
  assert.equal(catCanStep(s,from.x,from.y,from.x+dx,from.y+dy),false,`cat ${col},${row} facing ${dir}`);
 };
 for(const q of [LANE[1],LANE[2]]){shut(q.col,q.row-1,2);shut(q.col,q.row,0);}
 shut(LANE[1].col,LANE[1].row+1,0);shut(LANE[1].col,LANE[1].row,2);
 shut(LANE[2].col+1,LANE[2].row,3);shut(LANE[2].col,LANE[2].row,1);
 shut(LANDING.col,LANDING.row,0);
});

test('stair: the eye stands on the flight and the ground under it goes down with it',()=>{
 const s=party(PRECINCT,MID.x,MID.y,1),spot=stairSpot(PRECINCT,MID.x,MID.y)!;
 assert.ok(Math.hypot(spot.x-CHURCH_AT.x-LANE_EYE[1].x,spot.z-CHURCH_AT.z-LANE_EYE[1].z)<1e-9);
 assert.ok(Math.abs(terrainHeight(s,spot.x,spot.z)+flightDepth(3))<1e-9);
 const pose=createFreeCameraFromState(s);
 assert.ok(Math.hypot(pose.x*S-spot.x,pose.y*S-spot.z)<1e-9);
 // the landing below lies under the paving at the very depth the crypt is built at
 const foot=stairSpot(PRECINCT,FOOT.x,FOOT.y)!,down=party(UNDERCROFT,18,12,2);installUndercroft(down);
 assert.ok(Math.abs(terrainHeight(s,foot.x,foot.z)+FLIGHT.drop-terrainHeight(down,foot.x+UNDER_SHIFT.x,foot.z+UNDER_SHIFT.z))<1e-9);
 assert.deepEqual(stairShift(PRECINCT,UNDERCROFT),{x:UNDER_SHIFT.x/S,y:UNDER_SHIFT.z/S});
 assert.equal(stairShift(PRECINCT,PRECINCT),null);
});

/** Walks the body of the free view as the picture does, a frame at a time, until `done`. */
function walk(start:{state:GameState;x:number;z:number},yaw:number,done:(x:number,z:number,floor:number)=>boolean){
 let {state,x,z}=start;
 const body=standing(),open=(tx:number,ty:number)=>state.floors[state.floor].tiles[ty]?.[tx]?.kind==='floor';
 for(let i=0;i<900;i++){
  if(done(x,z,state.floor))return {state,x,z};
  const solids=[...gardenSolids(state),...stairSolids(state,x,z)];
  const moved=stepFree3DPosition(x/S,z/S,yaw,{forward:1,strafe:0,sprint:false},1/60,open,undefined,
   (fx,fy,tx,ty)=>stops(body,solids,fx*S,fy*S,tx*S,ty*S));
  const led=stairLead(state.floor,moved.x*S,moved.y*S,Math.cos(yaw),Math.sin(yaw),2.4/60);
  const over=stairPassage(state.floor,{x,z},led);
  x=led.x;z=led.z;
  if(over){x+=over.dx;z+=over.dz;state=takeStair(state,{floor:over.floor,x:Math.floor(x/S),y:Math.floor(z/S)});assert.equal(state.floor,over.floor);}
 }
 assert.fail(`stuck (yaw ${yaw.toFixed(2)}) at floor ${state.floor}, ${x.toFixed(2)}, ${z.toFixed(2)}`);
}
const EAST=0,SOUTH=Math.PI/2,WEST=Math.PI,NORTH=-Math.PI/2;

test('stair: in the free view it is walked from the nave into the crypt and back without catching on a corner',()=>{
 // from several lines across the head, and turning at several points short of the end
 for(const [line,turn] of [[8.7,79.3],[9.4,79.7],[10.2,80]]){
  const church=(x:number)=>x-CHURCH_AT.x;
  let w={state:party(PRECINCT,churchAt(23,3).x,churchAt(23,3).y,1),x:CHURCH_AT.x+71.8,z:CHURCH_AT.z+line};
  w=walk(w,EAST,x=>church(x)>=turn-.01);
  assert.equal(w.state.floor,PRECINCT);
  w=walk(w,SOUTH,(_x,z,floor)=>floor===UNDERCROFT&&z>=43.5);
  assert.deepEqual(at(w.state),[UNDERCROFT,18,12],'the party goes by the square it changed floors on until the next');
  w=walk(w,NORTH,(_x,z,floor)=>floor===PRECINCT&&z-CHURCH_AT.z<=9.6);
  assert.deepEqual(at(w.state),[PRECINCT,FOOT.x,FOOT.y]);
  w=walk(w,WEST,x=>church(x)<=72.5);
  assert.equal(w.state.floor,PRECINCT);
 }
});

test('stair: from the crypt one walks up straight ahead, from anywhere across the square at its foot',()=>{
 for(const line of [54.9,55.5,56.5]){
  const s=party(UNDERCROFT,18,14,0);installUndercroft(s);
  let w=walk({state:s,x:line,z:43.5},NORTH,(_x,z,floor)=>floor===PRECINCT&&z-CHURCH_AT.z<=9.6);
  w=walk(w,WEST,x=>x-CHURCH_AT.x<=72.5);
  assert.equal(w.state.floor,PRECINCT);
 }
});

test('stair: the arrows of the free view lead down into the crypt and up again',()=>{
 let state=party(PRECINCT,HEAD.x,HEAD.y,1);
 const pose=createFreeCameraFromState(state),body=standing();
 const open=(tx:number,ty:number)=>state.floors[state.floor].tiles[ty]?.[tx]?.kind==='floor';
 const barrier=(fx:number,fy:number,tx:number,ty:number)=>stops(body,[...gardenSolids(state),...stairSolids(state,fx*S,fy*S)],fx*S,fy*S,tx*S,ty*S);
 const arrow=(move:'forward'|'turn_left'|'turn_right')=>{
  const from={x:Math.floor(pose.x),y:Math.floor(pose.y)},glide:PadGlide=padGlide(pose,null,move);
  const spot=move==='forward'?stairArrow(state.floor,from,{x:Math.floor(glide.x),y:Math.floor(glide.y)}):null;
  if(spot){glide.x=spot.x/S;glide.y=spot.z/S;}
  for(let i=0,on=true;on&&i<200;i++){
   const before={x:pose.x*S,z:pose.y*S};
   on=stepPadGlide(pose,glide,1/60,open,1,barrier);
   const over=stairPassage(state.floor,before,{x:pose.x*S,z:pose.y*S});
   if(over){pose.x+=over.dx/S;pose.y+=over.dz/S;glide.x+=over.dx/S;glide.y+=over.dz/S;state=takeStair(state,{floor:over.floor,x:Math.floor(pose.x),y:Math.floor(pose.y)});}
   else state={...state,x:Math.floor(pose.x),y:Math.floor(pose.y)};
  }
 };
 arrow('forward');arrow('forward');assert.deepEqual(at(state),[PRECINCT,FOOT.x,FOOT.y]);
 arrow('turn_right');arrow('forward');assert.equal(state.floor,UNDERCROFT);
 arrow('forward');assert.deepEqual(at(state),[UNDERCROFT,18,14]);
 arrow('turn_right');arrow('turn_right');arrow('forward');arrow('forward');assert.deepEqual(at(state),[PRECINCT,FOOT.x,FOOT.y]);
 arrow('turn_left');arrow('forward');arrow('forward');assert.deepEqual(at(state),[PRECINCT,HEAD.x,HEAD.y]);
});

test('stair: the light of the torch stays on this side of the walls of the well',()=>{
 const church=(x:number,z:number)=>({x:CHURCH_AT.x+x,z:CHURCH_AT.z+z});
 const under=(x:number,z:number)=>({x:church(x,z).x+UNDER_SHIFT.x,z:church(x,z).z+UNDER_SHIFT.z});
 // turned to a side wall in the middle of the flight
 assert.ok(Math.abs(stairTorch(PRECINCT,church(76.5,9.55),church(76.5,10.45))!.z-CHURCH_AT.z-10.1)<1e-9);
 assert.ok(Math.abs(stairTorch(PRECINCT,church(76.5,9.25),church(76.5,8.35))!.z-CHURCH_AT.z-8.7)<1e-9);
 // along the flight it stays where the hand holds it
 assert.deepEqual(stairTorch(PRECINCT,church(75,9.4),church(75.9,9.4)),church(75.9,9.4));
 // turned to the west side of the turn, above and below
 for(const [floor,at] of [[PRECINCT,church],[UNDERCROFT,under]] as const)
  assert.ok(Math.abs(stairTorch(floor,at(80.1,10.2),at(79.2,10.2))!.x-at(80.17,0).x)<1e-9);
 assert.equal(stairTorch(PRECINCT,church(75,12),church(75,13)),null,'in the nave nothing is moved');
 assert.equal(stairTorch(UNDERCROFT,under(75,9.4),under(76,9.4)),null);
});

test('stair: the floors do not change to and fro on one spot, nor for one who is not on the stair',()=>{
 const p=(x:number,z:number)=>({x:CHURCH_AT.x+x,z:CHURCH_AT.z+z});
 assert.equal(stairPassage(PRECINCT,p(80.1,10.2),p(80.1,10.3))?.floor,UNDERCROFT);
 assert.equal(stairPassage(PRECINCT,p(80.1,10.7),p(80.1,10.8)),null,'on the floor of the church above the landing');
 const under=(x:number,z:number)=>({x:p(x,z).x+UNDER_SHIFT.x,z:p(x,z).z+UNDER_SHIFT.z});
 assert.equal(stairPassage(UNDERCROFT,under(80.1,10.3),under(80.1,10.2)),null);
 assert.equal(stairPassage(UNDERCROFT,under(80.1,10.15),under(80.1,10.05))?.floor,PRECINCT);
});

test('stair: an expedition that was under the church before gets the landing opened',()=>{
 const s=party(UNDERCROFT,18,14,0);installUndercroft(s);
 const f=s.floors[UNDERCROFT],tiles=f.tiles.map(r=>[...r]);
 for(const l of STAIR_LANDING)tiles[l.y][l.x]={kind:'wall'};
 s.floors={...s.floors,[UNDERCROFT]:{...f,tiles}};
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 let back:GameState;
 try{assert.ok(saveExpeditionState(s));back=loadExpeditionState()!;assert.ok(back);}
 finally{if(old===undefined)delete g.window;else g.window=old;}
 for(const l of STAIR_LANDING)assert.equal(back.floors[UNDERCROFT].tiles[l.y][l.x].kind,'floor');
 assert.equal(back.floors[UNDERCROFT].tiles[14][18].kind,'floor');
});
