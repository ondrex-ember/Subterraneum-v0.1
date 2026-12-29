import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,redirectStone,resolveStoneHit} from './engine';
import {stonesOn} from './looseStones';
import {PRECINCT} from './precinctData';
import {createRealtimeCombatRuntime,SLING_RELOAD_SEC,STONE_LAME_SEC,stepRealtimeCombat,stoneOnActor} from './realtimeCombat';
import {flightAt,glance,launch,simulateThrow,strikeBetween,throwSpeed,type ThrowBody,type ThrowWorld} from './stoneThrow';
import type {GameState} from './types';

const open:ThrowWorld={floorAt:()=>({y:0}),wallAt:()=>0,ceiling:Infinity,solids:[],bodies:[]};
const anywhere=()=>true;
/** Every die shows its highest face. */
const best=(sides:number)=>sides;

function fight():{state:GameState;id:string}{
 const state=createInitialGameState(1465,true);state.mode='playing';
 const foe=state.enemies.find(e=>e.floor===state.floor&&!e.defeated&&!e.caged)!;
 foe.hp=foe.maxHp=40;foe.conditions=[];foe.dnd={...foe.dnd,resistances:[]};
 return {state,id:foe.id};
}
const foeIn=(s:GameState,id:string)=>s.enemies.find(e=>e.id===id)!;

test('a stone does two dice to the head, one to the trunk and a bare point to the legs, with no attack roll',()=>{
 for(const [zone,damage] of [['head',6],['body',3],['legs',1]] as const){
  const {state,id}=fight(),res=resolveStoneHit(state,id,zone,best)!;
  assert.equal(res.damage,damage);assert.equal(res.killed,false);
  assert.equal(foeIn(res.state,id).hp,40-damage);
  assert.equal(foeIn(state,id).hp,40,'the state handed in is left alone');
  assert.ok(res.state.logs.some(l=>l.text.includes('kámen ·')));
  assert.ok(!foeIn(res.state,id).conditions.includes('unbalanced'));
 }
});

test('what steel cannot bite a stone cannot either',()=>{
 const {state,id}=fight();foeIn(state,id).dnd.resistances=['steel'];
 const res=resolveStoneHit(state,id,'head',best)!;
 assert.equal(res.resisted,true);assert.equal(res.damage,3);
});

test('a stone can finish a foe, and does nothing to a dead one or outside play',()=>{
 const {state,id}=fight();foeIn(state,id).hp=2;
 const res=resolveStoneHit(state,id,'body',best)!;
 assert.equal(res.killed,true);assert.equal(foeIn(res.state,id).defeated,true);
 assert.ok(res.state.containers.some(c=>c.sourceEnemyId===id));
 assert.equal(resolveStoneHit(res.state,id,'head',best),null);
 assert.equal(resolveStoneHit({...state,mode:'gameover'},id,'head',best),null);
 assert.equal(resolveStoneHit(state,'nobody','head',best),null);
});

test('a stone stopped by a body is found where it dropped, not where it was headed',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=PRECINCT;
 s.stones=[{floor:PRECINCT,x:3,y:3}];
 const thrownOn=(state:GameState,tx:number,ty:number)=>stonesOn(state,tx,ty).filter(t=>!t.key).length;
 const after=redirectStone(s,{x:9,z:9},{x:6,z:6});
 assert.equal(thrownOn(after,2,2),1);assert.equal(thrownOn(after,3,3),0);
 assert.equal(thrownOn(s,3,3),1,'the state handed in is left alone');
 assert.equal(redirectStone(s,null,null),s);
});

