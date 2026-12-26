import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ABYSSI_NOTES,ABYSSI_DURATION,ABYSSI_BARS,ABYSSI_BAR,ABYSSI_MOVEMENTS} from './abyssiScore';
import {MUSICA_NOTES,MUSICA_DURATION} from './musicaScore';
import {TRACKS,makeQueue,locate,queueOffset,movementAt,trackById} from './musicaPlaylist';
import {playlistSnapshot} from './musicaSynth';

test('Opus II: 224 bars, seven authored chapters, 11:12, valid chronological notes',()=>{
 assert.equal(ABYSSI_DURATION,672);assert.equal(ABYSSI_BARS,224);
 assert.equal(ABYSSI_MOVEMENTS.length,7);assert.ok(ABYSSI_NOTES.length>2800);
 assert.ok(ABYSSI_NOTES.every((n,i)=>n.time>=0&&n.time<ABYSSI_DURATION&&n.duration>0&&n.time+n.duration<=ABYSSI_DURATION+1e-8&&n.velocity>0&&n.velocity<.22&&n.pitch>=30&&n.pitch<=95&&(i===0||n.time>=ABYSSI_NOTES[i-1].time)));
 const bars=new Set(ABYSSI_NOTES.map(n=>Math.floor((n.time+.023)/ABYSSI_BAR)));
 assert.equal(bars.size,224);
 for(const inst of ['fmKeys','glass','reed','horn','pulseBass','mist','pizz','shaker'])assert.ok(ABYSSI_NOTES.some(n=>n.instrument===inst),inst);
});
test('Opus II: all seven chapters have distinct orchestration and melody material',()=>{
 const chapter=ABYSSI_DURATION/7;
 const signatures=ABYSSI_MOVEMENTS.map((_,i)=>ABYSSI_NOTES.filter(n=>n.time>=i*chapter&&n.time<(i+1)*chapter&&['reed','horn','fmKeys','glass','viol','flute'].includes(n.instrument)&&n.velocity>.09).map(n=>n.pitch).join(','));
 assert.equal(new Set(signatures).size,7);
 assert.ok(signatures.every(s=>s.length>100));
});
test('Album: correct durations and gapless boundary mapping, original score preserved',()=>{
 const q=makeQueue('all','lumen');
 assert.equal(q.duration,1312);assert.equal(q.notes.length,MUSICA_NOTES.length+ABYSSI_NOTES.length);
 assert.equal(q.notes[0],MUSICA_NOTES[0]);
 assert.equal(q.notes[MUSICA_NOTES.length].time,MUSICA_DURATION+ABYSSI_NOTES[0].time);
 assert.equal(locate(q,639.99).track.id,'lumen');
 assert.deepEqual(locate(q,640),{track:TRACKS[1],position:0});
 assert.deepEqual(locate(q,1312),{track:TRACKS[0],position:0});
 assert.equal(queueOffset(q,'abyssi',100),740);
});
test('Album: repeat-one and repeat-all maintain the requested track and playhead',()=>{
 const q=makeQueue('one','abyssi');
 assert.equal(q.duration,672);assert.equal(locate(q,672).track.id,'abyssi');assert.equal(locate(q,672).position,0);
 assert.equal(locate(q,673).position,1);
 const current=locate(makeQueue('all','abyssi'),640+321);
 assert.equal(queueOffset(q,current.track.id,current.position),321);
 assert.equal(movementAt(trackById('abyssi'),96),ABYSSI_MOVEMENTS[1]);
 assert.deepEqual(playlistSnapshot(true,true,'abyssi',672+97,'one',true),{id:'abyssi',title:'Vox abyssi',enabled:true,playing:true,position:97,duration:672,movement:ABYSSI_MOVEMENTS[1],repeat:'one',unlocked:true});
});
