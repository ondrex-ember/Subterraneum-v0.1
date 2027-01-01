import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,moveParty,walkTower} from './engine';
import {
 CLIMB_PACE,LOFT_HEIGHT,STATIONS,TOWER,TOWER_DOOR,TOWER_LANDING,TOWER_NEWEL,TowerTravel,clampToLoft,climbStep,loftCell,loftSpot,overLoft,
 stairBend,towerArrow,towerDoor,towerFunnel,towerLamp,towerStep,
} from './churchTower';
import {standing,stops} from './body';
import {gardenSolids} from './cloisterData';
import {CHURCH_AT} from './churchSolids';
import {FREE_PLAYER_RADIUS,FREE_WALK_SPEED,collidesAt,createFreeCameraFromState,isBodyWalkable,isPartyTileWalkable,padGlide,stepFree3DPosition,stepPadGlide} from './freeLook';
import {terrainHeight} from './ground';
import {PRECINCT} from './precinctData';
import {readExpedition,serializeExpedition} from './saveState';
import {turnBetween} from './spiral';
import {onLevel} from './world/caveLevels';
import {TILE_METERS as S} from './world/coords';
import type {Direction,GameState} from './types';

const roll=()=>20;
function party(dir:Direction):GameState{
 const s=createInitialGameState(1465,true);
 s.enemies=[];s.crates=[];s.floor=PRECINCT;s.x=TOWER_DOOR.x;s.y=TOWER_DOOR.y;s.dir=dir;s.mode='playing';
 return s;
}
function step(s:GameState,dir:Direction):GameState{
 const r=moveParty({...s,dir},'forward',roll);
 assert.ok(r.moved,`${s.relief}/${s.x},${s.y} facing ${dir}: ${r.bumpReason}`);
 return r.state;
}
const WEST:Direction=3;

test('tower: the path starts before the door, ends on the loft and only ever climbs on the way',()=>{
 const foot=TOWER.at(0),head=TOWER.at(TOWER.length);
 assert.deepEqual([foot.x,foot.z,foot.y],[7.5,7.1,0]);
 assert.deepEqual([head.x,head.z,head.y],[6.75,7.9,LOFT_HEIGHT]);
 // out at the foot one walks due east, into the nave
 assert.ok(Math.abs(turnBetween(TOWER.at(0).yaw,Math.PI))<.05,String(TOWER.at(0).yaw));
 // out at the top one walks due south, onto the bridge
 assert.ok(Math.abs(turnBetween(head.yaw,Math.PI/2))<.05,String(head.yaw));
 let was=foot;
 for(let d=.05;d<=TOWER.length;d+=.05){
  const p=TOWER.at(d);
  assert.ok(p.y>=was.y-1e-9,`down at ${d}`);
  assert.ok(Math.hypot(p.x-was.x,p.z-was.z)<=.0501,`a jump at ${d}`);
  assert.ok(Math.abs(turnBetween(was.yaw,p.yaw))<.25,`the way turns too sharply at ${d}`);
  // between the newel and the wall of the shaft, except on the way in and out through the door
  const r=Math.hypot(p.x-4.5,p.z-7.05);
  assert.ok(r>.75&&(r<1.3||p.x>5.4),`off the stair at ${d}: ${r}`);
  was=p;
 }
});

test('tower: on the grid eight steps west and on lead up to the loft, and eight back down',()=>{
 let s=party(WEST);
 s=step(s,WEST);assert.deepEqual([s.x,s.y,s.relief],[TOWER_NEWEL.x,TOWER_NEWEL.y,'turris']);
 const heights=[terrainHeight(s,CHURCH_AT.x+4.5,CHURCH_AT.z+7.9)];
 // the face follows the stair round
 for(let k=2;k<8;k++){s=step(s,s.dir);assert.equal(s.relief,'turris');heights.push(TOWER.at(s.climb!).y);}
 assert.ok(heights.every((h,i)=>!i||h>heights[i-1]),String(heights));
 s=step(s,s.dir);
 assert.deepEqual([s.x,s.y,s.relief,s.climb,s.dir],[TOWER_LANDING.x,TOWER_LANDING.y,'loft',undefined,2]);
 assert.equal(onLevel(s),'loft');
 // down again: back through the door, facing west
 s=step(s,WEST);assert.equal(s.relief,'turris');
 for(let k=0;k<6;k++){s=step(s,s.dir);assert.equal(s.relief,'turris');}
 s=step(s,s.dir);
 assert.deepEqual([s.x,s.y,s.relief,s.dir],[TOWER_DOOR.x,TOWER_DOOR.y,undefined,1]);
});

