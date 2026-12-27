import test from 'node:test';
import assert from 'node:assert/strict';
import {
 advanceEnemyExploration,awarenessOf,enemySight,heardDistance,partyNoiseRadius,
 openingSurprise,callForAid,advanceCombatAid,retreatLivingHumanoid,visibleEnemyIds,explorationSignals,gridDistance,
} from './enemyRoaming';
import {createInitialGameState,moveParty,turnParty,interactDungeon,extinguishTorch,throwExplorationSmoke,performCombatAction} from './engine';
import {enemyTracks} from './enemyTracks';
import {bagCount} from './inventory';
import {serializeExpedition,saveExpeditionState,loadExpeditionState,STORAGE_KEY} from './saveState';
import {syncWorldEnemies,rememberEnemyRoam,generatedEnemyOrigin} from './world/worldStore';
import type {DungeonEnemy,DungeonTile,GameState} from './types';

const xy=(e:{x:number;y:number})=>[e.x,e.y];
const step=(s:GameState)=>{s.steps++;return advanceEnemyExploration(s,'step');};
function room():GameState{
 const s=createInitialGameState(1465,true);
 s.mode='playing';s.floor=1;s.x=5;s.y=7;s.dir=0;s.steps=1;s.torchFuel=100;s.containers=[];s.enemies=[];
 s.party.player.gear.armor='kutna';s.party.havel.gear.armor='gambeson';
 const width=15,height=15;
 s.floors[1]={...s.floors[1],width,height,tiles:Array.from({length:height},(_,y)=>Array.from({length:width},(_,x):DungeonTile=>({kind:x===0||y===0||x===width-1||y===height-1?'wall':'floor'}))),explored:Array.from({length:height},()=>Array(width).fill(true))};
 return s;
}
function foe(s:GameState,sprite:DungeonEnemy['sprite'],x:number,y:number,id=String(sprite)):DungeonEnemy{
 const ar=['wolf','giant_rat','giant_toad','giant_snake'].includes(sprite)?'beast':sprite==='wraith'?'undead':'humanoid';
 const base=createInitialGameState(1465,true).enemies.find(e=>e.dnd.archetype===ar)!;
 const e={...structuredClone(base),id,sprite,floor:s.floor,x,y,guardian:undefined,guardsObjective:undefined};s.enemies.push(e);return e;
}
const level=(s:GameState,e:DungeonEnemy)=>awarenessOf(e,s).level;
function orient(e:DungeonEnemy,facing:0|1|2|3,level:'unaware'|'alerted'='unaware'){
 e.roam={homeX:e.x,homeY:e.y,awareness:{level,facing,warning:0,lost:0}};
}
function storageTest(fn:(memory:Map<string,string>)=>void){
 const mem=new Map<string,string>(),old=(globalThis as any).window;
 (globalThis as any).window={localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}};
 try{fn(mem);}finally{if(old===undefined)delete (globalThis as any).window;else (globalThis as any).window=old;}
}
test('human sees the torch, gives two warning turns, pursues last known position, then calms behind a sealed passage',()=>{
 const s=room(),e=foe(s,'smuggler',5,2);const rng=s.rngState;
 step(s);assert.equal(level(s,e),'suspicious');assert.equal(e.roam?.awareness?.warning,2);assert.deepEqual(xy(e),[5,2]);assert.ok(visibleEnemyIds(s).has(e.id));
 step(s);assert.equal(e.roam?.awareness?.warning,1);assert.deepEqual(xy(e),[5,2]);
 step(s);assert.equal(level(s,e),'alerted');assert.deepEqual(xy(e),[5,3]);
 const last={...e.roam!.awareness!.last!};assert.deepEqual(last,{x:5,y:7});
 for(let x=1;x<14;x++)s.floors[1].tiles[4][x]={kind:x===5?'door_locked':'wall'};
 assert.equal(enemySight(s,e,s),false);assert.equal(heardDistance(s,e,s,7),Infinity);assert.ok(!visibleEnemyIds(s).has(e.id));
 for(let i=0;i<4;i++)step(s);
 assert.equal(level(s,e),'suspicious');assert.deepEqual(e.roam?.awareness?.last,last);
 for(let i=0;i<3;i++)step(s);assert.equal(level(s,e),'unaware');
 assert.deepEqual(explorationSignals(s).map(e=>e.kind),['suspicious','alerted']);assert.equal(s.rngState,rng);
});
test('sight cannot cross sealed diagonal corners; sound can follow an open bent corridor',()=>{
 const s=room();s.floors[1].tiles[5][6]={kind:'wall'};s.floors[1].tiles[6][5]={kind:'wall'};
 assert.equal(enemySight(s,{x:5,y:5},{x:6,y:6}),false);
 assert.equal(heardDistance(s,{x:5,y:5},{x:6,y:6},1),Infinity);
 assert.equal(heardDistance(s,{x:5,y:5},{x:6,y:6},6),6);
});
test('armor, water and real force vs quiet picks have different connected noise ranges; breach calls one guard',()=>{
 const s=room();assert.equal(partyNoiseRadius(s),1);
 s.party.havel.gear.armor='mail_shirt';assert.equal(partyNoiseRadius(s),3);
 s.floors[1].tiles[7][5]={kind:'water'};assert.equal(partyNoiseRadius(s),5);
 const guard=foe(s,'smuggler',5,1,'near'),other=foe(s,'smuggler',10,7,'other');s.torchFuel=0;
 advanceEnemyExploration(s,'pick_noise');assert.deepEqual(xy(guard),[5,1]);assert.equal(level(s,guard),'unaware');
 advanceEnemyExploration(s,'breach_noise');assert.deepEqual(xy(guard),[5,1]);assert.deepEqual(xy(other),[9,7]);
 advanceEnemyExploration(s,'force_noise');assert.deepEqual(xy(guard),[5,2]);assert.equal(level(s,guard),'suspicious');
});
test('an unaware human can be surprised from the side or rear in low light, not head-on/in noisy armor/while alerted',()=>{
 const s=room(),e=foe(s,'smuggler',5,5);s.torchFuel=25;orient(e,0);
 assert.equal(openingSurprise({...s,y:6},e,true),'party');
 orient(e,2);assert.equal(openingSurprise({...s,y:6},e,true),null);
 orient(e,0);s.party.havel.gear.armor='mail_shirt';assert.equal(openingSurprise({...s,y:6},e,true),null);
 s.party.havel.gear.armor='gambeson';orient(e,0,'alerted');assert.equal(openingSurprise({...s,y:6},e,true),null);
 orient(e,0);s.steps=1;const values=[2,18,3];const r=moveParty(s,'forward',()=>values.shift()??10);
 assert.equal(r.state.activeEnemyId,e.id);assert.equal(r.state.initiative?.partyRoll,18+Math.max(s.party.player.stats.obr,s.party.havel.stats.obr));
 assert.ok(r.state.logs.some(e=>e.text.includes('Přepad ze stínu')));assert.equal(values.length,0);
});
test('snake remains coiled and uses passive perception on contact, toad hops every other dry step but can swim each step',()=>{
 const s=room(),snake=foe(s,'giant_snake',5,4);s.torchFuel=25;s.party.player.stats.duv=0;
 for(let i=0;i<4;i++)step(s);assert.deepEqual(xy(snake),[5,4]);
 assert.equal(openingSurprise({...s,y:5},snake,true),'enemy');
 s.party.player.stats.duv=3;assert.equal(openingSurprise({...s,y:5},snake,true),null);
 s.enemies=[];const toad=foe(s,'giant_toad',5,4);
 s.steps=1;advanceEnemyExploration(s,'step');assert.deepEqual(xy(toad),[5,4]);
 s.steps=2;advanceEnemyExploration(s,'step');assert.deepEqual(xy(toad),[5,5]);
 s.steps=3;s.floors[1].tiles[5][5]={kind:'water'};advanceEnemyExploration(s,'step');assert.deepEqual(xy(toad),[5,6]);
});
test('smoke consumes one pellet, lasts two steps and does not age on camera turn; extinguishing banks remaining fuel',()=>{
 const s=room();const count=bagCount(s,'smoke_pellet'),fuel=s.torchFuel;
 const smoke=throwExplorationSmoke(s);assert.equal(bagCount(smoke,'smoke_pellet'),count-1);assert.equal(smoke.torchFuel,fuel);assert.equal(smoke.explorationSmoke?.remaining,2);
 assert.equal(throwExplorationSmoke(smoke),smoke);assert.equal(turnParty(smoke,1).explorationSmoke?.remaining,2);
 const a=moveParty(smoke,'forward').state;assert.equal(a.explorationSmoke?.remaining,1);
 const b=moveParty(a,'forward').state;assert.equal(b.explorationSmoke,undefined);
 const dark=extinguishTorch(s);assert.equal(dark.torchFuel,0);assert.equal(dark.torchReserve,s.torchFuel);assert.deepEqual(dark.bag,s.bag);assert.equal(dark.steps,s.steps);assert.equal(extinguishTorch(dark),dark);
});
test('an unlocked gate closes again, blocks sight and a step, can be reopened without XP or tools and survives save',()=>{
 const s=room();s.floors[1].tiles[6][5]={kind:'door_open'};
 const close=interactDungeon(s).state;assert.equal(close.floors[1].tiles[6][5].kind,'door_locked');assert.equal(close.floors[1].tiles[6][5].doorUnlocked,true);
 assert.equal(enemySight(close,{x:5,y:5},close),false);assert.equal(moveParty(close,'forward').moved,false);
 storageTest(()=>{assert.ok(saveExpeditionState(close));const loaded=loadExpeditionState()!;assert.equal(loaded.floors[1].tiles[6][5].doorUnlocked,true);
 const opened=interactDungeon(loaded).state;assert.equal(opened.floors[1].tiles[6][5].kind,'door_open');assert.equal(opened.party.player.xp,s.party.player.xp);assert.deepEqual(opened.bag,s.bag);});
});
test('a real ally responds on second enemy turn, not before, never adds a surprise free attack or spawns an actor',()=>{
 const s=room(),a=foe(s,'giant_rat',5,6,'rat-a'),b=foe(s,'giant_rat',5,2,'rat-b');
 s.activeEnemyId=a.id;const hp=s.party.player.hp,rng=s.rngState;
 a.conditions=['blinded'];assert.equal(callForAid(s,a),false);a.conditions=[];
 assert.ok(callForAid(s,a));assert.ok(!callForAid(s,a));assert.equal(b.roam?.aid?.remaining,2);
 assert.equal(advanceCombatAid(s,a),0);assert.deepEqual(xy(b),[5,2]);
 assert.equal(advanceCombatAid(s,a),1);assert.equal(gridDistance(b,{x:5,y:2}),1);
 assert.equal(s.activeEnemyId,a.id);assert.equal(s.enemies.length,2);assert.equal(s.party.player.hp,hp);assert.equal(s.rngState,rng);
 advanceCombatAid(s,a);advanceCombatAid(s,a);assert.ok(gridDistance(b,s)>=2);
});
test('a living humanoid ends retreat combat without fake death, XP or loot, resumes on the map and stays wounded',()=>{
 const s=room(),e=foe(s,'smuggler',5,5);s.torchFuel=25;
 let a=moveParty(s,'forward',()=>20).state;assert.equal(a.activeEnemyId,e.id);
 let h=a.enemies[0];h.hp=Math.ceil(h.maxHp*.25);h.moraleState='fleeing';
 const xp=a.party.player.xp,coins=a.grose,containers=a.containers.length,enemyHp=h.hp;
 a=performCombatAction(a,'havel_guard',()=>1).state;
 a=performCombatAction(a,'scribe_trip',()=>1).state;
 h=a.enemies[0];assert.equal(a.activeEnemyId,null);assert.ok(h.roam?.retreatWound);assert.ok(!h.defeated&&!h.fled);assert.equal(h.hp,enemyHp);
 assert.equal(a.party.player.xp,xp);assert.equal(a.grose,coins);assert.equal(a.containers.length,containers);assert.equal(gridDistance(h,a),2);
 const next=moveParty(a,'backward',()=>20).state;assert.equal(gridDistance(h,next.enemies[0]),1);assert.equal(next.enemies[0].hp,enemyHp);assert.equal(next.enemies[0].roam?.retreat,undefined);
 const blocked=room(),trapped=foe(blocked,'smuggler',5,6);trapped.hp=1;for(const [x,y] of [[5,5],[4,6],[6,6]])blocked.floors[1].tiles[y][x]={kind:'wall'};
 assert.equal(retreatLivingHumanoid(blocked,trapped),false);
});
test('original territory cues are deterministic, belong only to living foes and never occupy a loot or fixture tile',()=>{
 const s=room();const snake=foe(s,'giant_snake',5,4);foe(s,'giant_rat',8,7);foe(s,'giant_toad',3,6);foe(s,'smuggler',2,5);
 s.floors[1].tiles[4][5]={kind:'inscription',note:{title:'Note',body:'Text'}};const rng=s.rngState;
 const t=enemyTracks(s);assert.equal(t.length,4);assert.deepEqual(t,enemyTracks(s));assert.equal(s.rngState,rng);
 assert.deepEqual(new Set(t.map(v=>v.kind)),new Set(['stone_dust','bone','slime_trace','spent_torch']));
 assert.ok(t.every(p=>s.floors[1].tiles[p.y][p.x].kind==='floor'));
 snake.defeated=true;assert.ok(!enemyTracks(s).some(p=>p.enemyId===snake.id));
});
test('generated wounds and awareness retain identity after eviction; malformed awareness is rejected safely',()=>{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.x=-96;s.y=-96;syncWorldEnemies(s);
 const e=s.enemies.find(a=>a.floor===3&&a.dnd.archetype==='humanoid')??s.enemies.find(a=>a.floor===3)!;assert.ok(e);
 const origin=generatedEnemyOrigin(e.id)!;e.hp=Math.max(1,Math.floor(e.maxHp*.25));e.roam={homeX:origin.x,homeY:origin.y,retreatWound:true,awareness:{level:'suspicious',warning:2,lost:0,facing:3}};
 rememberEnemyRoam(s,e,origin);const hp=e.hp,id=e.id;s.x=160;s.y=160;syncWorldEnemies(s);assert.ok(!s.enemies.some(a=>a.id===id));
 s.x=-96;s.y=-96;syncWorldEnemies(s);const back=s.enemies.find(a=>a.id===id)!;assert.equal(back.hp,hp);assert.equal(back.roam?.awareness?.level,'suspicious');
 // Test with a valid static player location so loading doesn't require a particular generated seed tile.
 s.floor=1;s.x=3;s.y=6;syncWorldEnemies(s);
 storageTest(mem=>{assert.ok(saveExpeditionState(s));assert.equal(loadExpeditionState()?.world.roaming?.[id]?.hp,hp);
 const raw=JSON.parse(serializeExpedition(s));raw.world.roaming[id].awareness.level='omniscient';const corrupt=JSON.stringify(raw);mem.set(STORAGE_KEY,corrupt);
 const mended=loadExpeditionState()!;assert.equal(mended.world.roaming?.[id]?.awareness,undefined);assert.equal(mended.world.roaming?.[id]?.hp,hp);});
});
test('a mixed thirty-step simulation is deterministic, bounded, and does not overlap actors',()=>{
 const s=room();s.torchFuel=25;foe(s,'giant_rat',2,2);foe(s,'wolf',2,5);foe(s,'giant_snake',8,3);foe(s,'giant_toad',8,7);foe(s,'smuggler',5,10);
 const duplicate=structuredClone(s);
 for(let i=0;i<30;i++){
  for(const a of [s,duplicate]){a.x=5+i%3;a.y=7+i%2;step(a);const coords=a.enemies.map(e=>xy(e).join(','));
   assert.equal(new Set(coords).size,coords.length);assert.ok(a.enemies.every(e=>gridDistance(e,{x:e.roam?.homeX??e.x,y:e.roam?.homeY??e.y})<=6));}
  assert.deepEqual(s.enemies,duplicate.enemies);
 }
 assert.equal(s.rngState,duplicate.rngState);
});
test('a rat calls for actual reinforcement through real combat actions, the second rat never attacks during its fight',()=>{
 const s=room(),a=foe(s,'giant_rat',5,5,'rat-a'),b=foe(s,'giant_rat',5,1,'rat-b');
 a.maxHp=a.hp=200;s.torchFuel=25;let state=moveParty(s,'forward',()=>20).state;assert.equal(state.activeEnemyId,a.id);
 const fullRound=(v:GameState)=>performCombatAction(performCombatAction(v,'havel_guard',()=>1).state,'scribe_trip',()=>1).state;
 state=fullRound(state);
 assert.equal(state.enemies.find(e=>e.id===b.id)?.roam?.aid?.remaining,2);
 assert.ok(state.logs.some(e=>e.text.includes('volá dalšího tvora')));
 state=fullRound(state);assert.equal(state.enemies.find(e=>e.id===b.id)?.roam?.aid?.remaining,1);
 assert.deepEqual(xy(state.enemies.find(e=>e.id===b.id)!),[5,1]);
 state=fullRound(state);assert.equal(gridDistance(state.enemies.find(e=>e.id===b.id)!,{x:5,y:1}),1);
 assert.equal(state.activeEnemyId,a.id);assert.equal(state.enemies.length,2);
});
