import test from 'node:test';
import assert from 'node:assert/strict';
import {CHURCH_AWAY,CHURCH_NEAR,DOORS,DOOR_AWAY,DOOR_NEAR,GLOOM,distanceToPlot,dryFrom,showsFull,showsInside,underRoof} from './churchView';
import {FLOORS,KROV_HEIGHT,SPECULA_HEIGHT} from './churchTower';
import {siteById} from './precinctData';
import {CELL_SIZE as C} from './gothicVaultGeo';

const s=siteById('kostel')!;
const plot=[[s.x,s.y,s.w,s.h],...(s.more??[])].map(([x,y,w,h])=>({x:(x-s.x)*C,z:(y-s.y)*C,w:w*C,d:h*C}));

test('the full church comes near and goes farther off, without flicker between',()=>{
 assert.equal(distanceToPlot(plot,1,1),0);
 assert.equal(distanceToPlot(plot,-10,1),10);
 const between=(CHURCH_NEAR+CHURCH_AWAY)/2;
 assert.equal(showsFull(between,false),false);
 assert.equal(showsFull(between,true),true);
});

test('the shadow behind each door stays on the plot of the church',()=>{
 for(const g of GLOOM)for(const [x,z] of [[g.x0,g.z0],[g.x1,g.z0],[g.x0,g.z1],[g.x1,g.z1]])assert.equal(distanceToPlot(plot,x,z),0,`${x}, ${z}`);
});

test('what is under the roof shows inside and by a door, and nothing falls under the roof',()=>{
 assert.ok(underRoof(40,16.5)&&underRoof(80,10));assert.ok(!underRoof(-3,16.5)&&!underRoof(40,40)&&!underRoof(80,1));
 for(const [x,z] of DOORS)assert.ok(showsInside(x,z,false));
 const between=(DOOR_NEAR+DOOR_AWAY)/2,west=DOORS[0];
 assert.equal(showsInside(west[0]-between,west[1],false),false);assert.equal(showsInside(west[0]-between,west[1],true),true);
});

test('under the ridge the walks are dry, and the ledges out of the dormers are in the weather',()=>{
 const eye=KROV_HEIGHT+1.46;
 for(const [key,[x,z]] of Object.entries(FLOORS.krov.spots)){
  const [col,row]=key.split(',').map(Number),ledge=col>2&&(row===3||row===7);
  assert.equal(underRoof(x,z,eye),!ledge,key);
  // from the floor of the church the same point of the plot is under the roof, over the lookout nothing is
  assert.ok(underRoof(x,z,1.46),key);assert.ok(!underRoof(x,z,SPECULA_HEIGHT+1.46),key);
 }
 // what keeps the rain off follows the eye: all the roofs below, fewer under the ridge, none over the tower
 assert.deepEqual([1.46,eye,SPECULA_HEIGHT+1.46].map(y=>dryFrom(y,['all'],['high'])),[['all'],['high'],[]]);
});