test('tower: stepping back goes the other way without turning round, sideways does not go',()=>{
 let s=step(party(WEST),WEST);
 const sideways=moveParty({...s,dir:0},'forward',roll);
 assert.ok(!sideways.moved);assert.match(sideways.bumpReason!,/nahoru, nebo dolů/);
 const back=moveParty(s,'backward',roll);
 assert.ok(back.moved);assert.deepEqual([back.state.relief,back.state.dir],[undefined,s.dir]);
 assert.equal(towerStep({...party(0)},0,false),null,'only westward is the door');
});

test('tower: the loft is a level of its own over the nave, fenced in',()=>{
 let s=party(WEST);s=step(s,WEST);for(let k=0;k<7;k++)s=step(s,s.dir);
 assert.equal(s.relief,'loft');
 for(const dir of [2,2,2] as Direction[]){s=step(s,dir);assert.ok(loftCell(s.x,s.y));}
 assert.equal(terrainHeight(s,CHURCH_AT.x+4.5,CHURCH_AT.z+13),LOFT_HEIGHT);
 // the grounds outside the church stay where they were
 assert.ok(!overLoft(CHURCH_AT.x+40,CHURCH_AT.z+16));assert.ok(terrainHeight(s,CHURCH_AT.x+40,CHURCH_AT.z+16)<1);
 // over the rail nobody steps
 const east=moveParty({...s,dir:1},'forward',roll);
 assert.ok(!east.moved);assert.match(east.bumpReason!,/Zábradlí/);
 // the free view is held inside the rail and round the organ
 const inSquares=(x:number,z:number)=>({x:(CHURCH_AT.x+x)/S,y:(CHURCH_AT.z+z)/S});
 for(const [x,z] of [[9,15],[2.7,15],[0,22],[5,30]]){
  const p=inSquares(x,z),to=clampToLoft(p.x,p.y),m={x:to.x*S-CHURCH_AT.x,z:to.y*S-CHURCH_AT.z};
  assert.ok(m.x<=7.4+1e-9&&m.z<=23.2+1e-9,`${x},${z}`);
  assert.ok(!(m.x<3.8&&m.z>13.4&&m.z<19.4),'not in the organ');
 }
 for(const [col,row] of [[0,3],[1,4],[2,5],[0,7]]){
  const spot=loftSpot(s.x-(s.x-TOWER_DOOR.x)+col-2,TOWER_DOOR.y+row-2);
  const p=inSquares(spot.x-CHURCH_AT.x,spot.z-CHURCH_AT.z),to=clampToLoft(p.x,p.y);
  assert.ok(Math.abs(to.x-p.x)<1e-9&&Math.abs(to.y-p.y)<1e-9,`the eye of square ${col},${row} is on the loft`);
 }
});

test('tower: in the free view one walks into the door and W leads all the way up, S all the way down',()=>{
 const at=(x:number,z:number)=>[CHURCH_AT.x+x,CHURCH_AT.z+z] as const;
 assert.equal(towerDoor(PRECINCT,undefined,...at(6.9,7.1),1,0),null,'walking away from it');
 assert.equal(towerDoor(PRECINCT,undefined,...at(8.5,7.1),-1,0),null,'not at it yet');
 const c=towerDoor(PRECINCT,undefined,...at(6.9,7.1),-1,0)!;
 assert.ok(c&&c.sense===1&&c.s<1.2);
 let look=Math.PI,p=climbStep(c,1,look,0),steps=0;
 const run=(forward:number,glance:number)=>{p=climbStep(c,forward,look+glance,CLIMB_PACE/30);look+=p.turn;steps++;};
 // half way up one looks back over the shoulder and goes on; the first steps square him to the stair
 while(!p.done&&steps<2000)run(1,c.s>5&&c.s<7?Math.PI:0);
 assert.equal(p.done,'loft');assert.equal(p.y,LOFT_HEIGHT);
 // out at the top he faces the way the path leaves by, whatever way he faced walking in
 assert.ok(Math.abs(turnBetween(look,TOWER.at(TOWER.length).yaw))<.1,`${look}`);
 assert.ok(steps/30>5&&steps/30<12,`${steps/30} s to climb`);
 const down=towerDoor(PRECINCT,'loft',...at(6.8,7.3),-1,0)!;
 assert.ok(down&&down.sense===-1);
 Object.assign(c,down);look=Math.PI;steps=0;
 p=climbStep(c,1,look,0);
 while(!p.done&&steps<2000)run(1,0);
 assert.equal(p.done,'ground');assert.equal(p.y,0);
 // backing in with S he keeps looking out of the door and climbs all the same
 const backing=towerDoor(PRECINCT,undefined,...at(6.9,7.1),-1,0,0)!;
 assert.ok(backing&&Math.abs(backing.skew)<.6,`${backing.skew}`);
 const low=backing.s;climbStep(backing,1,0,.3);assert.ok(backing.s>low,'the key that took him in leads him on');
 // an arrow of the pad leads down too: facing down the stair he is out at the foot facing east
 Object.assign(c,{s:STATIONS[2],sense:-1,held:false,target:-.01,slip:{x:0,z:0},skew:0});
 look=TOWER.at(c.s).yaw+Math.PI+stairBend(c.s,-1);
 do run(0,0);while(!p.done&&steps<4000);
 assert.equal(p.done,'ground');assert.ok(Math.abs(turnBetween(look,0))<.1,`${look}`);
 // half way, S goes back the way one came
 Object.assign(c,{s:STATIONS[4],sense:1,held:false,target:null,slip:{x:0,z:0},skew:0});
 const s0=c.s;climbStep(c,-1,TOWER.at(c.s).yaw,.2);assert.ok(c.s<s0);
});

