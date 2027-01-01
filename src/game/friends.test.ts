import test from 'node:test';
import assert from 'node:assert/strict';
import {FLY_HOMES,installCellaFly} from './cellaFly';
import {FRIEND_IDS,SPIDER_HOMES,installCellaSpider,isCellaFriend} from './cellaSpider';
import {createInitialGameState} from './engine';

test('a friendly fly and spiderling wait in the Cella, in the Foculus and by the herb beds, once each',()=>{
 const s=createInitialGameState(1465,true);
 for(const home of [...FLY_HOMES,...SPIDER_HOMES]){
  const found=s.enemies.filter(e=>e.id===home.id);
  assert.equal(found.length,1,home.id);
  assert.deepEqual([found[0].floor,found[0].x,found[0].y],[home.floor,home.x,home.y]);
  assert.ok(isCellaFriend(found[0])&&FRIEND_IDS.has(home.id));
  assert.equal(s.floors[home.floor].tiles[home.y][home.x].kind,'floor',home.id);
 }
 assert.equal(installCellaFly(s),false);assert.equal(installCellaSpider(s),false);
});

test('a game without them gets them back',()=>{
 const s=createInitialGameState(1465,true);s.enemies=s.enemies.filter(e=>!isCellaFriend(e));
 assert.ok(installCellaFly(s));assert.ok(installCellaSpider(s));
 assert.equal(s.enemies.filter(isCellaFriend).length,FLY_HOMES.length+SPIDER_HOMES.length);
});
