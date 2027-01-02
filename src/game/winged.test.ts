import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createInitialGameState} from './engine';
import {createEnemyPreset} from './enemyCatalog';
import {atDesk} from './admin';
import {enterHost,MUSCA_SECONDS} from './musca';
import {enterFree,flightFree} from './adminFlight';
import {installCellaWinged,WINGED_HOMES} from './cellaWinged';
import {isCellaFriend} from './cellaSpider';
import {showCella} from './cellaAdmin';
import {WINGED, WINGED_SPELLS, WINGED_ECHO_TILES,dormantWinged} from './winged';
import {provokeWinged} from './enemyRoaming';
import {FLYERS} from './flyers';
import {createFlyMotion,toggleFlySnap,stepFly,type FlyWorld} from './muscaMotion';
import {monedulaPeck} from './monedulaPeck';

test('both friendly forms have reserved homes and exactly one actor, no threat or rewards',()=>{
 const s=atDesk(createInitialGameState(1465,true));
 for(const spell of WINGED_SPELLS){
  const h=WINGED_HOMES[spell],found=s.enemies.filter(e=>e.id===h.id);
  assert.equal(found.length,1,spell);const e=found[0];
  assert.ok(isCellaFriend(e));assert.equal(e.hp,WINGED[spell].hp);assert.equal(e.xpReward,0);
  assert.equal(s.floors[e.floor].tiles[e.y][e.x].kind,'floor');
  assert.equal(createEnemyPreset(WINGED[spell].enemy,s.floor,30,3,'test').hp,WINGED[spell].enemyHp);
 }
 assert.equal(installCellaWinged(s),false);
 const hidden=showCella(s,[...WINGED_SPELLS]);assert.ok(!hidden.enemies.some(e=>WINGED_SPELLS.some(k=>e.id===WINGED_HOMES[k].id)));
 const enabled=showCella(hidden,[]);assert.ok(WINGED_SPELLS.every(k=>enabled.enemies.some(e=>e.id===WINGED_HOMES[k].id)));
});
test('public has the 30s clock, admin only in Cella; only friendly hosts',()=>{
 const s=atDesk(createInitialGameState(1465,true));s.calm=50;
 assert.equal(MUSCA_SECONDS,30);
 for(const spell of WINGED_SPELLS){
  const h=WINGED_HOMES[spell];
  assert.equal(flightFree(s,false,spell),false);assert.equal(flightFree(s,true,spell),true);
  assert.equal(flightFree({...s,x:2,y:2},true,spell),false);
  assert.equal(enterFree(s,true,spell).calm,50);
  assert.equal(enterHost(s,h.id,spell).calm,38);
  const foe=createEnemyPreset(WINGED[spell].enemy,s.floor,30,3,'test');s.enemies.push(foe);
  assert.equal(enterHost(s,foe.id,spell),s);
  assert.equal(dormantWinged(foe),true);assert.ok(provokeWinged(s,foe));assert.equal(dormantWinged(foe),false);
  assert.equal(provokeWinged(s,foe),false);
 }
});
const hall:FlyWorld={geometry:true,ground:()=>0,valid:()=>true,probe:(o,d,far)=>{
 const t=d.y>1e-6?(5-o.y)/d.y:d.y< -1e-6?-o.y/d.y:Infinity;
 return t>=0&&t<=far?{point:o.clone().addScaledVector(d,t),normal:new Vector3(0,d.y>0?-1:1,0),distance:t}:undefined;
}};
test('bat hangs only above, jackdaw perches only below; speed and echo range',()=>{
 assert.equal(WINGED_ECHO_TILES,8);
 for(const spell of WINGED_SPELLS){
  const f=createFlyMotion(0,1.5,0,0,FLYERS[spell]);stepFly(f,hall,{forward:1,strafe:0,vertical:0,yaw:0},.1);
  assert.ok(Math.abs(f.position.x-.1*FLYERS.musca.air*WINGED[spell].flyMultiplier)<1e-6);
  assert.equal(toggleFlySnap(createFlyMotion(0,4.6,0,0,FLYERS[spell]),hall,0),spell==='vespertilio');
  assert.equal(toggleFlySnap(createFlyMotion(0,.4,0,0,FLYERS[spell]),hall,0),spell==='monedula');
 }
});
test('jackdaw peck deals 2–4 and cannot affect a friendly host',()=>{
 const s=atDesk(createInitialGameState(1465,true)),host=WINGED_HOMES.monedula.id;
 const foe=createEnemyPreset('giant_bat',s.floor,33,3,'test');s.enemies.push(foe);
 assert.equal(monedulaPeck(s,host,WINGED_HOMES.vespertilio.id),s);
 for(const [roll,amount] of [[0,2],[.5,3],[.99,4]]){
  const after=monedulaPeck(s,host,foe.id,()=>roll),e=after.enemies.find(q=>q.id===foe.id)!;
  assert.equal(e.hp,foe.hp-amount);assert.equal(dormantWinged(e),false);
 }
});