test('tower: on the grid the eye glides along the path from station to station and out',()=>{
 const travel=new TowerTravel();
 let s=party(WEST);
 assert.equal(travel.step(s,1/60),null);
 const run=()=>{let p=travel.step(s,1/60),n=0,last=p,far=0;
  for(;p&&n<240;n++){const q=travel.step(s,1/60);if(q&&last)far=Math.max(far,Math.hypot(q.x-last.x,q.z-last.z,q.y-last.y));p=q;last=q??last;if(q&&n>90)break;}
  assert.ok(far<.2,`the eye jumps ${far}`);return last!;};
 s=step(s,WEST);
 let p=run();assert.ok(Math.abs(p.y-TOWER.at(STATIONS[1]).y)<1e-3);
 for(let k=0;k<6;k++){s=step(s,s.dir);p=run();}
 s=step(s,s.dir);p=run();
 assert.equal(travel.step(s,1/60),null,'on the loft the ordinary camera takes over');
});

test('tower: the torch stays inside the shaft, and only there',()=>{
 const eye={x:CHURCH_AT.x+4.5,z:CHURCH_AT.z+8},lamp={x:CHURCH_AT.x+4.5,z:CHURCH_AT.z+9.5};
 const kept=towerLamp(PRECINCT,'turris',eye,lamp)!;
 assert.ok(Math.abs(kept.z-CHURCH_AT.z-8.6)<1e-9);
 assert.equal(towerLamp(PRECINCT,undefined,eye,lamp),null);
 assert.equal(towerLamp(PRECINCT,'turris',eye,{x:eye.x,z:eye.z+.2}),null);
});

test('tower: a save made on the stair or on the loft comes back there; a stray one is put on the ground',()=>{
 let s=step(party(WEST),WEST);s=step(s,s.dir);s=step(s,s.dir);
 let back=readExpedition(serializeExpedition(s))!;
 assert.deepEqual([back.relief,back.climb,back.x,back.y],['turris',s.climb,s.x,s.y]);
 const pose=createFreeCameraFromState(back);
 assert.ok(Math.abs(pose.climbY!-TOWER.at(s.climb!).y)<1e-9&&pose.climbY!>2);
 for(let k=0;k<5;k++)s=step(s,s.dir);
 back=readExpedition(serializeExpedition(s))!;
 assert.equal(back.relief,'loft');
 assert.equal(onLevel({...back,x:back.x+20}),undefined);
 const left=walkTower(back,{...TOWER_DOOR,dir:1});
 assert.deepEqual([left.relief,left.climb],[undefined,undefined]);
});

// ---- from the nave: the pier beside the door --------------------------------------------------------------------------

const inChurch=(s:GameState)=>({
 open:(x:number,y:number)=>isPartyTileWalkable(s,x,y),
 barred:(fx:number,fy:number,tx:number,ty:number)=>stops(standing(),gardenSolids({floor:PRECINCT}),fx*S,fy*S,tx*S,ty*S),
});
/** One who holds W in the free view from x,z of the church's plot, as the view walks him. True once the door takes him. */
function walkIn(x:number,z:number,yaw:number):boolean{
 const {open,barred}=inChurch(party(WEST)),dt=1/60;
 let px=(CHURCH_AT.x+x)/S,py=(CHURCH_AT.z+z)/S;
 for(let i=0;i<300;i++){
  const hx=Math.cos(yaw),hz=Math.sin(yaw);
  if(towerDoor(PRECINCT,undefined,px*S,py*S,hx,hz,yaw))return true;
  const ny=py+towerFunnel(PRECINCT,undefined,px*S,py*S,hx,hz,FREE_WALK_SPEED*S*dt)/S;
  if(!collidesAt(px,ny,FREE_PLAYER_RADIUS,open)&&!barred(px,py,px,ny))py=ny;
  ({x:px,y:py}=stepFree3DPosition(px,py,yaw,{forward:1,strafe:0,sprint:false},dt,open,FREE_PLAYER_RADIUS,barred));
 }
 return false;
}

