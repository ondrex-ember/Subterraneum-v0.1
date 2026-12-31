import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enemyAttackMotion } from './authoredEnemies';
test('enemy counterattack has a wind-up, lunge and recovery, then returns to idle',()=>{
  assert.equal(enemyAttackMotion(-1).attacking,false);
  assert.equal(enemyAttackMotion(0.1).attacking,true);
  assert.equal(enemyAttackMotion(0.1).lunge,0);
  assert.ok(enemyAttackMotion(0.35).lunge>0.95);
  assert.equal(enemyAttackMotion(0.6).attacking,false);
  assert.equal(enemyAttackMotion(0.6).lunge,0);
  assert.deepEqual(enemyAttackMotion(0.8),{attacking:false,lunge:0,lean:0});
  assert.equal(enemyAttackMotion(-Infinity).lunge,0);
});

import {AUTHORED_ENEMY_IDS,enemyArtId,enemyWalkMotion} from './authoredEnemies';
import {existsSync} from 'node:fs';
test('the six new authored sprite pairs exist and generated visual variants do not change static bosses',()=>{
 assert.equal(AUTHORED_ENEMY_IDS.length,12);
 assert.ok(existsSync(new URL('../assets/subterraneum/characters/giant-fly-idle.png',import.meta.url)));
 assert.equal(enemyArtId({floor:1,sprite:'smuggler'}),'smuggler');
 assert.equal(enemyArtId({floor:2,sprite:'wraith'}),'wraith');
 assert.equal(enemyArtId({floor:0,sprite:'wolf'}),'wolf');
 assert.equal(enemyArtId({floor:3,sprite:'smuggler'}),'miner');
 assert.equal(enemyArtId({floor:3,sprite:'wraith'}),'miner_wraith');
 assert.equal(enemyArtId({floor:3,sprite:'wolf'}),'cave_dog');
 for(const name of ['giant-rat','giant-snake','giant-toad','miner','miner-wraith','cave-dog','fire-guardian','fire-guardian-olda'])
  for(const pose of ['idle','attack'])assert.ok(existsSync(new URL('../assets/subterraneum/characters/'+name+'-'+pose+'.png',import.meta.url)));
});
test('visual walking interpolation is bounded and returns to idle without touching combat motion',()=>{
 assert.deepEqual(enemyWalkMotion(0),{travel:0,moving:true,stride:0});
 assert.equal(enemyWalkMotion(.145).travel,.5);assert.ok(enemyWalkMotion(.145).stride>.99);
 assert.deepEqual(enemyWalkMotion(.29),{travel:1,moving:false,stride:0});
 assert.equal(enemyWalkMotion(-Infinity).travel,1);
});
