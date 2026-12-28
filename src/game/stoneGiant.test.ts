import {stoneGiantBlocks} from './stoneGiant';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateChunk} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {makeRoofSampler} from './world/caveAppearance';
import {getTile,syncWorldEnemies,clearChunkCache} from './world/worldStore';
import {createInitialGameState,moveParty,interactDungeon,resolveRealtimeMeleeStrike,resolveRealtimeEnemyStrike,fireSling} from './engine';
import {advanceEnemyExploration,campThreats,provokeStoneGiant,rememberRangedWound} from './enemyRoaming';
import {createRealtimeCombatRuntime,stepRealtimeCombat,getEnemyMobility,syncEnemiesToRuntime} from './realtimeCombat';
import {deriveAudioCues} from './audio/events';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {readFileSync} from 'node:fs';
const rig=new URL('../assets/subterraneum/models/stone_giant.glb',import.meta.url);
function arena(){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=3;s.world.breached=true;s.x=7;s.y=-8;s.dir=0;s.torchFuel=90;
 syncWorldEnemies(s);const g=s.enemies.find(e=>e.sprite==='stone_giant'&&e.id.startsWith('g:0,-1:'))!;
 assert.ok(g);s.enemies=[g];s.x=g.x;s.y=g.y+1;return {s,g};
}
test('first dome spawns a deterministic giant with room for its real 6.6 m size',()=>{
 for(const seed of [0,1,42,1234,1465,2026,999999]){
  const c=generateChunk(seed,2,0,-1),es=chunkEnemies(seed,2,0,-1,c.tiles),g=es.find(e=>e.sprite==='stone_giant')!;
  assert.ok(g,'seed '+seed);assert.deepEqual(es,chunkEnemies(seed,2,0,-1,c.tiles));
  assert.equal(getEnemyMobility(g).radius,.84);
  const roof=makeRoofSampler(seed,(x,y)=>x>=0&&x<16&&y>=-16&&y<0&&c.tiles[(y+16)*16+x].kind!=='wall',2);
  for(const dx of [-2.8,0,2.8])for(const dz of [-2.8,0,2.8])assert.ok(roof((g.x+.5)*3+dx,(g.y+.5)*3+dz)>=7.8);
 }
});
test('neutral giant neither roams nor strikes or threatens camp, and contact is not attack',()=>{
 const {s,g}=arena();for(const t of ['step','shot','smoke','breach_noise','lock_noise'] as const)assert.equal(advanceEnemyExploration(s,t).approaching,undefined);
 assert.ok(!g.roam?.giantProvoked);assert.equal(campThreats(s).length,0);
 const move=moveParty(s,'forward',()=>20);assert.equal(move.moved,false);assert.equal(move.state.activeEnemyId,null);assert.ok(!move.state.enemies[0].roam?.giantProvoked);
 assert.equal(resolveRealtimeEnemyStrike(s,g.id,{blocking:false,perfectParry:false,dodged:false}).state,s);
 const interact=interactDungeon(s,'default',()=>20,undefined,true);assert.ok(!interact.state.enemies[0].roam?.giantProvoked);
 const attack=interactDungeon(s,'default',()=>20);assert.equal(attack.state.activeEnemyId,g.id);assert.ok(attack.state.enemies[0].roam?.giantProvoked);
});
test('realtime melee miss provokes exactly once and only then wakes and strikes, without moving',()=>{
 const {s,g}=arena(),rt=createRealtimeCombatRuntime(s);let strikes=0,windups=0;
 const callbacks={onGiantWindup:()=>windups++,onPlayerSwingImpact:()=>{},onEnemyStrikeImpact:()=>strikes++,onEnemyBleed:()=>{},onConditionExpire:()=>{},onEnemyFled:()=>{},onEnemyTileMoved:()=>{},onDeathSaveTick:()=>{}};
 const step=(state:typeof s,n:number)=>{for(let i=0;i<n;i++)stepRealtimeCombat(rt,state,g.x+.5,g.y+1.6,-Math.PI/2,.05,()=>true,callbacks);};
 step(s,120);assert.equal(strikes,0);assert.equal(windups,0);assert.equal(rt.combatActive,false);
 const t={enemyId:g.id,distance:1.1,flanking:false,enemyWindingUp:false};
 const result=resolveRealtimeMeleeStrike(s,'slash',.5,[t],()=>1);
 assert.ok(result.state.enemies[0].roam?.giantProvoked);assert.equal(result.hits[0].hit,false);
 const cues=deriveAudioCues(s,result.state,{kind:'realtime_combat',sub:'player_swing',result:'miss',enemyId:g.id});
 assert.equal(cues.filter(c=>c.id==='giantWake').length,1);
 syncEnemiesToRuntime(rt,result.state);step(result.state,32);assert.equal(strikes,0);step(result.state,100);assert.ok(strikes>0);assert.ok(windups>=strikes&&windups<=strikes+1);
 const a=rt.enemies.get(g.id)!;assert.deepEqual([a.wx,a.wz],[g.x+.5,g.y+.5]);
});
test('provocation and wounds survive a generated save, unload and return',()=>{
 const {s,g}=arena(),mem=new Map<string,string>();
 (globalThis as any).window={localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}};
 try{assert.ok(provokeStoneGiant(s,g));g.hp=31;rememberRangedWound(s,g);
 assert.ok(saveExpeditionState(s));clearChunkCache();const restored=loadExpeditionState()!;assert.ok(restored);
 const found=restored.enemies.find(e=>e.id===g.id)!;assert.ok(found.roam?.giantProvoked);assert.equal(found.hp,31);
 }finally{delete (globalThis as any).window;}
});
test('authored GLB contains the dedicated animation clips',()=>{
 const b=readFileSync(rig),json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 for(const name of ['Idle','Wake','Attack','Move','Hit','Retreat','Death'])assert.ok(json.animations.some((a:{name:string})=>a.name===name),name);
});

test('the big body cannot be walked or dodged through, but allows escape from overlapping saves',()=>{
 const {s,g}=arena();const x=g.x+.5,y=g.y+.5;
 assert.ok(stoneGiantBlocks([g],3,x,y+1.5,x,y+.5,.18));
 assert.ok(stoneGiantBlocks([g],3,x,y+1.5,x,y-1.5,.18));
 assert.ok(!stoneGiantBlocks([g],3,x,y,x,y+.1,.18));
 assert.ok(!stoneGiantBlocks([g],3,x+1.8,y+1.8,x+1.8,y-1.8,.18));
});
test('a missed sling shot is deliberate provocation without approach',()=>{
 const {s,g}=arena();s.y=g.y+3;s.dir=0;s.bag.sling=1;s.bag.cave_stone=2;
 const shot=fireSling(s,()=>1,undefined,true);assert.equal(shot.outcome,'miss');
 const foe=shot.state.enemies.find(e=>e.id===g.id)!;assert.ok(foe.roam?.giantProvoked);assert.equal(foe.hp,g.hp);
 assert.equal(deriveAudioCues(s,shot.state,{kind:'sling',result:'miss',target:shot.target!}).filter(c=>c.id==='giantWake').length,1);
});
