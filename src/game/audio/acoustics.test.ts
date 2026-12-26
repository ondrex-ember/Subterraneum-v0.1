import test from 'node:test';
import assert from 'node:assert/strict';
import {acousticObstruction,occlusionProfile,estimateRoomAcoustics,roomFromSpace,somaticStress,audioVariation} from './acoustics';
import {deriveAudioCues} from './events';
import {cueVoiceOptions} from './renderCue';
import {createInitialGameState} from '../engine';
const fresh=()=>createInitialGameState(1465,true);
function corridor(){
  const s=fresh();s.floor=1;s.x=3;s.y=4;
  for(const row of s.floors[1].tiles)for(const t of row)t.kind='wall';
  for(let x=1;x<8;x++)s.floors[1].tiles[4][x].kind='floor';
  return s;
}
test('real walls and closed doors attenuate spatial steps without blocking direct strikes',()=>{
  const s=corridor(),target={x:6,y:4};
  assert.equal(acousticObstruction(s,target),0);
  s.floors[1].tiles[4][4].kind='door_locked';
  assert.equal(acousticObstruction(s,target),1);
  s.floors[1].tiles[4][5].kind='wall';
  assert.equal(acousticObstruction(s,target),2);
  assert.ok(occlusionProfile(2).gain<occlusionProfile(1).gain);
  assert.ok(occlusionProfile(2).lowpass!<occlusionProfile(1).lowpass!);
  assert.equal(cueVoiceOptions({id:'stepStone',position:target,lowpass:750},.5).lowpass,750);
  assert.equal(cueVoiceOptions({id:'bodyBluntClose',near:true,lowpass:750},.5).lowpass,undefined);
});
test('actual enemy movement behind a wall carries location, gain and lowpass; no fake steps',()=>{
  const before=corridor(),e=before.enemies[0];
  Object.assign(e,{floor:1,x:6,y:3});before.enemies=[e];
  const after=structuredClone(before);after.enemies[0].y=4;after.steps++;
  after.floors[1].tiles[4][4].kind='wall';
  const cues=deriveAudioCues(before,after,{kind:'move',moved:true});
  const step=cues.find(c=>c.id==='enemyBootStep')!;
  assert.ok(step);
  assert.deepEqual(step.position,{x:6,y:4,z:.20});
  assert.equal(step.lowpass,2200);assert.ok(step.gain!<.96);
  const quiet=structuredClone(before);quiet.steps++;
  assert.equal(deriveAudioCues(before,quiet,{kind:'move',moved:true}).some(c=>c.id==='enemyBootStep'),false);
});
test('reachable area and actual ceiling height give longer reverb in open spaces',()=>{
  const s=corridor(),tight=estimateRoomAcoustics(s);
  for(const row of s.floors[1].tiles)for(const t of row)t.kind='floor';
  const wide=estimateRoomAcoustics(s);
  assert.ok(wide.openness>tight.openness&&wide.crypt>tight.crypt);
  assert.ok(roomFromSpace(1,6.6).crypt>roomFromSpace(.28,1.75).crypt*4);
  s.floor=0;assert.equal(estimateRoomAcoustics(s).crypt,0);
});
test('somatic layer is sparse, soft and tied to genuine stress; variation does not mutate game RNG',()=>{
  const s=corridor(),a=structuredClone(s);a.calm=15;a.steps++;
  assert.ok(somaticStress(a)>0);assert.equal(somaticStress(s),0);
  const cue=deriveAudioCues(s,a,{kind:'move',moved:true}).find(c=>c.id==='breath');
  assert.ok(cue?.near&&cue.gain!<.5);
  assert.equal(deriveAudioCues(a,a,{kind:'move',moved:true}).length,0);
  const rng=a.rngState;assert.equal(audioVariation(a.seed,3,2,'flailBodyHit'),audioVariation(a.seed,3,2,'flailBodyHit'));
  assert.notEqual(audioVariation(a.seed,3,2,'flailBodyHit'),audioVariation(a.seed,4,2,'flailBodyHit'));assert.equal(a.rngState,rng);
});
test('critical contact layers real samples within 40ms, only on a confirmed physical hit',async()=>{
  const {moveParty,performCombatAction}=await import('../engine');
  const s=fresh();s.x=3;s.y=4;s.dir=0;
  const before=moveParty(s,'forward',()=>10).state;
  const e=before.enemies.find(e=>e.id===before.activeEnemyId)!;e.hp=e.maxHp=100;
  const r=performCombatAction(before,'havel_strike',()=>20);
  assert.equal(r.sound,'crit');
  const cues=deriveAudioCues(before,r.state,{kind:'combat',action:'havel_strike',result:r.sound});
  assert.ok(cues.some(c=>c.id==='bodyBluntClose'&&c.delay===.22&&c.near));
  assert.ok(cues.some(c=>c.id==='flailBodyHit'&&c.delay===.18&&c.near));
});
