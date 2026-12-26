import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {gothicFloorAO,gothicWallAO,gothicVaultAO} from './gothicPolish';
import {detailPixels,DETAIL_SPRITES} from './dungeonDetails';
import {DUNGEON_ATLAS_LAYOUT,dungeonSpritePixels} from './dungeonSprites';
import {enemyVisualState,fireMotion} from './atmosphereStyle';
import {combatVisualMoments,readRollBadge} from './combatPresentation';
import {createInitialGameState,moveParty,performCombatAction} from './engine';
const fresh=()=>createInitialGameState(1465,true);
test('AO dims contact edges but leaves the open interior neutral',()=>{
  const vals=(g:THREE.BufferGeometry)=>Array.from(g.getAttribute('color').array);
  const a=gothicFloorAO(0,3),b=gothicFloorAO(15,3),c=gothicWallAO(3,3);
  assert.ok(vals(a).every(x=>x===1));
  assert.ok(Math.min(...vals(b))>=.59&&Math.min(...vals(b))<=.61);
  assert.ok(Math.min(...vals(c))>=.59&&Math.min(...vals(c))<=.61);
  assert.equal(Math.max(...vals(c)),1);
  const vault=gothicVaultAO(new THREE.BoxGeometry(3,1,3,4,1,4),3,3);
  assert.ok(Math.min(...vals(vault))<.61);assert.equal(Math.max(...vals(vault)),1);
  [a,b,c,vault].forEach(g=>g.dispose());
});
test('native 64 pixel art atlas: individual original detail art and transparent borders',()=>{
  assert.equal(DUNGEON_ATLAS_LAYOUT.cell,64);
  for(const name of DETAIL_SPRITES){
    const rgba=detailPixels(name);
    assert.equal(rgba.length,64*64*4);
    assert.equal(rgba[3],0);
    assert.ok(rgba.some((x,i)=>i%4===3&&x===255),name);
    assert.deepEqual(rgba,detailPixels(name));
  }
  assert.ok(dungeonSpritePixels());
});
test('continuous fire motion is modest and deterministic',()=>{
  const a=fireMotion(1,2),b=fireMotion(1.02,2);
  assert.deepEqual(a,fireMotion(1,2));assert.notDeepEqual(a,b);
  for(let t=0;t<10;t+=.023){
    const o=fireMotion(t);assert.ok(Math.hypot(o.x,o.y,o.z)<.075);
    assert.ok(o.intensity>.85&&o.intensity<1.04);
  }
});
test('enemy tell reads actual health and current intent, not different rules',()=>{
  const e=fresh().enemies[0];
  e.hp=e.maxHp*.49;e.conditions=['blinded'];e.overrideIntent={...e.intents[0],kind:'heavy'};
  const copy=structuredClone(e);
  assert.deepEqual(enemyVisualState(e,true),{wounded:true,blinded:true,windup:true,magic:false,unbalanced:false});
  assert.equal(enemyVisualState(e,false).windup,false);
  assert.deepEqual(e,copy);
});
test('d20 card parses real Czech tags and never rolls extra dice',()=>{
  assert.equal(readRollBadge('Výh. · d20: 17+3=20 vs AC 12',1)?.mode,'advantage');
  assert.equal(readRollBadge('Nevýh. · d20: 4+3=7 vs AC 12',1)?.mode,'disadvantage');
  assert.equal(readRollBadge('no roll',1),undefined);
  const s=fresh();s.x=3;s.y=4;s.dir=0;
  const before=moveParty(s,'forward',()=>10).state;
  const result=performCombatAction(before,'havel_strike',()=>20);
  const after=structuredClone(result.state);
  const visual=combatVisualMoments(before,result.state,'havel_strike');
  assert.ok(visual.some(m=>m.dice?.value===20));
  assert.ok(visual.some(m=>m.hitStop===.075));
  assert.deepEqual(result.state,after);
  assert.deepEqual(combatVisualMoments(before,before,'havel_strike'),[]);
});
