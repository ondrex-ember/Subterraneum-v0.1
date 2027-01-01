import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createInitialGameState, resolveRealtimeMeleeStrike, resolveRealtimeEnemyStrike} from './engine';
import {MELEE_MODES, MELEE_MODE_SPECS, GUARD_POSES, cycleMeleeMode, evaluateMeleePose, getMeleeTimings, isFlowCombo, resolveModeFromMouseDelta} from './meleeCombat';
import {meleeWeapon, meleeReachTiles} from './meleeAdapter';
import {createRealtimeCombatRuntime, findMeleeTargets, startChargeAttack, releaseChargeAttack, stepRealtimeCombat, setShieldBlock, cancelMelee, pushMeleeImpact, syncEnemiesToRuntime} from './realtimeCombat';
import {MeleeSlashVisuals} from './melee/MeleeSlashVisuals';
import type {MeleeAttackMode} from './types';

const open = () => true;
const ready = () => {
  const s=createInitialGameState(1465,true);
  s.party.havel.gear.weapon='silvered_sword';
  const base=s.enemies.find(e=>e.floor===1&&!e.defeated)!;
  // Three deterministic actors in an open room; the original enemy data remains intact.
  s.enemies=[{...structuredClone(base),id:'center',x:5,y:4,ac:1,hp:500,maxHp:500},
    {...structuredClone(base),id:'right',x:6,y:4,ac:1,hp:500,maxHp:500},
    {...structuredClone(base),id:'left',x:4,y:4,ac:1,hp:500,maxHp:500}];
  return s;
};

