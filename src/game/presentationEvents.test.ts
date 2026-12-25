import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGameState, moveParty, relightTorch, toggleChalkMark, interactDungeon, performCombatAction, turnParty, takeAllContainerItems } from './engine';
import { derivePresentationEvent } from './presentationEvents';
import { torchAppearance } from './torchAppearance';

test('ordinary movement and turning do not manufacture a visual event',()=>{
  const initial=createInitialGameState(1465,true);
  assert.equal(derivePresentationEvent(initial,moveParty(initial,'forward').state),null);
  assert.equal(derivePresentationEvent(initial,turnParty(initial,1)),null);
});
test('torch and chalk projections reflect only committed actions and reset cleanly',()=>{
  const initial=createInitialGameState(1465,true);
  const relit=relightTorch(initial);
  assert.equal(derivePresentationEvent(initial,relit)?.icon,'torch');
  assert.equal(derivePresentationEvent(relit,toggleChalkMark(relit))?.icon,'chalk');
  assert.equal(derivePresentationEvent(relit,createInitialGameState(1465,true)),null);
});
test('tile loot projection enumerates real key and torch changes without mutation',()=>{
  const initial=createInitialGameState(1465,true);
  const row=initial.floors[1].tiles;
  for(let y=0;y<row.length;y++)for(let x=0;x<row[y].length;x++){
    if(row[y][x].loot?.items.some(i=>i.item==='cellar_key')){initial.x=x;initial.y=y;}
  }
  const after=interactDungeon(initial,'default',()=>20).state;
  const snapshot=structuredClone(after);
  const event=derivePresentationEvent(initial,after);
  assert.equal(event?.icon,'key');assert.match(event?.detail??'',/Klíč.*Louč/);
  assert.deepEqual(after,snapshot);
});
test('travel and gas are distinct visual events',()=>{
  const initial=createInitialGameState(1465,true);
  initial.x=initial.floors[1].tiles[initial.y].length-1;
  for(let y=0;y<initial.floors[1].height;y++)for(let x=0;x<initial.floors[1].width;x++)if(initial.floors[1].tiles[y][x].kind==='stairs_down'){initial.x=x;initial.y=y;}
  const descended=interactDungeon(initial,'default',()=>20).state;
  assert.equal(derivePresentationEvent(initial,descended)?.tone,'travel');
  const before=structuredClone(descended);before.x=5;before.y=3;before.dir=2;
  const gas=moveParty(before,'forward',()=>20).state;
  assert.equal(derivePresentationEvent(before,gas)?.title,'Důlní zátuch');
});
test('combat beginning and end events cannot grant rewards',()=>{
  const before=createInitialGameState(1465,true);
  before.x=3;before.y=5;before.dir=0;
  const fight=moveParty(before,'forward',()=>10).state;
  assert.equal(derivePresentationEvent(before,fight)?.tone,'combat');
  const enemy=fight.enemies.find(e=>e.id===fight.activeEnemyId)!;
  enemy.hp=1;
  const after=performCombatAction(fight,'havel_strike',()=>20).state;
  const result=derivePresentationEvent(fight,after);
  assert.equal(result?.tone,'discovery');assert.match(result?.title??'',/poražen/);
  // Loot now sits inside the interactable Deadbody Box rather than auto-granting on kill
  assert.equal(after.grose,14);
  const body=after.containers.find(c=>c.sourceEnemyId===enemy.id)!;
  const looted=takeAllContainerItems(after,body.id).state;
  assert.equal(looted.grose,32);
});
test('unlit torch genuinely has zero personal light and gas changes appearance only',()=>{
  assert.equal(torchAppearance(0,false,false).light,0);
  assert.equal(torchAppearance(0,true,true).lit,false);
  assert.equal(torchAppearance(100,false,true).lit,true);
  assert.ok(torchAppearance(10,false,false).light<torchAppearance(100,false,false).light);
  assert.notEqual(torchAppearance(60,true,true).color,torchAppearance(60,false,true).color);
});