test('from the nave one walks at the niche and the stair takes him, past the pier beside the door',()=>{
 for(const x of [9.4,10.5,13.5])for(const z of [6.6,7.1,7.5,8])assert.ok(walkIn(x,z,Math.PI),`straight from ${x}, ${z}`);
 for(const x of [10.5,13.5])assert.ok(walkIn(x,8.5,Math.PI),`straight from ${x}, 8.5`);
 for(const turn of [-.35,.35])assert.ok(walkIn(10.5,7.5,Math.PI+turn),`aslant ${turn}`);
});

test('one who does not walk into the niche is not moved aside',()=>{
 const at=(x:number,z:number,hx:number,hz:number,relief?:string)=>towerFunnel(PRECINCT,relief,CHURCH_AT.x+x,CHURCH_AT.z+z,hx,hz,.05);
 assert.ok(at(10,8,-1,0)<0);
 assert.ok(at(10,6.2,-1,0)>0);
 assert.equal(at(10,6.9,-1,0),0,'already on the way in');
 assert.equal(at(10,5.5,-1,0),0,'the square to the north');
 assert.equal(at(10,8,1,0),0,'walking out');
 assert.equal(at(10,8,0,-1),0,'walking by');
 assert.equal(at(10,8,0,0),0,'standing');
 assert.equal(at(14,8,-1,0),0,'far off');
 assert.equal(at(10,10.5,-1,0),0,'the square beside');
 assert.equal(at(10,8,-1,0,'loft'),0,'overhead');
});

test('the arrow before the niche walks past the pier into the square of the door',()=>{
 const {open,barred}=inChurch(party(WEST));
 const pose=createFreeCameraFromState({...party(WEST),x:TOWER_DOOR.x+1});
 const glide=padGlide(pose,null,'forward');
 const spot=towerArrow(PRECINCT,undefined,{x:Math.floor(pose.x),y:Math.floor(pose.y)},{x:Math.floor(glide.x),y:Math.floor(glide.y)});
 assert.ok(spot);
 glide.x=spot.x/S;glide.y=spot.z/S;
 for(let i=0;i<200&&stepPadGlide(pose,glide,1/60,open,1,barred);i++);
 assert.deepEqual([Math.floor(pose.x),Math.floor(pose.y)],[TOWER_DOOR.x,TOWER_DOOR.y]);
 assert.ok(Math.abs(pose.x*S-CHURCH_AT.x-7.5)<.1,'in the middle of the way: '+(pose.x*S-CHURCH_AT.x));
});

// ---- from the loft: turning round, or stepping back -------------------------------------------------------------------

function onTheLoft():GameState{
 let s=step(party(WEST),WEST);
 for(let k=0;k<7;k++)s=step(s,s.dir);
 assert.equal(s.relief,'loft');
 return s;
}
const NORTH:Direction=0,SOUTH:Direction=2;

test('tower: on the grid one who turns round on the loft walks back down',()=>{
 let s=step(onTheLoft(),NORTH);
 assert.deepEqual([s.relief,s.climb,s.dir],['turris',STATIONS[7],WEST]);
 for(let k=0;k<7;k++)s=step(s,s.dir);
 assert.deepEqual([s.x,s.y,s.relief],[TOWER_DOOR.x,TOWER_DOOR.y,undefined]);
});

test('tower: on the grid stepping back off the loft goes down backwards, all the way',()=>{
 let s=onTheLoft();
 assert.equal(s.dir,SOUTH,'one comes out facing south');
 for(let k=0;k<8;k++){
  const r=moveParty(s,'backward',roll);
  assert.ok(r.moved,`step ${k}: ${r.bumpReason}`);
  s=r.state;
 }
 assert.deepEqual([s.x,s.y,s.relief],[TOWER_DOOR.x,TOWER_DOOR.y,undefined]);
});

