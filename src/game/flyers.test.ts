// Guard of docs/LETCI.md: what the fly does in the air, and that another flyer is only another profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {FLYERS,type Flyer} from './flyers';
import {createFlyMotion,flyAcoustic,stepFly,toggleFlySnap,FLY_CEILING_LIMIT,FLY_CLEARANCE,FLY_SNAP_REACH,type FlyWorld} from './muscaMotion';

/** A hall with a floor at 0 and a vault at 5, nothing else. */
const hall:FlyWorld={geometry:true,ground:()=>0,valid:()=>true,probe:(o,d,far)=>{
 const roof=d.y>1e-6?(5-o.y)/d.y:Infinity,floor=d.y<-1e-6?o.y/-d.y:Infinity,t=Math.min(roof,floor);
 return t>=0&&t<=far?{point:o.clone().addScaledVector(d,t),normal:new Vector3(0,roof<floor?-1:1,0),distance:t}:undefined;
}};
const still={forward:0,strafe:0,vertical:0,yaw:0};
const after=(flyer:Flyer|undefined,input:Partial<typeof still>,ticks:number)=>{
 const f=createFlyMotion(0,1,0,0,flyer);
 for(let i=0;i<ticks;i++)stepFly(f,hall,{...still,...input},.05);
 return f;
};

test('the fly keeps the numbers she had, and is what flies when nothing else is said',()=>{
 assert.deepEqual(FLYERS.musca,{air:5.2,rise:2.4,crawl:2.35,clearance:.13,clings:true,snap:.82,near:.52,ceiling:7.5,open:1.65,
  outdoor:{air:13,rise:6,low:3,high:14,ceiling:62}});
 assert.deepEqual([FLY_CLEARANCE,FLY_SNAP_REACH,FLY_CEILING_LIMIT],[.13,.82,7.5]);
 assert.equal(createFlyMotion(0,1,0,0).flyer,FLYERS.musca);
 assert.ok(Math.abs(after(undefined,{forward:1},20).position.x-5.2)<1e-6);
 assert.ok(Math.abs(after(undefined,{vertical:1},10).position.y-(1+2.4*.5))<1e-6);
});
test('another flyer is another profile: its own speed, its own distance from the vault',()=>{
 const big:Flyer={...FLYERS.musca,air:9,rise:4,clearance:.5};
 assert.ok(Math.abs(after(big,{forward:1},20).position.x-9)<1e-6);
 assert.ok(Math.abs(after(big,{vertical:1},100).position.y-4.5)<1e-6);
 assert.ok(flyAcoustic(9,0,false,big).gain===flyAcoustic(5.2,0,false).gain);
});
test('only one that clings settles on the vault',()=>{
 const under=(flyer:Flyer)=>createFlyMotion(0,4.6,0,0,flyer);
 assert.equal(toggleFlySnap(under(FLYERS.musca),hall,0),true);
 const bird=under({...FLYERS.musca,clings:false});
 assert.equal(toggleFlySnap(bird,hall,0),false);
 assert.equal(bird.normal,null);
});