test('a foe that walks into the line of a stone already in the air is struck by it',()=>{
 const from={x:0,y:1.34,z:0},flight=simulateThrow(open,from,launch(from,{x:8,y:.6,z:0},throwSpeed(1)));
 assert.equal(flight.hit,null);
 const there=(x:number,z:number):ThrowBody=>({id:'a',x,z,base:0,build:'man'});
 assert.equal(strikeBetween(flight,0,flight.duration,[there(4,3)]),null,'standing aside');
 assert.equal(strikeBetween(flight,0,.1,[there(4,0)]),null,'the stone is not there yet');
 const strike=strikeBetween(flight,.1,flight.duration,[there(4,0)])!;
 assert.equal(strike.id,'a');assert.equal(strike.zone,'body');
 const stopped=glance(flight,strike,open);
 assert.equal(stopped.hit?.id,'a');
 assert.equal(stopped.knocks[0].on,'body');
 assert.ok(stopped.rest!.x<flight.rest!.x-2,'it drops by the body');
 assert.deepEqual(flightAt(stopped,strike.at-stopped.step),flightAt(flight,strike.at-flight.step),'the flight up to the blow is unchanged');
 assert.ok(Math.abs(flightAt(stopped,strike.at).x-flightAt(flight,strike.at).x)<.08,'and it turns at the body');
 assert.ok(stopped.knocks.every((k,i,all)=>!i||k.at>=all[i-1].at));
 assert.equal(strikeBetween(stopped,0,stopped.duration,[there(4,0)]),null,'one stone, one blow');
});

test('a stone that has touched the ground strikes no one who walks up afterwards',()=>{
 const from={x:0,y:1.34,z:0},flight=simulateThrow(open,from,launch(from,{x:4,y:0,z:0},throwSpeed(1)));
 const at=flight.knocks[0];
 assert.equal(strikeBetween(flight,at.at+.01,flight.duration,[{id:'a',x:at.x+.3,z:0,base:0,build:'small'}]),null);
});

test('a low beast has a head only where its muzzle is turned to the thrower',()=>{
 const from={x:0,y:1.34,z:0};
 const zone=(front:{x:number;z:number})=>{
  const body:ThrowBody={id:'a',x:4,z:0,base:0,build:'hound',front};
  return simulateThrow({...open,bodies:[body]},from,launch(from,{x:3.7,y:.65,z:0},throwSpeed(1))).hit?.zone;
 };
 assert.equal(zone({x:-1,z:0}),'head');
 assert.equal(zone({x:1,z:0}),'body');
});

test('in the fight a stone to the head breaks a wind-up and one to the legs lames for a while',()=>{
 const {state,id}=fight(),foe=foeIn(state,id);
 const rt=createRealtimeCombatRuntime(state),actor=()=>rt.enemies.get(id)!;
 const px=foe.x+.5,py=foe.y+2.5;
 actor().aiState='windup';actor().anchored=false;
 assert.deepEqual(stoneOnActor(rt,id,'body',px,py,anywhere),{interrupted:false,slowed:false});
 assert.equal(actor().aiState,'windup');
 const where={x:actor().wx,z:actor().wz};
 assert.deepEqual(stoneOnActor(rt,id,'head',px,py,anywhere),{interrupted:true,slowed:false});
 assert.equal(actor().aiState,'staggered');
 assert.deepEqual({x:actor().wx,z:actor().wz},where,'a pebble does not push him back');
 assert.deepEqual(stoneOnActor(rt,id,'legs',px,py,anywhere),{interrupted:false,slowed:true});
 assert.ok(actor().slowTimer>=STONE_LAME_SEC);
 actor().slowTimer=0;actor().anchored=true;
 assert.equal(stoneOnActor(rt,id,'legs',px,py,anywhere).slowed,false);
 assert.deepEqual(stoneOnActor(rt,'nobody','head',px,py,anywhere),{interrupted:false,slowed:false});
});

test('the sling loads in the time of the fight, which stands still in a tactical pause',()=>{
 const {state}=fight();for(const e of state.enemies)e.defeated=true;
 const rt=createRealtimeCombatRuntime(state);
 const quiet={onPlayerSwingImpact:()=>{},onEnemyStrikeImpact:()=>{},onEnemyBleed:()=>{},onConditionExpire:()=>{},onEnemyFled:()=>{},onEnemyTileMoved:()=>{},onDeathSaveTick:()=>{}};
 const run=(seconds:number)=>{for(let t=0;t<seconds;t+=.05)stepRealtimeCombat(rt,state,state.x+.5,state.y+.5,0,.05,anywhere,quiet);};
 rt.player.slingReload=SLING_RELOAD_SEC;
 rt.tacticalPaused=true;run(5);
 assert.equal(rt.player.slingReload,SLING_RELOAD_SEC);
 rt.tacticalPaused=false;run(SLING_RELOAD_SEC/2);
 assert.ok(rt.player.slingReload>0&&rt.player.slingReload<SLING_RELOAD_SEC);
 run(SLING_RELOAD_SEC);
 assert.equal(rt.player.slingReload,0);
});