/** One who holds W, or S, on the loft from x,z of the church's plot. Gives the way onto the stair once it takes him. */
function walkOff(x:number,z:number,yaw:number,forward:1|-1=1){
 const loft={...party(WEST),relief:'loft' as const},open=(tx:number,ty:number)=>isBodyWalkable(loft,tx,ty),dt=1/60;
 let px=(CHURCH_AT.x+x)/S,py=(CHURCH_AT.z+z)/S;
 for(let i=0;i<400;i++){
  const door=towerDoor(PRECINCT,'loft',px*S,py*S,Math.cos(yaw)*forward,Math.sin(yaw)*forward,yaw);
  if(door)return door;
  const to=stepFree3DPosition(px,py,yaw,{forward,strafe:0,sprint:false},dt,open,FREE_PLAYER_RADIUS);
  ({x:px,y:py}=clampToLoft(to.x,to.y));
 }
 return null;
}

test('tower: in the free view the stair takes him down when he walks or backs north off the bridge',()=>{
 const north=-Math.PI/2,south=Math.PI/2;
 // turned round right where he came out, from further down the bridge, a little aslant, and backing
 const ways=[walkOff(6.75,7.9,north),walkOff(6.75,9.8,north),walkOff(7.1,9,north),walkOff(6.75,7.9,north-.4),walkOff(6.75,7.9,north+.4),walkOff(6.75,7.9,south,-1),walkOff(6.75,9.8,south,-1)];
 ways.forEach((door,i)=>{
  assert.ok(door&&door.sense===-1,`way ${i}`);
  const low=door!.s,forward=i>4?-1:1,look=i>4?south:north;
  // the view turns the sense to the key that took him in: it is that key which leads him on
  door!.sense=(door!.sense*forward) as 1|-1;
  let p=climbStep(door!,forward,look,.3),view=look+p.turn;
  assert.ok(door!.s<low,`way ${i} leads down`);
  for(let n=0;n<2000&&!p.done;n++){p=climbStep(door!,forward,view,CLIMB_PACE/30);view+=p.turn;}
  assert.equal(p.done,'ground',`way ${i}`);
 });
 assert.equal(towerDoor(PRECINCT,'loft',CHURCH_AT.x+6.75,CHURCH_AT.z+7.4,0,1),null,'walking away from the stair');
 assert.equal(towerDoor(PRECINCT,'loft',CHURCH_AT.x+6.75,CHURCH_AT.z+7.4,1,0),null,'walking along the rail');
 assert.equal(towerDoor(PRECINCT,'loft',CHURCH_AT.x+4.5,CHURCH_AT.z+10.5,0,-1),null,'elsewhere on the loft');
});

/** Walks the loft with the keys from x,z of the plot for `frames` pictures, as the view does; gives where it ends. */
function walkLoft(x:number,z:number,yaw:number,forward:number,strafe:number,frames=600){
 const loft={...party(WEST),relief:'loft' as const},open=(tx:number,ty:number)=>isBodyWalkable(loft,tx,ty),dt=1/60;
 let px=(CHURCH_AT.x+x)/S,py=(CHURCH_AT.z+z)/S;
 for(let i=0;i<frames;i++){
  const to=stepFree3DPosition(px,py,yaw,{forward,strafe,sprint:false},dt,open,FREE_PLAYER_RADIUS);
  ({x:px,y:py}=clampToLoft(to.x,to.y));
 }
 return {x:px*S-CHURCH_AT.x,z:py*S-CHURCH_AT.z};
}

test('tower: on the loft the keys walk from where one comes out, straight along the bridge and on',()=>{
 const south=Math.PI/2,west=Math.PI;
 // out of the stair one faces south; W takes him down the bridge to the end of the gallery
 // the south wall of the loft flickers closer than this
 assert.ok(walkLoft(6.75,7.9,south,1,0).z>22.7,'to the far end');
 // S and the side steps move him too
 assert.ok(walkLoft(6.75,12,south,-1,0,60).z<8+3,'backwards');
 assert.ok(walkLoft(6.75,15,south,0,1,120).x<4.2,'across the gallery, short of the organ');
 assert.ok(walkLoft(3,10.5,west,1,0).x<2,'to the side of the organ');
});

test('tower: wherever the loft holds the body, it stands on a square of the loft',()=>{
 for(let x=0;x<=10;x+=.15)for(let z=5;z<=25;z+=.15){
  const p=clampToLoft((CHURCH_AT.x+x)/S,(CHURCH_AT.z+z)/S);
  assert.ok(loftCell(Math.floor(p.x),Math.floor(p.y)),`${x.toFixed(2)},${z.toFixed(2)}`);
 }
});
