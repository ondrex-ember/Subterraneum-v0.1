import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { CLIP_NAMES, SOUND_CATALOG, DEFAULT_AUDIO_SETTINGS, normalizeSettings } from './audio/catalog';
import { deriveAudioCues, footstep } from './audio/events';
import { createInitialGameState, moveParty, turnParty, interactDungeon, performCombatAction, relightTorch, toggleChalkMark } from './engine';
const fresh=()=>createInitialGameState(1465,true);
const ids=(c:ReturnType<typeof deriveAudioCues>)=>c.map(x=>x.id);
test('sound bank contains 85 valid, nonempty wav assets and only physical sound names',()=>{
  const base=new URL('../assets/subterraneum/audio/',import.meta.url);
  assert.equal(CLIP_NAMES.length,85);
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
test('encounter on approach and bump both use the unique human alert cue',()=>{
  for(const y of [5,4]){
    const s=fresh();s.x=3;s.y=y;s.dir=0;
    const r=moveParty(s,'forward');
    assert.equal(r.state.activeEnemyId,'smuggler_vit');
    const cues=deriveAudioCues(s,r.state,{kind:'move',moved:r.moved,bumpReason:r.bumpReason});
    assert.ok(cues.some(x=>x.id==='vitAlert'&&x.position));
  }
});
function engage(){
  const s=fresh();s.x=3;s.y=4;s.dir=0;
  s.party.player.hp=20; // the bandage needs somebody wounded
  const r=moveParty(s,'forward',()=>10).state;
  assert.ok(r.activeEnemyId);
  return r;
}
test('strike, trip, duplicate action, combo and miss add vocal reactions only to actual injuries',()=>{
  let s=engage();
  const r=performCombatAction(s,'havel_strike',()=>15);
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'combat',action:'havel_strike',result:r.sound})),['flailSwing','flailImpact','vitPain']);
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
  assert.deepEqual(heard,['bandage','vitStrike','flailSwing','shieldImpact']);
});
test('extinguishing, ignition and chalk reflect actual state change',()=>{
  const s=fresh();s.torchFuel=2;const r=moveParty(s,'forward');
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'move',moved:r.moved})),['stepStone','extinguish']);
  const relit=relightTorch(r.state);assert.deepEqual(ids(deriveAudioCues(r.state,relit,{kind:'torch'})),['torchIgnition']);
  assert.deepEqual(ids(deriveAudioCues(s,toggleChalkMark(s),{kind:'chalk'})),['chalk']);
});

