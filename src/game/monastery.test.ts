import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,createMonasteryVisit,interactDungeon,moveParty,performHomeAction,turnParty,relightTorch,getContextualInteractLabel} from './engine';
import {createMonasteryFloor,FACILITIES,HOME_FUEL_MAX,HOME_POS,JOB_DEFS} from './monasteryData';
import * as THREE from 'three';
import {buildMonasteryLevel} from './monasteryGeometry';
test('The new upper floor preserves the original underground start and all three existing floors',()=>{
 const s=createInitialGameState(1465,true);assert.equal(s.floor,1);assert.deepEqual([s.x,s.y],[3,8]);
 assert.deepEqual(Object.keys(s.floors).sort(),['-1','-2','0','1','2','6']);
 assert.equal(s.floors[0].tiles[HOME_POS.garden.y][HOME_POS.garden.x].kind,'monastery_up');
 assert.equal(s.floors[0].tiles.some(r=>r.some(t=>t.kind==='hatch_down')),true);
});
test('Both rooms are connected, actual fixtures block steps, and the route spends no RPG torch or XP',()=>{
 let s=createMonasteryVisit();const fuel=s.torchFuel,xp=s.party.player.xp;
 for(let i=0;i<3;i++)s=moveParty(s,'forward').state;assert.equal(s.y,2);
 assert.equal(moveParty(s,'forward').moved,false);
 assert.equal(interactDungeon(s).state.activeInscription?.facility,'hearth');
 s=moveParty(s,'backward').state;s=turnParty(s,1);
 for(let i=0;i<6;i++){const res=moveParty(s,'forward');assert.equal(res.moved,true);s=res.state;}
 assert.equal(s.x,9);s=turnParty(s,-1);s=moveParty(s,'forward').state;
 assert.equal(interactDungeon(s).state.activeInscription?.facility,'cookfire');
 assert.equal(s.torchFuel,fuel);assert.equal(s.party.player.xp,xp);
 const found=s.floors[-1].tiles.flat().map(t=>t.facility??t.wallFacility?.facility).filter(Boolean);
 assert.deepEqual([...new Set(found)].sort(),Object.keys(FACILITIES).sort());
});
test('The same player goes out by the north wing to the original grove and re-enters',()=>{
 let s=createMonasteryVisit();s.x=6;s.y=3;s.dir=0;
 s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y,s.dir],[-1,48,9,0]);
 for(let i=0;i<4;i++)s=moveParty(s,'forward').state;s=turnParty(s,-1);for(let i=0;i<2;i++)s=moveParty(s,'forward').state;assert.deepEqual([s.x,s.y],[46,5]);
 s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[-2,51,14]);assert.equal(s.floors[-2].tiles[14][52].kind,'monastery_up');
 s=turnParty(turnParty(s,1),1);s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[-1,46,5]);
 s.x=48;s.y=9;s.dir=2;s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[-1,6,3]);
});
test('Fuel duration, cap, ash/soot cooldown and station authorization follow local rules',()=>{
 let s=createMonasteryVisit();assert.equal(performHomeAction(s,{kind:'fuel',fuel:'log'}),s);
 for(let i=0;i<3;i++)s=moveParty(s,'forward').state;s=interactDungeon(s).state;
 const fuel=s.monastery.fuel,stock=s.monastery.stock.log;
 s=performHomeAction(s,{kind:'fuel',fuel:'log'});assert.equal(s.monastery.fuel,fuel+14400);assert.equal(s.monastery.stock.log,stock-1);
 s=performHomeAction(s,{kind:'fuel',fuel:'charcoal'});s=performHomeAction(s,{kind:'fuel',fuel:'log'});s=performHomeAction(s,{kind:'fuel',fuel:'log'});assert.ok(s.monastery.fuel<=HOME_FUEL_MAX);
 s=performHomeAction(s,{kind:'sweep'});assert.equal(s.monastery.stock.ash,4);assert.equal(s.monastery.stock.carbonBlack,4);assert.equal(performHomeAction(s,{kind:'sweep'}),s);
 assert.equal(performHomeAction(s,{kind:'window'}),s);
});
test('Recipe cannot be collected early or duplicated, and does not change RPG inventory',()=>{
 let s=createMonasteryVisit();s.x=9;s.y=2;s.dir=0;s=interactDungeon(s).state;
 const grose=s.grose;
 s=performHomeAction(s,{kind:'start',job:'porridge'});assert.equal(s.monastery.stock.oats,4);assert.equal(s.monastery.jobs[0].readyAt,s.monastery.time+JOB_DEFS.porridge.duration);
 assert.equal(performHomeAction(s,{kind:'collect',job:'porridge'}),s);
 s=performHomeAction(s,{kind:'wait',seconds:3600});s=performHomeAction(s,{kind:'collect',job:'porridge'});
 assert.equal(s.monastery.stock.porridge,1);assert.equal(performHomeAction(s,{kind:'collect',job:'porridge'}),s);assert.equal(s.grose,grose);
});

