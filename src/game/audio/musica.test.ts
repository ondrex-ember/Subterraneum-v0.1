import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MUSICA_DURATION,MUSICA_NOTES,MUSICA_BARS,BAR,MOVEMENTS,musicPosition,musicMovement} from './musicaScore';
import {scoreSnapshot} from './musicaSynth';
test('Musica: suite has 192 complete authored bars, >=10 minutes, 6 distinct movements',()=>{
 assert.equal(MUSICA_BARS,192);assert.equal(MUSICA_DURATION,640);assert.equal(MOVEMENTS.length,6);
 assert.ok(MUSICA_NOTES.length>2000);assert.ok(MUSICA_NOTES.every((n,i)=>n.time>=0&&n.time<MUSICA_DURATION&&n.duration>0&&n.time+n.duration<=MUSICA_DURATION+.00001&&n.velocity>0&&n.velocity<.2&&n.pitch>=30&&n.pitch<=95&&(i===0||n.time>=MUSICA_NOTES[i-1].time)));
 const bars=new Set(MUSICA_NOTES.map(n=>Math.floor((n.time+.035)/BAR)));
 assert.equal(bars.size,192);
});
test('Musica: orchestration changes in every movement, not a short repeated loop',()=>{
 const groups=MOVEMENTS.map((_,i)=>MUSICA_NOTES.filter(n=>n.time>=i*MUSICA_DURATION/6&&n.time<(i+1)*MUSICA_DURATION/6));
 const signatures=groups.map(ns=>ns.filter(n=>n.instrument==='flute'||n.instrument==='viol'||n.instrument==='cello').map(n=>n.pitch).join(','));
 assert.equal(new Set(signatures).size,6);
 const inst=new Set(MUSICA_NOTES.map(n=>n.instrument));assert.equal(inst.size,8);
});
test('Musica: player reports exact wrap, boundary chapters, pause and seek state',()=>{
 assert.equal(musicPosition(MUSICA_DURATION),0);assert.equal(musicPosition(MUSICA_DURATION+2),2);
 assert.equal(musicPosition(-1),639);assert.equal(musicPosition(NaN),0);
 assert.equal(musicMovement(107),MOVEMENTS[1]);assert.equal(musicMovement(639),MOVEMENTS[5]);
 assert.deepEqual(scoreSnapshot(false,false,320,false),{enabled:false,playing:false,position:320,duration:640,movement:MOVEMENTS[3],unlocked:false});
});
