import test from 'node:test';
import assert from 'node:assert/strict';
import {CHURCH_SQUARES,churchRise} from './churchData';
import {CHURCH_AT,stairSolids} from './churchSolids';
import {LANE,LANE_EYE} from './churchStair';
import {gardenSolids} from './cloisterData';
import {standing,stops} from './body';
import {collidesAt,FREE_PLAYER_RADIUS} from './freeLook';
import {PLAN,PRECINCT,createPrecinct,siteById} from './precinctData';
import {TILE_METERS as S} from './world/coords';

const site=siteById('kostel')!,map=createPrecinct(),corner={x:site.x-PLAN.x0,y:site.y-PLAN.y0};
const walked=CHURCH_SQUARES.flatMap((row,r)=>[...row].flatMap((c,col)=>c==='.'?[{col,row:r}]:[]));
/** The squares on the edge of the plot one can walk: the four doors. */
const doors=walked.filter(({col,row})=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>(CHURCH_SQUARES[row+dy]?.[col+dx]??' ')===' '));

/** Where the body of the free view gets to from outside the west door, step by step of a quarter metre. */
function roam(shut:boolean){
 const closed=new Set(shut?doors.map(d=>(corner.x+d.col)+','+(corner.y+d.row)):[]);
 const open=(x:number,y:number)=>map.tiles[y]?.[x]?.kind==='floor'&&!closed.has(x+','+y);
 const solids=gardenSolids({floor:PRECINCT}),body=standing(),STEP=.25;
 const min={x:CHURCH_AT.x-3,z:CHURCH_AT.z-3},size={x:Math.round(96/STEP),z:Math.round(39/STEP)};
 const at=(i:number,j:number)=>({x:min.x+i*STEP,z:min.z+j*STEP});
 const seen=new Set<number>(),first={i:Math.round(1.5/STEP),j:Math.round((3+16.5)/STEP)},queue=[first];
 seen.add(first.j*size.x+first.i);
 while(queue.length){
  const {i,j}=queue.pop()!,from=at(i,j);
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const a=i+di,b=j+dj,key=b*size.x+a;
   if(a<0||b<0||a>=size.x||b>=size.z||seen.has(key))continue;
   const to=at(a,b);
   if(collidesAt(to.x/S,to.z/S,FREE_PLAYER_RADIUS,open)||stops(body,[...solids,...stairSolids({floor:PRECINCT},from.x,from.z)],from.x,from.z,to.x,to.z))continue;
   seen.add(key);queue.push({i:a,j:b});
  }
 }
 /** Is the point, in metres of the church's plot, one of those stood on? */
 return (x:number,z:number)=>seen.has(Math.round((z+3)/STEP)*size.x+Math.round((x+3)/STEP));
}

test('the church is entered by its four doors and every walked square is reached on foot',()=>{
 assert.equal(doors.length,4);
 const free=roam(false),barred=roam(true);
 for(const {col,row} of walked){
  // on the flight of the stair one stands on its middle, not in the middle of the square
  const stair=LANE.findIndex(q=>q.col===col&&q.row===row),x=stair<0?(col+.5)*S:LANE_EYE[stair].x,z=stair<0?(row+.5)*S:LANE_EYE[stair].z;
  assert.ok(free(x,z),`square ${col},${row} is not reached`);
  assert.ok(!barred(x,z)||doors.some(d=>d.col===col&&d.row===row),`square ${col},${row} is reached past a wall`);
 }
});

test('walls, pillars and the altar are not walked through',()=>{
 const free=roam(false);
 // the outer wall between two doors, a pillar of the nave, the high altar, the tower stair
 for(const [x,z] of [[36,1],[18,11],[80.75,16.5],[4.5,7]])assert.ok(!free(x,z),`${x}, ${z}`);
});

test('the well of the stair is entered at its head only: the rail stops one from the floor, the walls on the stair',()=>{
 assert.ok(roam(false)(77,9.4),'down the flight from the head of it');
 const across=(x:number,z:number,tx:number,tz:number)=>stops(standing(),stairSolids({floor:PRECINCT},CHURCH_AT.x+x,CHURCH_AT.z+z),CHURCH_AT.x+x,CHURCH_AT.z+z,CHURCH_AT.x+tx,CHURCH_AT.z+tz);
 // from the floor: from the north, from the south and from the east end
 assert.ok(across(77,7.8,77,8.2));assert.ok(across(77,11,77,10.5));assert.ok(across(81.7,9.4,81,9.4));
 // on the stair: not out through either side, and at the foot the way goes south
 assert.ok(across(77,9.2,77,8.9));assert.ok(across(77,9.9,77,10.2));assert.ok(!across(80.1,9.9,80.1,10.2));
 assert.ok(!across(73,9.4,74.5,9.4),'the head is open');
});

test('the map: walked squares of the church are paved ground, the rest stays the church',()=>{
 for(const [r,row] of CHURCH_SQUARES.entries())for(const [c,q] of [...row].entries()){
  if(q===' ')continue;
  const t=map.tiles[corner.y+r][corner.x+c];
  if(q==='.')assert.deepEqual([t.kind,t.yard,t.site],['floor','walk',undefined]);
  else assert.deepEqual([t.kind,t.site],['fixture','kostel']);
 }
});

test('the presbytery and the steps of the altar stand higher than the nave',()=>{
 assert.deepEqual([churchRise(40,16.5),churchRise(70,16.5),churchRise(79,16.5),churchRise(-5,16.5)],[0,.30,.75,0]);
});