test('Moravian hatch is exactly at western Foculus (1,3) and enters the original dungeon spawn without restarting',()=>{
 let s=createMonasteryVisit(1465);
 s.x=1;s.y=3;s.dir=3;
 assert.equal(s.floors[-1].tiles[3][1].kind,'hatch_down');
 s.grose=37;s.torchFuel=64;s.party.player.hp=19;s.monastery.stock.ash=4;
 const original=s;
 const r=interactDungeon(s);
 assert.equal(r.sound,'stairs');s=r.state;
 assert.deepEqual([s.floor,s.x,s.y,s.dir],[1,3,8,0]);
 assert.equal(s.grose,37);assert.equal(s.torchFuel,64);assert.equal(s.party.player.hp,19);assert.equal(s.monastery.stock.ash,4);
 assert.deepEqual(s.enemies,original.enemies);assert.equal(s.floors[1].tiles[8][3].kind,'foculus_up');
 assert.equal(moveParty(s,'forward').moved,true);
 s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y,s.dir],[-1,1,3,1]);
 assert.equal(s.grose,37);assert.deepEqual(s.enemies,original.enemies);
});
test('Hatch is reachable from in front, does not teleport from distant or wrong-facing tiles, and old grove hatch still connects to its original cellar location',()=>{
 let s=createMonasteryVisit();s.x=2;s.y=3;s.dir=1;
 assert.equal(interactDungeon(s).state.floor,-1);
 s.dir=3;assert.equal(interactDungeon(s).state.floor,1);
 s.x=3;s.y=3;assert.equal(interactDungeon(s).state.floor,-1);
 s=createInitialGameState(1465,true);s.floor=-2;s.x=48;s.y=16;s.dir=0;
 s=interactDungeon(s).state;
 assert.deepEqual([s.floor,s.x,s.y],[1,1,1]);
 s=interactDungeon(s).state;
 assert.deepEqual([s.floor,s.x,s.y],[-2,48,16]);
});

test('Garden casement is on the south wall of the requested walkable square; its state is independent',()=>{
 let s=createMonasteryVisit();s.x=5;s.y=5;s.dir=2;
 assert.equal(s.floors[-1].tiles[5][5].kind,'floor');assert.equal(moveParty(s,'forward').moved,false);
 assert.equal(getContextualInteractLabel(s),FACILITIES.gardenWindow.label);
 s=interactDungeon(s).state;assert.equal(s.activeInscription?.facility,'gardenWindow');
 s=performHomeAction(s,{kind:'window'});assert.equal(s.monastery.gardenWindowOpen,false);assert.equal(s.monastery.windowOpen,true);
 s=performHomeAction(s,{kind:'window'});assert.equal(s.monastery.gardenWindowOpen,true);
 s=turnParty(s,1);assert.notEqual(getContextualInteractLabel(s),FACILITIES.gardenWindow.label);
 assert.equal(performHomeAction(s,{kind:'window'}),s);
});
test('No wall lamp of the house hangs in the air',()=>{
 const map=createMonasteryFloor(),home=buildMonasteryLevel(new THREE.Group(),map,null,()=>null);
 const lamps=home.lights.filter(l=>l.color===0xffc28c);assert.ok(lamps.length>10);
 const solid=map.tiles.flatMap((row,y)=>row.flatMap((t,x)=>t.kind==='wall'?[[x*3,y*3] as const]:[]));
 for(const l of lamps){
  // the bracket holds the flame half a metre out, the door columns another third from the wall behind them
  const gap=Math.min(...solid.map(([x,z])=>Math.hypot(Math.max(x-l.x,0,l.x-x-3),Math.max(z-l.z,0,l.z-z-3))));
  assert.ok(gap<=.85,`lamp at ${l.x.toFixed(2)}, ${l.z.toFixed(2)} is ${gap.toFixed(2)} m from any wall`);
 }
 home.dispose();
});
