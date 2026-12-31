import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createInitialGameState} from './engine';
import {CELLA_SPIDER_HOME,CELLA_SPIDER_ID,installCellaSpider,ARANEA_DUMMY_ID,installAraneaDummy,isCellaFriend,isCellaSpider} from './cellaSpider';
import {createSpiderMotion,SPIDER,SPIDER_BODY,spiderSurface,stepSpider,toggleSpider} from './araneaMotion';
import type {FlyWorld} from './muscaMotion';
import {enterHost,endMusca} from './musca';
import {SPELLS,spellByKey} from './spells';
import {MONASTERY_FLOOR} from './monasteryData';
import {formHp,morphBlocker,setForm} from './araneaForm';
import {bind,stepWebs,webTarget,WEB_TURN} from './araneaWeb';
import {createRealtimeCombatRuntime,syncEnemiesToRuntime} from './realtimeCombat';

/** A bare room: floor at 0, vault at 3 m, one wall at x = 2 m. */
const room:FlyWorld={geometry:true,ground:()=>0,valid:(_,b)=>b.x<=2,
 probe:(o,d,l)=>{
  const planes:[Vector3,number][]=[[new Vector3(0,1,0),0],[new Vector3(0,-1,0),-3],[new Vector3(-1,0,0),-2]];
  return planes.map(([n,k])=>{const along=n.dot(d);if(along>=-1e-6)return;const dist=(k-n.dot(o))/along;
   return dist>=0&&dist<=l?{point:o.clone().addScaledVector(d,dist),normal:n.clone(),distance:dist}:undefined;})
   .filter(h=>!!h).sort((a,b)=>a!.distance-b!.distance)[0];
 }};
const walk=(f:ReturnType<typeof createSpiderMotion>,n:number,input={forward:1,strafe:0,vertical:0,yaw:0})=>{for(let i=0;i<n;i++)stepSpider(f,room,input,.05);};

test('one friendly spiderling lives in the Cella, is no foe and pays nothing',()=>{
 const s=createInitialGameState(1465,true),friends=s.enemies.filter(e=>e.id===CELLA_SPIDER_ID);
 assert.equal(friends.length,1);const e=friends[0];
 assert.ok(isCellaSpider(e)&&isCellaFriend(e));
 assert.deepEqual([e.floor,e.x,e.y,e.xpReward,e.loot.length,e.spiderBrood],[MONASTERY_FLOOR,CELLA_SPIDER_HOME.x,CELLA_SPIDER_HOME.y,0,0,undefined]);
 assert.equal(installCellaSpider(s),false);
});
test('Aranea costs 12 Calm, answers to Shift+Y and leaves Musca its key',()=>{
 assert.equal(spellByKey('y'),'musca');assert.equal(spellByKey('Y'),'aranea');assert.equal(spellByKey('U'),'lux');
 const s=createInitialGameState(1465,true);s.floor=MONASTERY_FLOOR;s.x=30;s.y=4;s.calm=50;
 const next=enterHost(s,CELLA_SPIDER_ID,'aranea');
 assert.equal(next.calm,50-SPELLS.aranea.cost);assert.match(next.logs[0].text,/Aranea/);
 assert.equal(enterHost(s,CELLA_SPIDER_ID,'musca'),s,'a fly formula does not take a spider');
 assert.match(endMusca(next,false,'aranea').logs[0].text,/Aranea/);
});
test('a spider crawls, climbs the wall it walks into and never flies',()=>{
 const f=createSpiderMotion(1,0,1,0);
 walk(f,4,{forward:0,strafe:0,vertical:1,yaw:0});
 assert.ok(Math.abs(f.position.y-SPIDER.clearance)<1e-6);assert.equal(spiderSurface(f),'floor');
 walk(f,40);
 assert.equal(spiderSurface(f),'wall');assert.ok(f.position.y>.5);
});
test('off the vault or a wall it is let down on its thread and can haul itself back',()=>{
 const f=createSpiderMotion(1,0,1,0);walk(f,40);assert.equal(spiderSurface(f),'wall');
 const high=f.position.y;
 assert.ok(toggleSpider(f,room,0));assert.equal(spiderSurface(f),'thread');
 walk(f,4,{forward:0,strafe:0,vertical:-1,yaw:0});assert.ok(f.position.y<high);
 walk(f,30,{forward:0,strafe:0,vertical:1,yaw:0});assert.equal(spiderSurface(f),'wall');
 toggleSpider(f,room,0);walk(f,80,{forward:0,strafe:0,vertical:-1,yaw:0});
 assert.equal(spiderSurface(f),'floor');assert.ok(Math.abs(f.position.y-SPIDER.clearance)<1e-6);
});

test('G takes hold of a wall in front, never of the floor it stands on',()=>{
 const open=createSpiderMotion(.5,0,1,0);
 assert.equal(toggleSpider(open,room,0),false);assert.equal(spiderSurface(open),'floor');
 const near=createSpiderMotion(1.5,0,1,0);
 assert.ok(toggleSpider(near,room,0));assert.equal(spiderSurface(near),'wall');
});

test('the web binds one foe for twenty seconds: a save each turn, then it gives way',()=>{
 const s=createInitialGameState(1465,true);s.floor=MONASTERY_FLOOR;installAraneaDummy(s);
 const rat=s.enemies.find(e=>e.id===ARANEA_DUMMY_ID)!;
 const rt=createRealtimeCombatRuntime(s);syncEnemiesToRuntime(rt,s);
 const foe=webTarget(s,rt,{x:32.5,y:4.5,yaw:0},()=>true);
 assert.equal(foe?.id,ARANEA_DUMMY_ID);
 assert.equal(webTarget(s,rt,{x:32.5,y:4.5,yaw:Math.PI},()=>true),null,'the thread goes where she looks');
 bind(rt,rat.id);
 assert.equal(webTarget(s,rt,{x:32.5,y:4.5,yaw:0},()=>true),null);
 const events=[] as string[];
 for(let i=0;i<210;i++)for(const e of stepWebs(rt,s,.1,()=>1))events.push(e.kind);
 assert.deepEqual(events,['held','held','expired']);assert.equal(rt.webbed!.size,0);
 bind(rt,rat.id);
 assert.deepEqual(stepWebs(rt,s,WEB_TURN+.01,()=>20).map(e=>e.kind),['freed']);
 assert.equal(rat.hp,rat.maxHp,'a web does no harm');
});
test('the mother needs floor and room, and is bigger and tougher than the young',()=>{
 const f=createSpiderMotion(1,0,0,0);
 const hall:FlyWorld={...room,valid:()=>true,probe:()=>undefined};
 assert.equal(morphBlocker(f,hall),null);
 assert.equal(morphBlocker(f,room),'Matka se sem nevejde','a wall a metre away');
 setForm(f,'mother',0);assert.equal(f.position.y,SPIDER_BODY.mother.clearance);
 assert.ok(formHp('mother')>formHp('young'));
});
