import test from 'node:test';
import assert from 'node:assert/strict';
import {blockedBy,ceilingAt,penetration,supportAt,terrainHeight,type GroundState,type Solid} from './ground';
import {PLAN,PRECINCT} from './precinctData';
import {PONDS,basinOf,fullPonds,groundAt} from './ponds';
import {LEVELS} from './world/caveLevels';
import {TILE_METERS as S} from './world/coords';

const at=(floor:number,more:Partial<GroundState>={}):GroundState=>({floor,x:0,y:0,relief:undefined,frost:false,ponds:fullPonds(),ice:undefined,...more});
const metres=(u:number,v:number)=>[(u-PLAN.x0)*S,(v-PLAN.y0)*S] as const;

test('the ground of the grounds is the ground of the ponds, and flat indoors',()=>{
  for(let u=-34;u<=6;u+=.7)for(let v=-12;v<=4;v+=.7){
    const [x,z]=metres(u,v);
    assert.ok(Math.abs(terrainHeight(at(PRECINCT),x,z)-groundAt(u,v))<1e-9,`${u},${v}`);
  }
  for(const floor of [-1,0,1,2,3,4])assert.equal(terrainHeight(at(floor),40,40),0);
});

test('frost and Glacies lift the ground to the ice of a full pond',()=>{
  const b=basinOf(PONDS[0]),[x,z]=metres(b.cx,b.cy);
  assert.ok(terrainHeight(at(PRECINCT),x,z)<-1);
  assert.ok(Math.abs(terrainHeight(at(PRECINCT,{frost:true}),x,z)-(PONDS[0].full+.03))<1e-9);
  const cell=`${Math.floor(x/S)},${Math.floor(z/S)}`;
  assert.ok(Math.abs(terrainHeight(at(PRECINCT,{ice:{floor:PRECINCT,cells:[cell],left:60} as GroundState['ice']}),x,z)-(PONDS[0].full+.03))<1e-9);
});

test('the pit and the overhang have ground of their own',()=>{
  assert.equal(terrainHeight(at(3,{relief:'pit',x:10,y:21}),31,63),LEVELS.pit.height);
  assert.equal(terrainHeight(at(3,{relief:'top',x:11,y:8}),33,24),LEVELS.top.height);
});

const step:Solid={x0:2,x1:3,z0:0,z1:2,top:.5};
const beam:Solid={x0:5,x1:6,z0:0,z1:2,bottom:1.75,top:1.95};

test('a block carries the feet only up to where they can get',()=>{
  assert.deepEqual(supportAt([step],0,2.5,1,.3,.1),{y:0,solid:false});
  assert.deepEqual(supportAt([step],0,2.5,1,.5,.1),{y:.5,solid:true});
  assert.deepEqual(supportAt([step],0,1.5,1,1,.1),{y:0,solid:false});
});

test('the side of a high block stops a step, getting out is always allowed',()=>{
  assert.ok(blockedBy([step],1,1,1.8,1,.3,1.62,.35));
  assert.ok(!blockedBy([step],1.8,1,1,1,.3,1.62,.35));
  assert.ok(!blockedBy([step],1,1,1.8,1,.5,1.62,.35));
  assert.ok(penetration(step,2.5,1,.35)>penetration(step,2.1,1,.35));
});

test('one walks under a beam and bumps into it with a raised head',()=>{
  assert.ok(!blockedBy([beam],4,1,5.5,1,.3,1.62,.35));
  assert.ok(blockedBy([beam],4,1,5.5,1,.7,2.1,.35));
  assert.equal(ceilingAt([beam],5.5,1,1.62,.2),1.75);
  assert.equal(ceilingAt([beam],3,1,1.62,.2),Infinity);
});