test('all nine visual families get distinct spotted, strike, pain and death samples',async()=>{
  const {enemySounds,enemySoundId,ENEMY_SOUNDS}=await import('./audio/enemySounds');
  const variants=[
    ['smuggler',1,'vit'],['smuggler',3,'miner'],['wolf',0,'wolf'],['wolf',3,'dog'],
    ['wraith',2,'wraith'],['wraith',3,'minerwraith'],['giant_rat',3,'rat'],
    ['giant_snake',3,'snake'],['giant_toad',3,'toad']
  ] as const;
  const vocalizations=new Set<string>();
  for(const [sprite,floor,id] of variants){
    const profile=enemySounds({sprite,floor});
    assert.equal(enemySoundId({sprite,floor}),id);
    assert.deepEqual(profile,ENEMY_SOUNDS[id]);
    for(const cue of ['alert','attack','pain','death'] as const){
      assert.equal(SOUND_CATALOG[profile[cue]].bus,'creatures');
      assert.ok(!vocalizations.has(profile[cue]));
      vocalizations.add(profile[cue]);
    }
    const before=fresh(),after=structuredClone(before);
    before.floor=after.floor=floor;
    after.activeEnemyId='test';
    after.enemies=[{...after.enemies[0],id:'test',sprite,floor}];
    assert.ok(deriveAudioCues(before,after,{kind:'move',moved:false}).some(c=>c.id===profile.alert&&c.position));
  }
  assert.equal(vocalizations.size,36);
  assert.notEqual(ENEMY_SOUNDS.rat.fall,ENEMY_SOUNDS.snake.fall);
  assert.notEqual(ENEMY_SOUNDS.toad.fall,ENEMY_SOUNDS.vit.fall);
});
test('attack misses produce a near-miss swish, only actual shield contact produces a block',async()=>{
  const {combatSoundTrace}=await import('./audio/combatTrace');
  const s=engage();
  const foe=s.enemies.find(e=>e.id===s.activeEnemyId)!;
  // No random special intent, no damage in the failed strike.
  s.actedThisRound.havel=true;s.party.havel.guarding=false;s.party.player.guarding=false;
  const miss=performCombatAction(s,'player_bandage',()=>1);
  const a=combatSoundTrace(miss.state).enemyAttack!;
  assert.ok(a);assert.equal(a.hit,false);assert.equal(a.guarded,false);
  const m=ids(deriveAudioCues(s,miss.state,{kind:'combat',action:'player_bandage',result:miss.sound}));
  assert.ok(m.includes('vitStrike'));assert.ok(m.includes('weaponMiss'));
  assert.ok(!m.includes('shieldImpact'));assert.ok(!m.includes('flailImpact'));
  const g=engage(),guard=performCombatAction(g,'havel_guard',()=>20).state;
  const blocked=performCombatAction(guard,'player_bandage',()=>1);
  const block=combatSoundTrace(blocked.state).enemyAttack!;
  assert.equal(block.guarded,true);assert.equal(block.hit,false);
  const b=ids(deriveAudioCues(guard,blocked.state,{kind:'combat',action:'player_bandage',result:blocked.sound}));
  assert.ok(b.includes('shieldImpact'));assert.ok(!b.includes('weaponMiss'));assert.ok(!b.includes('flailImpact'));
  assert.equal(foe.hp,s.enemies.find(e=>e.id===foe.id)!.hp);
});
test('first initiative and opportunity attacks are announced without requiring an intent-index advance',async()=>{
  const {combatSoundTrace}=await import('./audio/combatTrace');
  const s=fresh();s.x=3;s.y=4;s.dir=0;
  let i=0;
  const opening=moveParty(s,'forward',()=>++i===1?1:20);
  assert.ok(combatSoundTrace(opening.state).enemyAttack);
  const cues=deriveAudioCues(s,opening.state,{kind:'move',moved:opening.moved,bumpReason:opening.bumpReason});
  assert.ok(cues.find(c=>c.id==='vitAlert'));
  assert.ok(cues.find(c=>c.id==='vitStrike')!.delay!>cues.find(c=>c.id==='vitAlert')!.delay!);
  const g=engage(),retreat=performCombatAction(g,'retreat',()=>1);
  const strike=combatSoundTrace(retreat.state).enemyAttack!;
  assert.equal(strike.opportunity,true);assert.equal(strike.hit,false);
  const r=ids(deriveAudioCues(g,retreat.state,{kind:'combat',action:'retreat',result:retreat.sound}));
  assert.ok(r.includes('weaponMiss'));assert.ok(r.includes('vitStrike'));
  // An ordinary cloned/saved state never carries forward audio-only metadata.
  assert.deepEqual(combatSoundTrace(structuredClone(retreat.state)),{});
});
test('fumbled strike is only a swish; ordinary human defense has a parry',()=>{
  const s=engage();s.enemies.find(e=>e.id===s.activeEnemyId)!.ac=30;
  const fumble=performCombatAction(s,'havel_strike',()=>1);
  assert.deepEqual(ids(deriveAudioCues(s,fumble.state,{kind:'combat',action:'havel_strike',result:fumble.sound})),['flailSwing']);
  const defended=performCombatAction(s,'havel_strike',()=>3);
  assert.deepEqual(ids(deriveAudioCues(s,defended.state,{kind:'combat',action:'havel_strike',result:defended.sound})),['flailSwing','weaponParry']);
});
test('true death has vocalization and body fall, surrender does not',()=>{
  const s=engage(),e=s.enemies.find(e=>e.id===s.activeEnemyId)!;e.hp=1;
  const killed=performCombatAction(s,'havel_strike',()=>20);
  const cues=deriveAudioCues(s,killed.state,{kind:'combat',action:'havel_strike',result:killed.sound});
  assert.ok(killed.state.enemies.find(x=>x.id===e.id)?.defeated);
  assert.deepEqual(ids(cues),['flailSwing','flailImpact','vitDeath','humanFall']);
  assert.ok(cues[3].delay!>cues[2].delay!);
  const spared=engage(),hum=spared.enemies.find(x=>x.id===spared.activeEnemyId)!;hum.moraleState='surrendering';
  const parley=performCombatAction(spared,'player_tactic',()=>20);
  assert.ok(parley.state.enemies.find(x=>x.id===hum.id)?.spared);
  const p=ids(deriveAudioCues(spared,parley.state,{kind:'combat',action:'player_tactic',result:parley.sound}));
  assert.ok(!p.includes('vitDeath')&&!p.includes('humanFall'));
});
test('all enemy families use their own actual voice, hit material and defeat effect in a resolved fight',async()=>{
  const {enemySounds,enemyWeaponImpact}=await import('./audio/enemySounds');
  const {combatSoundTrace}=await import('./audio/combatTrace');
  const specs=[
    ['smuggler',1,'humanoid'],['smuggler',3,'humanoid'],['wolf',0,'beast'],['wolf',3,'beast'],
    ['wraith',2,'undead'],['wraith',3,'undead'],['giant_rat',3,'beast'],
    ['giant_snake',3,'beast'],['giant_toad',3,'beast']
  ] as const;
  for(const [sprite,floor,archetype] of specs){
    const s=engage(),e=s.enemies.find(x=>x.id===s.activeEnemyId)!;
    Object.assign(e,{sprite,floor});s.floor=floor;e.dnd.archetype=archetype;
    // Controlled setup: same real combat engine, no alterations to production spawn tables.
    const expected=enemySounds(e);e.hp=e.maxHp=100;e.atkBonus=12;
    s.actedThisRound.havel=true;
    const r=performCombatAction(s,'player_bandage',()=>20);
    const t=combatSoundTrace(r.state).enemyAttack!;assert.ok(t.hit);
    const hits=ids(deriveAudioCues(s,r.state,{kind:'combat',action:'player_bandage',result:r.sound}));
    assert.ok(hits.includes(expected.attack));assert.ok(hits.includes(enemyWeaponImpact(e,t.intent)));
    const doomed=engage(),d=doomed.enemies.find(x=>x.id===doomed.activeEnemyId)!;
    Object.assign(d,{sprite,floor});doomed.floor=floor;d.dnd.archetype=archetype;d.hp=1;
    const death=performCombatAction(doomed,'havel_strike',()=>20);
    const deathIds=ids(deriveAudioCues(doomed,death.state,{kind:'combat',action:'havel_strike',result:death.sound}));
    assert.ok(deathIds.includes(expected.death),sprite+' '+floor);
    assert.ok(deathIds.includes(expected.fall),sprite+' '+floor);
  }
});
test('lock noise can announce a humanoid who investigates and makes contact; no false call on idle',()=>{
  const s=fresh();s.x=3;s.y=5;s.dir=1;s.steps=1;s.enemies=s.enemies.filter(e=>e.id==='smuggler_vit');
  const e=s.enemies[0];e.x=3;e.y=3;
  s.floors[1].tiles[5][4]={kind:'door_locked',lockDc:30};
  s.floors[1].tiles[4][3]={kind:'floor'};
  const r=interactDungeon(s,'force',()=>1);
  assert.equal(r.sound,'fail');assert.equal(r.state.activeEnemyId,e.id);
  const heard=ids(deriveAudioCues(s,r.state,{kind:'interact',result:r.sound}));
  assert.ok(heard.includes('locked'));assert.ok(heard.includes('vitAlert'));
  assert.deepEqual(deriveAudioCues(r.state,r.state,{kind:'interact',result:'fail'}),[]);
});
