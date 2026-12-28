import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,fallIntoPit,moveParty,PIT_SAVE_DC,takeRelief} from './engine';
import {isPartyTileWalkable} from './freeLook';
import {reliefAction} from './world/caveLevels';
import {CAVE_PIT} from './world/caveRelief';
import {fallDice,landingBusy,landingDip,landingDone,pitOut,pitSquare,PIT_LIP,PIT_SHAFT,startPitFall,startPitLeap,stepPitFall,type PitFall} from './pitFall';
import type {GameState} from './types';

function atRim():GameState{
 const s=createInitialGameState(1465,true);
 s.floor=3;s.world.breached=true;s.x=10;s.y=22;s.dir=0;s.mode='playing';s.torchFuel=100;s.activeEnemyId=null;
 s.enemies=s.enemies.filter(e=>e.floor!==3);
 return s;
}
/** Dice that come out as written, one after another. */
const dice=(...rolls:number[])=>()=>{const v=rolls.shift();assert.ok(v!==undefined,'a die too many');return v;};
const fly=(f:PitFall)=>{let frames=0,most=0;while(!stepPitFall(f,1/60)){assert.ok(++frames<600);if(f.height< -1)most=Math.max(most,pitOut(f.x,f.y));}return {frames,most};};

test('a fall rolls one die for every ten feet',()=>{
 assert.equal(fallDice(CAVE_PIT.depth),3);
 assert.equal(fallDice(3.63),1);
 assert.equal(fallDice(2.5),0);
 assert.equal(fallDice(1000),20);
});

test('a failed Dexterity save takes the whole fall, a made one half of it',()=>{
 const s=atRim(),obr=s.party.player.stats.obr;
 const bad=fallIntoPit(s,false,dice(4,5,6,2));
 assert.equal(bad.saved,false);assert.equal(bad.damage,15);
 assert.equal(bad.state.party.player.hp,s.party.player.hp-15);
 assert.equal(bad.state.party.havel.hp,s.party.havel.hp,'Havel comes down by the rope');
 assert.equal(bad.state.relief,'pit');assert.deepEqual([bad.state.x,bad.state.y],[10,21]);
 assert.equal(reliefAction(bad.state),'rope_up');
 assert.deepEqual([takeRelief(bad.state).x,takeRelief(bad.state).y],[10,22],'the rope leads back up');
 const good=fallIntoPit(s,false,dice(4,5,6,PIT_SAVE_DC-obr));
 assert.equal(good.saved,true);assert.equal(good.damage,7);
 assert.match(good.state.logs.find(l=>l.rollBadge)!.rollBadge!,/Obratnost d20: \d+ \+ \d = 15 vs 15 · pád 3k6: 15/);
});

test('a leap taken on purpose saves with advantage',()=>{
 const s=atRim();
 const leap=fallIntoPit(s,true,dice(4,4,4,2,18));
 assert.equal(leap.saved,true);assert.equal(leap.damage,6);
 assert.match(leap.state.logs.find(l=>l.rollBadge)!.rollBadge!,/2 \/ 18 \(Výh\.\)/);
});

test('the fall can finish a wounded man, and the expedition with him',()=>{
 const s=atRim();s.party.player.hp=8;
 const end=fallIntoPit(s,false,dice(6,6,6,1,2));
 assert.equal(end.state.party.player.hp,0);
 assert.equal(end.state.mode,'gameover');assert.equal(end.state.outcome,'defeat');assert.equal(end.state.injuryDays,2);
});

test('nobody falls twice, and on the grid the pit stays shut: the rope is the only way',()=>{
 const s=atRim(),down=fallIntoPit(s,false,dice(1,1,1,20)).state;
 assert.equal(fallIntoPit(down,false).state,down);
 assert.equal(isPartyTileWalkable(s,10,21),false);
 const step=moveParty(s,'forward');
 assert.equal(step.moved,false);assert.equal(step.state.relief,undefined);
 assert.equal(pitSquare(s,10,21),true);assert.equal(pitSquare(down,10,21),false);
});

test('walking over the lip ends on the bottom, inside the shaft, in about a second and a half',()=>{
 // walking north over the south lip, and running across a side of it
 for(const [x,y,vx,vy] of [[10,21+PIT_LIP,0,-1.68],[10-PIT_LIP,21,1.68*1.42,.4]] as const){
  const f=startPitFall(x,y,vx,vy,false),{frames,most}=fly(f);
  assert.equal(f.height,-CAVE_PIT.depth);
  assert.ok(frames/60>1.2&&frames/60<1.7,String(frames));
  assert.ok(most<=PIT_LIP+1e-9);assert.ok(pitOut(f.x,f.y)<=PIT_SHAFT+1e-9);
 }
});

test('a leap from a few metres off goes up, over the lip and down, never through the floor',()=>{
 const f=startPitLeap(10,22.6,0,-1);
 let top=0;
 while(!stepPitFall(f,1/60)){top=Math.max(top,f.height);if(pitOut(f.x,f.y)>PIT_LIP)assert.ok(f.height>=0);}
 assert.ok(top>.3,String(top));assert.ok(pitOut(f.x,f.y)<=PIT_SHAFT+1e-9);assert.equal(f.jumped,true);
});

test('a bad landing lays him on the ground for a while, a good one only bends his knees',()=>{
 assert.equal(landingBusy({t:1,hard:true}),true);assert.equal(landingBusy({t:1,hard:false}),false);
 assert.ok(landingDip({t:.6,hard:true})>.9);assert.ok(landingDip({t:.13,hard:false})<.5);
 assert.equal(landingDip({t:2,hard:true}),0);assert.equal(landingDone({t:2,hard:true}),true);
});
