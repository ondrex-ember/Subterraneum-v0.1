import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEnemyExploration,ENEMY_ROAM} from './enemyRoaming';
import {createInitialGameState,moveParty,turnParty,interactDungeon} from './engine';
import {type DungeonEnemy,type DungeonTile,type GameState} from './types';
import {syncWorldEnemies,generatedEnemyOrigin,markDefeated} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState,serializeExpedition,STORAGE_KEY} from './saveState';

const md=(a:{x:number;y:number},b:{x:number;y:number})=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const xy=(e:{x:number;y:number})=>[e.x,e.y];
function room():GameState{
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=1;s.x=5;s.y=5;s.dir=0;s.steps=1;s.torchFuel=25;s.containers=[];
 const width=13,height=13;
 s.floors[1]={...s.floors[1],width,height,tiles:Array.from({length:height},(_,y)=>Array.from({length:width},(_,x):DungeonTile=>({kind:x===0||y===0||x===width-1||y===height-1?'wall':'floor'}))),explored:Array.from({length:height},()=>Array(width).fill(false))};
 s.enemies=[];return s;
}
function foe(s:GameState,archetype:'beast'|'humanoid'|'undead',x:number,y:number,id=archetype):DungeonEnemy{
 const initial=createInitialGameState(1465,true).enemies.find(e=>e.dnd.archetype===archetype)!;
 const e={...structuredClone(initial),id,floor:s.floor,x,y};s.enemies.push(e);return e;
}
test('real steps, not turning, wall bumps, blocked chunk loads or combat time, advance the map AI',()=>{
 const s=room(),wolf=foe(s,'beast',5,1);
 s.x=5;s.y=5;s.dir=0;s.torchFuel=25;
 assert.deepEqual(xy(turnParty(s,1).enemies[0]),xy(wolf));
 const moved=moveParty(s,'forward',()=>20);
 assert.equal(moved.moved,true);assert.equal(moved.state.steps,2);assert.deepEqual(xy(moved.state.enemies[0]),[5,2]);
 assert.deepEqual(xy(wolf),[5,1]);assert.equal(moved.state.rngState,s.rngState);
 const blocked=room();foe(blocked,'beast',5,2);blocked.floors[1].tiles[4][5]={kind:'wall'};
 const bump=moveParty(blocked,'forward');
 assert.equal(bump.moved,false);assert.deepEqual(xy(bump.state.enemies[0]),[5,2]);
 blocked.activeEnemyId='beast';assert.equal(advanceEnemyExploration(blocked,'step').moves,0);
});
test('a beast approaches at path distance three, retreats from bright torchlight, and never leaves territory',()=>{
 const dark=room(),a=foe(dark,'beast',5,2);const base=xy(a);const rng=dark.rngState;
 advanceEnemyExploration(dark,'step');assert.deepEqual(xy(a),[5,3]);
 assert.equal(dark.rngState,rng);assert.deepEqual(a.intents,createInitialGameState(1465,true).enemies.find(e=>e.sprite==='wolf')!.intents);
 const light=room();light.torchFuel=ENEMY_ROAM.brightFuel;const b=foe(light,'beast',5,2);
 advanceEnemyExploration(light,'step');assert.equal(md(b,light),4);
 for(let i=0;i<20;i++){dark.x=10;dark.y=10;dark.steps++;advanceEnemyExploration(dark,'step');assert.ok(md(a,{x:base[0],y:base[1]})<=2);}
});
test('beasts do not see through walls, no actor can enter another actor, loot, stairs or a closed gate',()=>{
 const s=room();s.x=5;s.y=5;s.steps=1;
 const a=foe(s,'beast',5,3);
 s.floors[1].tiles[4][5]={kind:'door_locked'};s.floors[1].tiles[4][4]={kind:'wall'};s.floors[1].tiles[4][6]={kind:'wall'};
 advanceEnemyExploration(s,'step');assert.deepEqual(xy(a),[5,3]);
 s.steps=2;s.floors[1].tiles[3][4]={kind:'alcove',loot:{id:'treasure',label:'poklad',items:[],collected:false}};
 s.floors[1].tiles[3][6]={kind:'stairs_up'};s.floors[1].tiles[2][5]={kind:'door_locked'};
 advanceEnemyExploration(s,'step');assert.deepEqual(xy(a),[5,3]);
 const other=foe(s,'humanoid',5,2);s.floors[1].tiles[2][5]={kind:'floor'};
 advanceEnemyExploration(s,'step');assert.notDeepEqual(xy(a),xy(other));
});
test('human has two stable patrol points; real lock noise starts a bounded investigation',()=>{
 const s=room();s.x=9;s.y=9;const e=foe(s,'humanoid',6,6);
 s.steps=2;advanceEnemyExploration(s,'step');const endpoint=xy(e);assert.equal(md(e,{x:6,y:6}),1);
 s.steps=4;advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[6,6]);
 s.steps=6;advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),endpoint);
 const n=room();n.x=5;n.y=5;n.dir=1;n.floors[1].tiles[5][6]={kind:'door_locked',lockDc:20};
 const guard=foe(n,'humanoid',5,2),rat=foe(n,'beast',3,4);
 const oldSteps=n.steps;
 const bad=interactDungeon(n,'force',()=>1);assert.equal(bad.sound,'fail');assert.equal(bad.state.steps,oldSteps);
 const g=bad.state.enemies.find(a=>a.id===guard.id)!;assert.deepEqual(xy(g),[5,3]);assert.equal(g.roam?.investigation?.remaining,2);
 assert.deepEqual(xy(bad.state.enemies.find(a=>a.id===rat.id)!),xy(rat));assert.ok(bad.state.logs.some(l=>l.text.includes('kroky')));
 const ok=interactDungeon(n,'force',()=>20);assert.equal(ok.sound,'door');assert.deepEqual(xy(ok.state.enemies[0]),[5,3]);assert.equal(ok.state.enemies[0].roam?.investigation?.remaining,2);
 const pursuit=bad.state;pursuit.x=7;pursuit.y=5;pursuit.steps++;
 advanceEnemyExploration(pursuit,'step');assert.deepEqual(xy(g),[5,4]);assert.deepEqual(g.roam?.investigation&&[g.roam.investigation.x,g.roam.investigation.y],[5,5]);
});
test('new adjacent attacker starts the existing combat initiative and combat never advances patrols',()=>{
 const s=room();s.x=5;s.y=6;s.dir=0;const wolf=foe(s,'beast',5,3),guard=foe(s,'humanoid',8,8);
 const r=moveParty(s,'forward',()=>20);
 assert.equal(r.state.activeEnemyId,wolf.id);assert.deepEqual(xy(r.state.enemies[0]),[5,4]);assert.ok(r.state.initiative);
 assert.equal(r.state.dir,0);assert.deepEqual(xy(r.state.enemies[1]),xy(guard));
 const snapshot=structuredClone(r.state);advanceEnemyExploration(r.state,'step');assert.deepEqual(r.state,snapshot);
});
test('wraith stays on sanctuary in the light, follows extinguished torch and returns, without changing guardian mark',()=>{
 const s=room(),e=foe(s,'undead',5,2);e.guardian=true;e.guardsObjective='carbunculus';
 advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[5,2]);
 s.torchFuel=0;advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[5,3]);
 s.steps++;advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[5,4]);
 assert.ok(e.guardian);assert.equal(e.guardsObjective,'carbunculus');s.torchFuel=100;
 advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[5,3]);advanceEnemyExploration(s,'step');assert.deepEqual(xy(e),[5,2]);
});
test('generated roamer remembers displaced position through eviction/save/load; dead identities never respawn',()=>{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.x=-96;s.y=-96;
 syncWorldEnemies(s);
 const e=s.enemies.find(a=>a.floor===3&&a.dnd.archetype==='humanoid')??s.enemies.find(a=>a.floor===3)!;
 assert.ok(e);const origin=generatedEnemyOrigin(e.id)!;assert.deepEqual(xy(e),xy(origin));
 s.x=e.x;s.y=e.y+2;s.torchFuel=0;s.steps=2;
 // Select a real adjacent base tile and let the exploration-only simulation move it.
 const directions=[[0,1],[1,0],[0,-1],[-1,0]];
 let moved=false;
 for(const [dx,dy] of directions){s.x=e.x+dx*2;s.y=e.y+dy*2;const before=xy(e);advanceEnemyExploration(s,'step');if(xy(e).join(',')!==before.join(',')){moved=true;break;}}
 assert.ok(moved,'expected a real generated roamer to move');const pos=xy(e),id=e.id;assert.ok(s.world.roaming?.[id]);
 const homeParty={x:s.x,y:s.y};s.x=160;s.y=160;syncWorldEnemies(s);assert.ok(!s.enemies.some(a=>a.id===id));
 s.x=homeParty.x;s.y=homeParty.y;syncWorldEnemies(s);assert.deepEqual(xy(s.enemies.find(a=>a.id===id)!),pos);
 const mem=new Map<string,string>();const previous=(globalThis as any).window;
 (globalThis as any).window={localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}};
 try{
  assert.ok(saveExpeditionState(s));const raw=JSON.parse(serializeExpedition(s));assert.ok(raw.world.roaming[id]);assert.ok(!raw.enemies.some((a:DungeonEnemy)=>a.id===id));
  const loaded=loadExpeditionState()!;assert.ok(loaded);assert.deepEqual(xy(loaded.enemies.find(a=>a.id===id)!),pos);
  const foe=loaded.enemies.find(a=>a.id===id)!;foe.defeated=true;markDefeated(loaded,foe);assert.ok(!loaded.world.roaming?.[id]);
  assert.ok(saveExpeditionState(loaded));assert.ok(!loadExpeditionState()!.enemies.some(a=>a.id===id&&!a.defeated));
  const corrupt=JSON.parse(mem.get(STORAGE_KEY)!);corrupt.world.roaming={[id]:{x:9999,y:9999}};
  const post=generatedEnemyOrigin(id)!;mem.set(STORAGE_KEY,JSON.stringify(corrupt));assert.deepEqual(loadExpeditionState()!.world.roaming?.[id],post);
 }finally{if(previous===undefined)delete (globalThis as any).window;else (globalThis as any).window=previous;}
});
test('static roaming anchor and investigation survive an ordinary v6 save',()=>{
 const s=room(),guard=foe(s,'humanoid',5,2);
 advanceEnemyExploration(s,'lock_noise');assert.ok(guard.roam?.investigation);
 const mem=new Map<string,string>();const previous=(globalThis as any).window;
 (globalThis as any).window={localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}};
 try{
  assert.ok(saveExpeditionState(s));const loaded=loadExpeditionState()!;assert.ok(loaded);
  assert.deepEqual(loaded.enemies[0],guard);
  const a=structuredClone(s),b=structuredClone(loaded);a.steps++;b.steps++;
  advanceEnemyExploration(a,'step');advanceEnemyExploration(b,'step');assert.deepEqual(a.enemies,b.enemies);
 }finally{if(previous===undefined)delete (globalThis as any).window;else (globalThis as any).window=previous;}
});
