import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { CLIP_NAMES, SOUND_CATALOG, DEFAULT_AUDIO_SETTINGS, normalizeSettings } from './audio/catalog';
import { deriveAudioCues, dripCues, footstep } from './audio/events';
import { SYNTH_CLIPS } from './audio/synth';
import { BASINS } from './water';
import { createInitialGameState, moveParty, turnParty, interactDungeon, performCombatAction, relightTorch, toggleChalkMark } from './engine';
const fresh=()=>createInitialGameState(1465,true);
const ids=(c:ReturnType<typeof deriveAudioCues>)=>c.map(x=>x.id);
test('sound bank contains 172 valid, nonempty wav assets and 5 sounds written in code, only physical sound names',()=>{
  const base=new URL('../assets/subterraneum/audio/',import.meta.url);
  const recorded=CLIP_NAMES.filter(name=>!SYNTH_CLIPS[name]);
  assert.equal(recorded.length,172);
  assert.deepEqual(CLIP_NAMES.filter(name=>SYNTH_CLIPS[name]),Object.keys(SYNTH_CLIPS));
  assert.deepEqual(SOUND_CATALOG.muscaSense.files,['musca-sense-loop']);
  assert.deepEqual(SOUND_CATALOG.flyBuzz.files,['fly-buzz-a','fly-buzz-b']);
  assert.deepEqual(SOUND_CATALOG.flyWingLoop.files,['fly-wing-loop']);
  assert.deepEqual(SOUND_CATALOG.flyDive.files,['fly-dive']);
  assert.deepEqual(SOUND_CATALOG.flyStop.files,['fly-stop']);
  assert.deepEqual(readdirSync(base).filter(x=>x.endsWith('.wav')).sort(),recorded.map(x=>x+'.wav').sort());
  for(const name of recorded){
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
  const cues=deriveAudioCues(s,r.state,{kind:'move',moved:r.moved});
  assert.deepEqual(ids(cues),['stepStone','vitAlert']);
  assert.ok(cues[1].position);assert.equal(r.state.enemies.find(e=>e.id==='smuggler_vit')?.roam?.awareness?.level,'suspicious');
  assert.equal(r.state.activeEnemyId,null);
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
  assert.equal(r.state.floor,-2);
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
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'combat',action:'havel_strike',result:r.sound})),['flailHeavySwing','flailBodyHit','vitPain']);
  s=r.state;
  const duplicate=performCombatAction(s,'havel_strike',()=>20);
  assert.deepEqual(deriveAudioCues(s,duplicate.state,{kind:'combat',action:'havel_strike',result:duplicate.sound}),[]);
  const tripFrom=engage(),trip=performCombatAction(tripFrom,'scribe_trip',()=>12);
  assert.equal(trip.sound,'hit');
  assert.deepEqual(ids(deriveAudioCues(tripFrom,trip.state,{kind:'combat',action:'scribe_trip',result:trip.sound})),['staffSweep','staffTripHit']);
  const combo=performCombatAction(trip.state,'havel_strike',()=>12);
  assert.equal(combo.sound,'combo');
  const heard=ids(deriveAudioCues(trip.state,combo.state,{kind:'combat',action:'havel_strike',result:combo.sound}));
  assert.deepEqual(heard.slice(0,2),['flailHeavySwing','flailBodyHit']);
  s=engage();const miss=performCombatAction(s,'havel_strike',()=>1);
  assert.equal(miss.sound,'miss');
  assert.deepEqual(ids(deriveAudioCues(s,miss.state,{kind:'combat',action:'havel_strike',result:miss.sound})),['flailHeavySwing','nearMissClose']);
});
test('bandage, smoke and guard do not trigger reward or magic tones',()=>{
  const s=engage();
  for(const [action,expected] of [['player_bandage','bandageWrap'],['player_smoke','smokeThrow'],['havel_guard','shieldSet']] as const){
    const r=performCombatAction(s,action,()=>15);
    assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'combat',action,result:r.sound})),[expected]);
  }
});
test('enemy response independently adds swing and material impact',()=>{
  const s=engage(),guard=performCombatAction(s,'havel_guard',()=>20).state;
  const r=performCombatAction(guard,'player_bandage',()=>20);
  const heard=ids(deriveAudioCues(guard,r.state,{kind:'combat',action:'player_bandage',result:r.sound}));
  assert.deepEqual(heard,['bandageWrap','vitStrike','enemyBootLunge','flailHeavySwing','shieldBlock','bodyBluntClose']);
});
test('extinguishing, ignition and chalk reflect actual state change',()=>{
  const s=fresh();s.torchFuel=.5;const r=moveParty(s,'forward');
  assert.deepEqual(ids(deriveAudioCues(s,r.state,{kind:'move',moved:r.moved})),['stepStone','extinguish']);
  const relit=relightTorch(r.state);assert.deepEqual(ids(deriveAudioCues(r.state,relit,{kind:'torch'})),['torchIgniteClose']);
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
  assert.ok(m.includes('vitStrike'));assert.ok(m.includes('nearMissClose'));
  assert.ok(!m.includes('shieldBlock'));assert.ok(!m.includes('bodyBluntClose'));
  const g=engage(),guard=performCombatAction(g,'havel_guard',()=>20).state;
  const blocked=performCombatAction(guard,'player_bandage',()=>1);
  const block=combatSoundTrace(blocked.state).enemyAttack!;
  assert.equal(block.guarded,true);assert.equal(block.hit,false);
  const b=ids(deriveAudioCues(guard,blocked.state,{kind:'combat',action:'player_bandage',result:blocked.sound}));
  assert.ok(b.includes('shieldBlock'));assert.ok(!b.includes('nearMissClose'));assert.ok(!b.includes('bodyBluntClose'));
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
  assert.ok(r.includes('nearMissClose'));assert.ok(r.includes('vitStrike'));
  // An ordinary cloned/saved state never carries forward audio-only metadata.
  assert.deepEqual(combatSoundTrace(structuredClone(retreat.state)),{});
});
test('fumbled strike is only a swish; ordinary human defense has a parry',()=>{
  const s=engage();s.enemies.find(e=>e.id===s.activeEnemyId)!.ac=30;
  const fumble=performCombatAction(s,'havel_strike',()=>1);
  assert.deepEqual(ids(deriveAudioCues(s,fumble.state,{kind:'combat',action:'havel_strike',result:fumble.sound})),['flailHeavySwing','nearMissClose']);
  const defended=performCombatAction(s,'havel_strike',()=>3);
  assert.deepEqual(ids(deriveAudioCues(s,defended.state,{kind:'combat',action:'havel_strike',result:defended.sound})),['flailHeavySwing','metalParryClose']);
});
test('true death has vocalization and body fall, surrender does not',()=>{
  const s=engage(),e=s.enemies.find(e=>e.id===s.activeEnemyId)!;e.hp=1;
  const killed=performCombatAction(s,'havel_strike',()=>20);
  const cues=deriveAudioCues(s,killed.state,{kind:'combat',action:'havel_strike',result:killed.sound});
  assert.ok(killed.state.enemies.find(x=>x.id===e.id)?.defeated);
  assert.deepEqual(ids(cues),['flailHeavySwing','flailBodyHit','vitDeath','humanFall']);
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

test('player and enemy contacts are ear-level, while growls and lunges remain at the enemy',async()=>{
  const {cueVoiceOptions}=await import('./audio/renderCue');
  const s=engage();const hit=performCombatAction(s,'havel_strike',()=>15);
  const own=deriveAudioCues(s,hit.state,{kind:'combat',action:'havel_strike',result:hit.sound});
  const impact=own.find(c=>c.id==='flailBodyHit')!,pain=own.find(c=>c.id==='vitPain')!;
  assert.ok(impact.near&&!impact.position&&impact.priority===3);
  assert.ok(pain.position&&!pain.near);
  assert.equal(cueVoiceOptions(impact,.5).position,undefined);
  assert.equal(cueVoiceOptions(impact,.5).near,true);
  const g=engage();g.actedThisRound.havel=true;
  const r=performCombatAction(g,'player_bandage',()=>20);
  const cues=deriveAudioCues(g,r.state,{kind:'combat',action:'player_bandage',result:r.sound});
  assert.ok(cues.find(c=>c.id==='bodyBluntClose')?.near);
  assert.ok(cues.find(c=>c.id==='enemyBootLunge')?.position);
  assert.ok(cues.find(c=>c.id==='vitStrike')?.position);
});
test('successful staff trip, failed wooden sweep, and all other player commands are distinct and near',()=>{
  const s=engage(),trip=performCombatAction(s,'scribe_trip',()=>20);
  assert.ok(deriveAudioCues(s,trip.state,{kind:'combat',action:'scribe_trip',result:trip.sound}).some(c=>c.id==='staffTripHit'&&c.near));
  const failed=performCombatAction(s,'scribe_trip',()=>1);
  const cues=deriveAudioCues(s,failed.state,{kind:'combat',action:'scribe_trip',result:failed.sound});
  assert.ok(cues.some(c=>c.id==='staffTripMiss'&&c.near));assert.ok(!cues.some(c=>c.id==='staffTripHit'));
  for(const [action,id] of [['havel_guard','shieldSet'],['player_bandage','bandageWrap'],['player_smoke','smokeThrow'],['player_tactic','parleyAppeal']] as const){
    const r=performCombatAction(s,action,()=>20);
    assert.ok(deriveAudioCues(s,r.state,{kind:'combat',action,result:r.sound}).some(c=>c.id===id&&c.near),action);
  }
  const dark=engage();dark.torchFuel=0;dark.quick=['torch_resin','bandage'];const relit=performCombatAction(dark,'player_torch',()=>20);
  assert.ok(deriveAudioCues(dark,relit.state,{kind:'combat',action:'player_torch',result:relit.sound}).some(c=>c.id==='torchIgniteClose'&&c.near));
});
test('negotiation gets distinct outcomes and no fictitious impact',()=>{
  for(const [roll,hp,expected] of [[1,52,'parleyReject'],[20,52,'parleyHesitate'],[20,10,'parleyYield']] as const){
    const s=engage();s.enemies.find(e=>e.id===s.activeEnemyId)!.hp=hp;
    const r=performCombatAction(s,'player_tactic',()=>roll);
    const c=deriveAudioCues(s,r.state,{kind:'combat',action:'player_tactic',result:r.sound});
    assert.ok(c.some(x=>x.id==='parleyAppeal'&&x.near));
    assert.ok(c.some(x=>x.id===expected&&x.position&&!x.near),JSON.stringify(c));
    assert.ok(!c.some(x=>x.id==='flailBodyHit'||x.id==='humanFall'));
  }
});
test('every real moving enemy, even a wraith or newly contacting foe, has its own spatial step',async()=>{
  const {enemySounds}=await import('./audio/enemySounds');
  const a=fresh();a.x=5;a.y=5;a.floor=1;a.enemies=[];
  const template=fresh().enemies[0];
  const specs=[['smuggler','humanoid'],['wolf','beast'],['giant_rat','beast'],['giant_snake','beast'],['giant_toad','beast'],['wraith','undead']] as const;
  a.enemies=specs.map(([sprite,archetype],i)=>({...structuredClone(template),id:'movement-'+i,sprite,dnd:{...template.dnd,archetype},floor:1,x:4+i,y:3}));
  const b=structuredClone(a);b.x=5;b.y=4;b.enemies.forEach(e=>e.y++);
  b.enemies.push({...b.enemies[0],id:'streamed'});b.activeEnemyId=b.enemies[0].id;
  const cues=deriveAudioCues(a,b,{kind:'move',moved:true});
  for(const e of a.enemies){
    assert.ok(cues.some(c=>c.id===enemySounds(e).step&&c.position?.x===e.x&&c.position.y===e.y+1&&c.priority===0),e.id);
  }
  assert.equal(cues.filter(c=>c.priority===0).length,a.enemies.length);
  assert.ok(cues.some(c=>c.id==='vitAlert'));
  assert.ok(!deriveAudioCues(a,structuredClone(a),{kind:'move',moved:true}).some(c=>c.priority===0));
  assert.ok(!deriveAudioCues(a,b,{kind:'turn'}).some(c=>c.priority===0));
});
test('new wolf growls and bandage are substantially longer than the previous samples',()=>{
  const base=new URL('../assets/subterraneum/audio/',import.meta.url);
  const duration=(name:string)=>{const wav=readFileSync(new URL(name+'.wav',base));return (wav.length-44)/wav.readUInt32LE(28);};
  assert.ok(duration('wolf-growl-deep-a')>2.3);assert.ok(duration('wolf-growl-deep-b')>2.3);
  assert.ok(duration('bandage-wrap-long-a')>1.8);
  assert.ok(SOUND_CATALOG.wolfThreat.rate[1]<.94);
  assert.ok(SOUND_CATALOG.flailBodyHit.gain>SOUND_CATALOG.flailImpact.gain);
});
test('a drop is heard at every tap of the built floors, close by only',()=>{
  for(const b of BASINS){
    const s=fresh();s.floor=b.floor;s.x=b.x;s.y=b.y;
    const splash={tile:{x:b.x,y:b.y},at:{x:b.x,y:b.y}};
    const near=dripCues(s,[splash]);
    assert.deepEqual(ids(near),['dripBasin'],'floor '+b.floor);assert.ok(near[0].gain!>.9);
    assert.deepEqual(dripCues(s,[{tile:splash.tile,at:{x:b.x+5,y:b.y}}]),[]);
    s.mode='paused';assert.deepEqual(dripCues(s,[splash]),[]);
  }
});
test('sounds written in code (a step on oak, the cover of the model): short, audible, clean at both ends and the same every time',()=>{
  const clips=Object.entries(SYNTH_CLIPS);
  for(const rate of [44100,48000])for(const [name,make] of clips){
    const a=make(rate),peak=a.reduce((most,v)=>Math.max(most,Math.abs(v)),0);
    assert.ok(a.length>rate*.25&&a.length<rate*.6,name);
    assert.ok(a.every(Number.isFinite),name);
    assert.ok(peak>.6&&peak<.8,`${name} peaks at ${peak}`);
    assert.ok(Math.abs(a[0])<.02&&Math.abs(a[a.length-1])<.02,name);
    assert.deepEqual(make(rate),a,name);
  }
  assert.equal(new Set(clips.map(([,make])=>make(8000).join())).size,clips.length,'no two alike');
});
