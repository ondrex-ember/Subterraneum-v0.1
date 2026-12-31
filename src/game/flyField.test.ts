import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInitialGameState} from './engine';
import {CELLA_FLY_ID} from './cellaFly';
import {flyField,gridFlyField,FLY_HEARING_METRES} from './audio/flyField';
import type {GameState} from './types';

const cella=()=>{const s=createInitialGameState(1465,true);s.floor=-1;s.x=34;s.y=2;s.dir=3;assert.ok(s.enemies.some(e=>e.id===CELLA_FLY_ID));return s;};
const ear=(x:number,z=7.5,yaw=0)=>({x,y:1.46,z,yaw});
const get=(s:GameState,x:number,t=4)=>flyField(s,ear(x),t).sources.find(a=>a.id===CELLA_FLY_ID);

test('continuous fly field attenuates and loses high frequencies with actual distance, not discrete tiles',()=>{
 const s=cella(),x=97.5;
 const near=get(s,x+1)!,middle=get(s,x+3.1)!,far=get(s,x+8.8)!,edge=get(s,x+10.49);
 assert.ok(near.gain>middle.gain&&middle.gain>far.gain&&far.gain>0);
 assert.ok(near.lowpass>far.lowpass);
 assert.ok(!edge||edge.gain<far.gain*.01);
 assert.equal(get(s,x+FLY_HEARING_METRES+1),undefined);
 assert.ok(gridFlyField(s,4).sources.some(v=>v.id===CELLA_FLY_ID));
 const other=get(s,x+1,4.7)!;
 assert.equal(other.id,near.id);assert.equal(other.phase,near.phase);assert.notEqual(other.rate,near.rate);
 assert.ok(other.gain>0);
});
test('fly field follows the actual moving actor and ear bearing; walls muffle it',()=>{
 const s=cella(),a={wx:32.5,wz:2.9,aiState:'idle'},actors=new Map([[CELLA_FLY_ID,a]]);
 const right=flyField(s,ear(97.5),4,actors).sources[0],left=flyField(s,ear(97.5,7.5,Math.PI),4,actors).sources[0];
 assert.ok(right.pan>.8&&left.pan<-.8);assert.ok(Math.abs(right.gain-left.gain)<1e-8);
 a.wx=31.5;const moved=flyField(s,ear(97.5),4,actors).sources[0];assert.ok(moved.gain<right.gain);
 const clear=flyField(s,ear(103.5),4).sources[0];s.floors[-1].tiles[2][33].kind='wall';
 const muffled=flyField(s,ear(103.5),4).sources[0];assert.ok(muffled.gain<clear.gain&&muffled.lowpass<clear.lowpass);
});
test('wing loops are absent while possessed, paused, dead, gone or on another floor; polyphony is bounded',()=>{
 const s=cella();
 assert.equal(flyField(s,ear(97.5),4,undefined,true).sources.length,0);
 const e=s.enemies.find(e=>e.id===CELLA_FLY_ID)!;
 for(let i=0;i<8;i++)s.enemies.push({...e,id:'fly-'+i});
 assert.equal(flyField(s,ear(97.5),4).sources.length,4);
 s.enemies=s.enemies.filter(e=>!e.id.startsWith('fly-'));s.mode='paused';
 assert.equal(flyField(s,ear(97.5),4).sources.length,0);
 s.mode='playing';e.hp=0;assert.equal(flyField(s,ear(97.5),4).sources.length,0);
 e.hp=e.maxHp;e.fled=true;assert.equal(flyField(s,ear(97.5),4).sources.length,0);
 e.fled=false;s.floor=1;assert.ok(!flyField(s,ear(97.5),4).sources.some(v=>v.id===CELLA_FLY_ID));
});
test('long fly recording is mono PCM with no quiet gaps, reasonable headroom and continuous seam',()=>{
 const b=readFileSync(new URL('../assets/subterraneum/audio/fly-wing-loop.wav',import.meta.url));
 assert.equal(b.readUInt16LE(20),1);assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt16LE(34),16);
 const fs=b.readUInt32LE(24),n=b.readUInt32LE(40)/2;assert.ok(n/fs>30);
 let peak=0;const window=Math.floor(fs/10);
 for(let i=0;i+window<=n;i+=window){
  let energy=0;for(let j=i;j<i+window;j++){const v=b.readInt16LE(44+2*j)/32768;energy+=v*v;peak=Math.max(peak,Math.abs(v));}
  assert.ok(Math.sqrt(energy/window)>.025,'no quiet gap in the continuous recording');
 }
 assert.ok(peak>.15&&peak<.95);
 assert.ok(Math.abs(b.readInt16LE(44)-b.readInt16LE(44+2*(n-1)))/32768<.08,'loop boundary has no abrupt jump');
});
