import test from 'node:test';
import assert from 'node:assert/strict';
import {WING_BEAT,wingBeat} from './wingedFlight';

const SAMPLES=Array.from({length:2000},(_,i)=>i/200);

test('a resting wing is folded and still',()=>{
 assert.deepEqual(wingBeat(3.3,3,false),{lift:0,down:0,fold:1,bob:0});
});

test('a beat goes all the way up and down, and only draws in on the way up',()=>{
 const beat=SAMPLES.map(t=>wingBeat(t,3,true));
 assert.ok(beat.some(b=>b.lift>.99)&&beat.some(b=>b.down>.99));
 for(const b of beat){
  assert.ok(b.lift===0||b.down===0);
  assert.ok(b.fold>=0&&b.fold<=WING_BEAT.fold&&Math.abs(b.bob)<=WING_BEAT.bob);
 }
 const descending=wingBeat(.1/3,3,true),rising=wingBeat((WING_BEAT.down+(1-WING_BEAT.down)/2)/3,3,true);
 assert.equal(descending.fold,0);assert.ok(rising.fold>.3);
});

test('the wing never jumps, gliding or not',()=>{
 for(const glides of [false,true]){
  let last=wingBeat(0,3,true,glides);
  for(let t=.004;t<9;t+=.004){
   const now=wingBeat(t,3,true,glides);
   assert.ok(Math.abs((now.lift-now.down)-(last.lift-last.down))<.2,`t=${t} glides=${glides}`);
   last=now;
  }
 }
});

test('a calm jackdaw holds its wings out now and then',()=>{
 const held=wingBeat(WING_BEAT.glide/2,3.5,true,true);
 assert.deepEqual([held.lift,held.down,held.fold],[WING_BEAT.glideLift,0,0]);
});
