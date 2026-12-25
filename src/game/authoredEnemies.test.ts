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