test('The five donor poses, flick resolver, cycle, timings and flow combos remain deterministic',()=>{
  const s=ready(), weapon=meleeWeapon(s);
  assert.equal(MELEE_MODES.length,5);
  assert.equal(resolveModeFromMouseDelta(5,4,14),null);
  assert.equal(resolveModeFromMouseDelta(28,4,14),'slash_right');
  assert.equal(resolveModeFromMouseDelta(-30,5,14),'slash_left');
  assert.equal(resolveModeFromMouseDelta(3,-24,14),'overhead');
  assert.equal(resolveModeFromMouseDelta(-2,26,14),'underhand');
  let mode:MeleeAttackMode='thrust';const visited=new Set<string>();
  for(let i=0;i<5;i++){visited.add(mode);mode=cycleMeleeMode(mode,1);}
  assert.equal(visited.size,5);assert.equal(mode,'thrust');
  assert.equal(isFlowCombo('slash_right','slash_left'),true);
  assert.equal(isFlowCombo('overhead','underhand'),true);
  assert.equal(isFlowCombo('slash_right','slash_right'),false);
  for(const mode of MELEE_MODES){
    const timings=getMeleeTimings(weapon,mode);
    const input={weaponId:weapon.id, mode, timings, charge:0, recoil:0, weaponParrying:false, time:0};
    assert.deepEqual(evaluateMeleePose({...input,active:false,elapsed:0}),GUARD_POSES[mode]);
    const apex=evaluateMeleePose({...input,active:true,elapsed:timings.windupSec+timings.activeSec*.5});
    assert.ok(Math.abs(apex.x)<.14);assert.ok(apex.trailIntensity>.65);
  }
  assert.ok(meleeReachTiles(s,'thrust')>meleeReachTiles(s,'underhand'));
});
test('Both quick side slashes cleave three foes; thrust and overhead cannot cleave, walls stop all five',()=>{
  const s=ready(),rt=createRealtimeCombatRuntime(s),x=5.5,y=5.6,yaw=-Math.PI/2;
  for(const m of MELEE_MODES){
    const targets=findMeleeTargets(s,rt,x,y,yaw,m,0,open);
    assert.ok(targets.length>0);
    assert.ok(targets.length<=MELEE_MODE_SPECS[m].maxTargets);
    if(m==='slash_left'||m==='slash_right')assert.equal(targets.length,3);
    assert.equal(findMeleeTargets(s,rt,x,6.2,yaw,m,1,(_x,y)=>y!==5).length,0);
  }
});
test('Charged strike has donor timings, exactly one hit event, frozen mode, combo and reset',()=>{
  const s=ready(),rt=createRealtimeCombatRuntime(s);
  let impact=0,last:unknown;
  const cb={onPlayerSwingImpact:(mode:unknown)=>{impact++;last=mode;},onEnemyStrikeImpact:()=>{},onEnemyBleed:()=>{},onConditionExpire:()=>{},onEnemyFled:()=>{},onEnemyTileMoved:()=>{},onDeathSaveTick:()=>{}};
  const frame=(dt=.05)=>stepRealtimeCombat(rt,s,5.5,5.6,-Math.PI/2,dt,open,cb);
  assert.ok(startChargeAttack(rt,s));
  for(let i=0;i<10;i++)frame();
  assert.ok(Math.abs(rt.player.chargeRatio-.725)<1e-8);
  assert.ok(releaseChargeAttack(rt,s));
  assert.equal(rt.player.swingPhase,'windup');
  const expected=getMeleeTimings(meleeWeapon(s),'slash_right',.725);
  assert.ok(Math.abs(rt.player.swingTimings.totalSec-expected.totalSec)<1e-8);
  rt.player.style='slash_left';
  for(let i=0;i<Math.ceil(expected.totalSec/.05);i++) frame();
  assert.equal(rt.player.swingPhase,'idle');
  assert.equal(impact,1);assert.equal(last,'slash_right');
  assert.ok(startChargeAttack(rt,s));assert.ok(releaseChargeAttack(rt,s));
  assert.equal(rt.player.comboCount,2);
  assert.equal(rt.player.swingStyle,'slash_left');
  cancelMelee(rt);assert.equal(rt.player.swingPhase,'idle');
  assert.ok(startChargeAttack(rt,s));s.party.havel.gear.weapon='dagger';
  assert.equal(releaseChargeAttack(rt,s),false);
  pushMeleeImpact(rt,'wall',1,1,1);
  s.floor=2;syncEnemiesToRuntime(rt,s);
  assert.equal(rt.meleeImpacts.length,0);assert.equal(rt.player.comboCount,0);
});
test('Overhead breaks windup, underhand trips, combo boosts damage, weapon-only timed guard works',()=>{
  const s=ready();const target={enemyId:'center',distance:1,enemyWindingUp:true};
  const dice=(n:number)=>n===20?15:Math.min(4,n);
  const overhead=resolveRealtimeMeleeStrike(s,'overhead',0,[target],dice);
  assert.ok(overhead.hits[0].interrupted);assert.ok(overhead.hits[0].staggered);
  const under=resolveRealtimeMeleeStrike(s,'underhand',0,[{...target,enemyWindingUp:false}],dice);
  assert.ok(under.hits[0].staggered);assert.ok(under.state.enemies[0].conditions.includes('unbalanced'));
  const a=resolveRealtimeMeleeStrike(s,'slash_right',1,[target],dice,1).hits[0].damage;
  const b=resolveRealtimeMeleeStrike(s,'slash_right',1,[target],dice,4).hits[0].damage;
  assert.ok(b>a);
  s.party.havel.gear.offhand=null;
  const rt=createRealtimeCombatRuntime(s);setShieldBlock(rt,s,true);assert.ok(rt.player.blocking);
  const parry=resolveRealtimeEnemyStrike(s,'center',{blocking:true,perfectParry:true,dodged:false},dice);
  assert.equal(parry.outcome,'parried');assert.equal(parry.damage,0);
  s.party.havel.gear.weapon=null;setShieldBlock(rt,s,true);assert.equal(rt.player.blocking,false);
});
test('Imported Three.js trail and impact pool attach, show and dispose without WebGL',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();scene.add(camera);
  const fx=new MeleeSlashVisuals(scene,camera), weapon=new THREE.Object3D();weapon.position.set(.4,-.2,-.6);
  fx.update(.016,weapon,'silvered_sword','slash_right',1,[],camera);
  weapon.position.x=-.3;
  fx.update(.016,weapon,'silvered_sword','slash_right',1,[{id:1,kind:'parry',x:0,y:1,z:-2,age:.05,duration:.45}],camera);
  const trail=camera.getObjectByName('melee-blade-trail');
  assert.ok(trail?.visible);
  assert.ok(scene.getObjectByName('melee-impact-sparks')?.children.some(o=>o.visible));
  fx.clearTrail();assert.equal(trail?.visible,false);fx.dispose();
  assert.equal(camera.getObjectByName('melee-blade-trail'),undefined);
  assert.equal(scene.getObjectByName('melee-impact-sparks'),undefined);
});
