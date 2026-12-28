import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from './engine';
import {conditionOf} from './condition';

test('body, mind and effects are read from the state; nobody is ill yet',()=>{
 const s=createInitialGameState(1465,true);
 let c=conditionOf(s);
 assert.deepEqual(c.body.map(g=>[g.id,g.value,g.severity]),[['hunger',0,'good'],['thirst',0,'good'],['fatigue',0,'good']]);
 assert.equal(c.mind.value,s.calm);assert.deepEqual(c.ailments,[]);
 s.survival={hunger:75,fatigue:20,starvationTicks:0,thirst:100};s.calm=0;s.lux=12;s.party.havel.guarding=true;
 c=conditionOf(s);
 assert.deepEqual(c.body.map(g=>g.severity),['bad','critical','good']);assert.equal(c.mind.severity,'critical');assert.equal(c.mind.tier,'Panika');
 assert.equal(c.effects.length,2);
});
