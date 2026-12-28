import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,createMonasteryVisit,moveParty,interactDungeon,turnParty} from './engine';
import {CAT_DELTAS,CAT_PROFILE,catPlacement,catSafeTile,localFriendlyCat,reconcileFriendlyCat} from './friendlyCat';
import {callCat} from './homeKeep';
import {CELL_SIZE} from './gothicVaultGeo';
import {FriendlyCatModel} from './friendlyCatModel';
import {HOME_POS} from './monasteryData';
import {BREACH,CAVE_ENTRY,SANCTUM} from './world/caveData';
import {serializeExpedition} from './saveState';
import type {GameState} from './types';
const catNear=(s:GameState)=>{
 const c=localFriendlyCat(s)!;assert.ok(c);assert.equal(c.floor,s.floor);
 assert.ok(Math.abs(c.x-s.x)+Math.abs(c.y-s.y)<=1);
 if(c.x!==s.x||c.y!==s.y)assert.ok(catSafeTile(s,c.x,c.y));
 const p=catPlacement(s,c);assert.equal(Math.floor(p.x),c.x);assert.equal(Math.floor(p.y),c.y);
};
test('Felis initially lives in Foculus, not the party or first cellar',()=>{
 const s=createInitialGameState(1465,true);assert.equal(s.friendlyCat?.floor,-1);assert.equal(s.friendlyCat?.following,false);assert.equal(localFriendlyCat(s),null);
 assert.deepEqual(Object.keys(s.party).sort(),['havel','player']);assert.ok(!s.enemies.some(e=>e.id===s.friendlyCat?.id));
 const home=createMonasteryVisit();catNear(home);assert.equal(home.friendlyCat?.following,true);
 assert.equal(home.friendlyCat?.hp,CAT_PROFILE.maxHp);
});
test('Felis follows real steps and does not change RNG, loot, resources, or combat',()=>{
 let s=createMonasteryVisit();const fuel=s.torchFuel;
 for(let i=0;i<3;i++){const r=moveParty(s,'forward');assert.equal(r.moved,true);s=r.state;catNear(s);}
 const c=s.friendlyCat;const blocked=moveParty(s,'forward');assert.equal(blocked.moved,false);assert.deepEqual(blocked.state.friendlyCat,c);
 const turning=turnParty(s,1);assert.deepEqual(turning.friendlyCat,c);assert.equal(s.torchFuel,fuel);
 let noCat=structuredClone(s);delete noCat.friendlyCat;
 const withCat=moveParty(s,'backward').state,without=moveParty(noCat,'backward').state;
 delete withCat.friendlyCat;delete without.friendlyCat;assert.deepEqual(withCat,without);
});
test('Felis travels all portals and follows a breach round-trip, without crossing blocked cells',()=>{
 let s=createMonasteryVisit();s.enemies=[];
 s.x=HOME_POS.hatch.x;s.y=HOME_POS.hatch.y;s.dir=3;
 s=interactDungeon(s).state;assert.equal(s.floor,1);catNear(s);
 s=interactDungeon(s).state;assert.equal(s.floor,-1);catNear(s);
 s.x=HOME_POS.entry.x;s.y=HOME_POS.entry.y;s.dir=2;
 s=interactDungeon(s).state;assert.equal(s.floor,-2);catNear(s);s.dir=0;
 s=interactDungeon(s).state;assert.equal(s.floor,-1);catNear(s);
 s.x=6;s.y=3;s.dir=0;s=interactDungeon(s).state;assert.ok(s.floor===-1&&s.x>=45);catNear(s);
 s.x=46;s.y=5;s.dir=3;s=interactDungeon(s).state;assert.equal(s.floor,-2);catNear(s);s.dir=1;
 s=interactDungeon(s).state;assert.equal(s.floor,-1);catNear(s);
 s.floor=2;s.x=BREACH.fromX;s.y=BREACH.fromY;s.dir=BREACH.approachDir;s.bag.worn_iron_pickaxe=1;
 s=reconcileFriendlyCat(s);s=interactDungeon(s).state;assert.equal(s.world.breached,true);
 s.x=SANCTUM.portal.x;s.y=SANCTUM.portal.y-1;s.dir=2;s=reconcileFriendlyCat(s);s=interactDungeon(s).state;
 s=moveParty(s,'forward').state;assert.equal(s.floor,3);assert.equal(s.x,CAVE_ENTRY.x);catNear(s);
 s=moveParty(s,'backward').state;assert.equal(s.floor,2);catNear(s);
});
test('Felis optional old-save field has safe default and a persistent local identity',()=>{
 const old=createInitialGameState(1465,true);delete old.friendlyCat;
 const normalized=reconcileFriendlyCat(old);assert.equal(normalized.friendlyCat?.following,false);assert.equal(old.friendlyCat,undefined);
 const s=createMonasteryVisit();const loaded=JSON.parse(serializeExpedition(s)) as GameState;
 assert.deepEqual(reconcileFriendlyCat(loaded).friendlyCat,s.friendlyCat);
 loaded.friendlyCat={...loaded.friendlyCat!,x:999,y:999};catNear(reconcileFriendlyCat(loaded));
});
test('Felis model is small full-3D articulated matte geometry; no GPU or DOM needed',()=>{
 const m=new FriendlyCatModel(),s=createMonasteryVisit();
 m.update(s,0,.016);assert.equal(m.root.visible,true);
 m.root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(m.root),size=box.getSize(new THREE.Vector3());
 assert.ok(size.x>.20&&size.x<1.6&&size.y>.5&&size.y<1.1&&size.z>.2&&size.z<1.6);
 const start=m.root.position.clone(),n=moveParty(s,'forward').state;m.update(n,.1,.1);
 assert.ok(start.distanceTo(m.root.position)>0);
 const elsewhere=createInitialGameState(1465,true);m.update(elsewhere,2,.1);assert.equal(m.root.visible,false);
 m.dispose();assert.equal(m.root.parent,null);
});
test('Felis trots behind on the march and comes round by the side once the party stands',()=>{
 let s=createInitialGameState(1465,true);s.enemies=[];callCat(s);
 const m=new FriendlyCatModel(),cam={x:(s.x+.5)*CELL_SIZE,z:(s.y+.5)*CELL_SIZE},[fx,fz]=CAT_DELTAS[s.dir];
 let ahead=0,nearest=9,settled=0;
 const run=(seconds:number)=>{for(let t=0;t<seconds;t+=1/60){
  const gx=(s.x+.5)*CELL_SIZE,gz=(s.y+.5)*CELL_SIZE,d=Math.hypot(gx-cam.x,gz-cam.z),step=Math.min(d,7/60);
  if(d>1e-6){cam.x+=(gx-cam.x)/d*step;cam.z+=(gz-cam.z)/d*step;}
  m.update(s,t,1/60,{x:cam.x,z:cam.z,fx,fz,moving:d>.01});
  const dx=m.root.position.x-cam.x,dz=m.root.position.z-cam.z;
  ahead=dx*fx+dz*fz;nearest=Math.min(nearest,Math.hypot(dx,dz));settled=Math.max(settled,ahead);
 }};
 run(.05);
 for(let i=0;i<4;i++){
  const from={x:s.x,y:s.y},r=moveParty(s,'forward');assert.equal(r.moved,true);s=r.state;
  assert.deepEqual([s.friendlyCat!.x,s.friendlyCat!.y],catSafeTile(s,from.x,from.y)?[from.x,from.y]:[s.x,s.y],'the square just left, unless it is a hatch');
  settled=-9;run(.45);assert.ok(settled<.2,`step ${i+1}: ${settled.toFixed(2)} m ahead of the camera`);
 }
 nearest=9;run(5);assert.ok(ahead>1,`comes round: ${ahead}`);assert.ok(nearest>.45,`never through the camera: ${nearest}`);
 // She sits in front; when the party walks on, she lets it pass and never runs ahead of the new square.
 s=createInitialGameState(1465,true);s.enemies=[];callCat(s);cam.x=(s.x+.5)*CELL_SIZE;cam.z=(s.y+.5)*CELL_SIZE;run(5);assert.ok(ahead>1);
 s=moveParty(s,'forward').state;nearest=9;run(.9);assert.ok(ahead<.2,`passed by: ${ahead}`);assert.ok(nearest>.4,`beside, not through: ${nearest}`);
 m.dispose();
});

