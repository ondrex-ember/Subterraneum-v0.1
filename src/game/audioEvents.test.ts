import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { CLIP_NAMES, SOUND_CATALOG, DEFAULT_AUDIO_SETTINGS, normalizeSettings } from './audio/catalog';
import { deriveAudioCues, footstep } from './audio/events';
import { createInitialGameState, moveParty, turnParty, interactDungeon, performCombatAction, relightTorch, toggleChalkMark } from './engine';
const fresh=()=>createInitialGameState(1465,true);
const ids=(c:ReturnType<typeof deriveAudioCues>)=>c.map(x=>x.id);
test('sound bank contains 36 valid, nonempty wav assets and only physical sound names',()=>{
  const base=new URL('../assets/subterraneum/audio/',import.meta.url);
  assert.equal(CLIP_NAMES.length,36);
  assert.deepEqual(readdirSync(base).filter(x=>x.endsWith('.wav')).sort(),CLIP_NAMES.map(x=>x+'.wav').sort());
  for(const name of CLIP_NAMES){
    const wav=readFileSync(new URL(name+'.wav',base));
    assert.equal(wav.toString('ascii',0,4),'RIFF',name);
    assert.equal(wav.toString('ascii',8,12),'WAVE',name);
    assert.ok(wav.length>2000,name);
  }
  assert.ok(!Object.keys(SOUND_CATALOG).some(k=>/reward|bonus|jingle|level.?up|combo|fanfare|heartbeat|drone/i.test(k)));
});
test('settings safely default and clamp invalid values',()=>{
  assert.deepEqual(normalizeSettings(null),DEFAULT_AUDIO_SETTINGS);
  const x=normalizeSettings({muted:true, master:100, foley:-5, music:NaN, ambience:.5});
  assert.equal(x.master,1);assert.equal(x.foley,0);assert.equal(x.music,DEFAULT_AUDIO_SETTINGS.music);
  assert.equal(x.muted,true);assert.equal(x.ambience,.5);
});
test('real steps, pivot and no-op movements',()=>{
  const s=fresh(),r=moveParty(s,'forward');
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'move',moved:r.moved})),['stepStone']);
  const turned=turnParty(s,1);
  assert.deepEqual(ids(deriveAudioCues(s,turned,{kind:'turn'})),['pivot']);
  assert.deepEqual(deriveAudioCues(s,s,{kind:'turn'}),[]);
  assert.deepEqual(deriveAudioCues({...s,mode:'paused'},r.state,{kind:'move',moved:true}),[]);
  const water=fresh();water.floor=2;water.floors[2].tiles[water.y][water.x].kind='water';
  assert.equal(footstep(water),'stepWater');water.floor=0;assert.equal(footstep(water),'stepSoil');
});
test('secret opens with only stone slide, no XP or reward chime',()=>{
  let s=fresh();s=moveParty(s,'forward').state;s=turnParty(s,1);
  const r=interactDungeon(s,'default',()=>15);
  assert.equal(r.sound,'secret');assert.ok(r.state.party.player.xp>s.party.player.xp);
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'interact',result:r.sound})),['stoneSlide']);
});
test('loot plays physical rummage; reading inscription has no cue',()=>{
  const s=fresh(),next=structuredClone(s);next.grose+=5;
  assert.deepEqual(ids(deriveAudioCues(s,next,{kind:'interact',result:'loot'})),['rummage']);
  assert.deepEqual(ids(deriveAudioCues(s,next,{kind:'interact',result:'none'})),[]);
});
test('floor transitions footsteps plus physical hatch only on surface',()=>{
  let s=fresh();s.x=1;s.y=1;
  let r=interactDungeon(s);
  assert.equal(r.state.floor,0);
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'interact',result:r.sound})),['hatch','stepSoil','stepSoil']);
  s=fresh();s.x=7;s.y=1;r=interactDungeon(s);
  assert.equal(r.state.floor,2);
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'interact',result:r.sound})),['stepStone','stepStone']);
});
test('encounter on approach and bump both use an actual creature or clothing cue',()=>{
  for(const y of [5,4]){
    const s=fresh();s.x=3;s.y=y;s.dir=0;
    const r=moveParty(s,'forward');
    assert.equal(r.state.activeEnemyId,'smuggler_vit');
    const cues=deriveAudioCues(s,r.state,{kind:'move',moved:r.moved,bumpReason:r.bumpReason});
    assert.ok(cues.some(x=>x.id==='cloth'&&x.position));
  }
});
function engage(){
  const s=fresh();s.x=3;s.y=4;s.dir=0;
  s.party.player.hp=20; // the bandage needs somebody wounded
  const r=moveParty(s,'forward',()=>10).state;
  assert.ok(r.activeEnemyId);
  return r;
}
test('strike, trip, duplicate action, combo and miss have only material foley',()=>{
  let s=engage();
  const r=performCombatAction(s,'havel_strike',()=>15);
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'combat',action:'havel_strike',result:r.sound})),['flailSwing','flailImpact']);
  s=r.state;
  const duplicate=performCombatAction(s,'havel_strike',()=>20);
  assert.deepEqual(deriveAudioCues(s,duplicate.state,{kind:'combat',action:'havel_strike',result:duplicate.sound}),[]);
  const tripFrom=engage(),trip=performCombatAction(tripFrom,'scribe_trip',()=>12);
  assert.equal(trip.sound,'hit');
  assert.deepEqual(ids(deriveAudioCues(tripFrom,trip.state,{kind:'combat',action:'scribe_trip',result:trip.sound})),['daggerSwing','shieldImpact']);
  const combo=performCombatAction(trip.state,'havel_strike',()=>12);
  assert.equal(combo.sound,'combo');
  const heard=ids(deriveAudioCues(trip.state,combo.state,{kind:'combat',action:'havel_strike',result:combo.sound}));
  assert.deepEqual(heard.slice(0,2),['flailSwing','flailImpact']);
  s=engage();const miss=performCombatAction(s,'havel_strike',()=>1);
  assert.equal(miss.sound,'miss');
  assert.deepEqual(ids(deriveAudioCues(s,miss.state,{kind:'combat',action:'havel_strike',result:miss.sound})),['flailSwing']);
});
test('bandage, smoke and guard do not trigger reward or magic tones',()=>{
  const s=engage();
  for(const [action,expected] of [['player_bandage','bandage'],['player_smoke','smoke'],['havel_guard','shieldRaise']] as const){
    const r=performCombatAction(s,action,()=>15);
    assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'combat',action,result:r.sound})),[expected]);
  }
});
test('enemy response independently adds swing and material impact',()=>{
  const s=engage(),guard=performCombatAction(s,'havel_guard',()=>20).state;
  const r=performCombatAction(guard,'player_bandage',()=>20);
  const heard=ids(deriveAudioCues(guard,r.state,{kind:'combat',action:'player_bandage',result:r.sound}));
  assert.deepEqual(heard,['bandage','flailSwing','shieldImpact']);
});
test('extinguishing, ignition and chalk reflect actual state change',()=>{
  const s=fresh();s.torchFuel=2;const r=moveParty(s,'forward');
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'move',moved:r.moved})),['stepStone','extinguish']);
  const relit=relightTorch(r.state);assert.deepEqual(ids(deriveAudioCues(r.state,relit,{kind:'torch'})),['torchIgnition']);
  assert.deepEqual(ids(deriveAudioCues(s,toggleChalkMark(s),{kind:'chalk'})),['chalk']);
});
