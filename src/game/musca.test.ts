import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,syncRealtimeEnemyTile} from './engine';
import {createEnemyPreset,speciesOf} from './enemyCatalog';
import {createRealtimeCombatRuntime,stepRealtimeCombat,findMeleeTargets,selectFocusedEnemy,getEnemyMobility} from './realtimeCombat';
import {muscaTarget,enterMusca,endMusca,muscaSight,MUSCA_SECONDS} from './musca';
import {installMuscaSpawns,MUSCA_TEST_SPAWNS} from './dungeonData';
import {generateChunk} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {generatedEnemyOrigin,syncWorldEnemies} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState,STORAGE_KEY} from './saveState';
import {isFreeTileWalkable} from './freeLook';
const open=()=>true;
function scenario(){
 const s=createInitialGameState(1465,true);s.floor=2;s.x=3;s.y=3;s.dir=1;s.calm=50;
 const fly=createEnemyPreset('giant_fly',2,6,3,'test');
 s.enemies=[fly];const rt=createRealtimeCombatRuntime(s);return {s,fly,rt,p:{x:3.5,y:3.5,yaw:0}};
}
const noop=()=>{};
function tick(s:ReturnType<typeof scenario>['s'],rt:ReturnType<typeof scenario>['rt'],x:number,y:number,strike:()=>void=noop){
 return stepRealtimeCombat(rt,s,x,y,0,.06,open,{onPlayerSwingImpact:noop,onEnemyStrikeImpact:strike,onEnemyBleed:noop,onConditionExpire:noop,onEnemyFled:noop,onEnemyTileMoved:noop,onDeathSaveTick:noop});
}
test('Musca accepts exactly three continuous tiles in front when unaware; rejects distance, back and walls',()=>{
 const {s,fly,rt,p}=scenario();const target=muscaTarget(s,rt,p,(x,y)=>isFreeTileWalkable(s,x,y));
 assert.ok('id' in target&&target.id===fly.id);
 assert.ok('why' in muscaTarget(s,rt,{...p,x:p.x-.01},open));
 assert.ok('why' in muscaTarget(s,rt,{...p,yaw:Math.PI},open));
 assert.ok('why' in muscaTarget(s,rt,{...p,pitch:1.2},open));
 assert.ok('why' in muscaTarget(s,rt,p,(x,y)=>x!==5));
 assert.equal(muscaSight(2,1.5,1.5,2.5,2.5,(x,y)=>!(x===2&&y===1||x===1&&y===2)),false);
});
test('Musca rejects any aggro, lure, alerted target, dead target or insufficient Calm',()=>{
 const {s,fly,rt,p}=scenario(),a=rt.enemies.get(fly.id)!;
 a.aiState='chase';assert.ok('why' in muscaTarget(s,rt,p,open));a.aiState='idle';
 a.lure={x:3,y:3,left:3};assert.ok('why' in muscaTarget(s,rt,p,open));delete a.lure;
 fly.roam={homeX:6,homeY:3,awareness:{level:'suspicious',warning:1,lost:0,facing:1}};
 assert.ok('why' in muscaTarget(s,rt,p,open));delete fly.roam;
 s.calm=11;assert.ok('why' in muscaTarget(s,rt,p,open));assert.equal(enterMusca(s,fly.id),s);
 s.calm=50;fly.hp=0;assert.ok('why' in muscaTarget(s,rt,p,open));assert.equal(enterMusca(s,fly.id),s);
});
test('entry pays once, keeps the party and creature alive, release does not refund Calm',()=>{
 const {s,fly}=scenario();const t=enterMusca(s,fly.id);
 assert.notEqual(t,s);assert.equal(t.calm,38);assert.equal(t.x,s.x);assert.equal(t.y,s.y);
 assert.equal(t.enemies[0].hp,fly.hp);assert.equal(endMusca(t,false).calm,38);assert.equal(MUSCA_SECONDS,30);
});
test('fly reacts in combat and possessed actor cannot attack, orbit, or be selected',()=>{
 const {s,fly,rt}=scenario();const a=rt.enemies.get(fly.id)!;
 let hits=0;for(let i=0;i<100;i++)tick(s,rt,6.5,2.85,()=>hits++);
 assert.ok(hits>0,'fly actually attacked in realtime');
 assert.ok(getEnemyMobility(fly).moveSpeed>1.8);
 rt.possessedEnemyId=fly.id;a.aiState='idle';hits=0;const pos=[a.wx,a.wz];
 for(let i=0;i<100;i++)tick(s,rt,6.5,2.85,()=>hits++);
 assert.equal(hits,0);assert.deepEqual([a.wx,a.wz],pos);assert.equal(rt.combatActive,false);
 assert.equal(selectFocusedEnemy(s,rt,5.5,3.5,0,open),null);
 assert.deepEqual(findMeleeTargets(s,rt,5.5,3.5,0,'slash',1,open),[]);
});
test('catalog, two crypt slots, old-save migration, death permanence',()=>{
 const s=createInitialGameState(1465,true);
 assert.equal(speciesOf('giant_fly').sprite,'giant_fly');
 const ids=s.enemies.filter(e=>e.sprite==='giant_fly'&&e.floor===2);
 assert.equal(ids.length,MUSCA_TEST_SPAWNS.length);
 for(const e of ids){assert.equal(s.floors[2].tiles[e.y][e.x].kind,'floor');assert.equal(e.maxHp,10);}
 s.enemies=s.enemies.filter(e=>e.sprite!=='giant_fly');installMuscaSpawns(s);installMuscaSpawns(s);
 const f=s.enemies.filter(e=>e.sprite==='giant_fly');assert.equal(f.length,2);
 f[0].defeated=true;installMuscaSpawns(s);assert.equal(s.enemies.filter(e=>e.sprite==='giant_fly').length,2);
});
test('authored Prulom fly has stable generated identity and persistent legal relocation',()=>{
 const s=createInitialGameState(1465,true);
 s.floor=3;s.x=7;s.y=26;s.world.breached=true;syncWorldEnemies(s);
 const e=s.enemies.find(e=>e.sprite==='giant_fly'&&e.floor===3);
 assert.ok(e);assert.ok(generatedEnemyOrigin(e.id));
 const c=generateChunk(s.seed,2,0,1);const generated=chunkEnemies(s.seed,2,0,1,c.tiles);
 assert.deepEqual(generated,chunkEnemies(s.seed,2,0,1,c.tiles));
 const nx=e.x-1,ny=e.y;
 const next=syncRealtimeEnemyTile(s,e.id,nx,ny);
 assert.equal(next.world.roaming?.[e.id]?.x,nx);
});
test('the local test start can cast without crossing the flooded tile',()=>{
 const s=createInitialGameState(1465,true);s.floor=2;s.x=3;s.y=1;s.dir=1;s.calm=100;
 const rt=createRealtimeCombatRuntime(s),p={x:3.5,y:1.5,yaw:0};
 assert.ok('id' in muscaTarget(s,rt,p,(x,y)=>isFreeTileWalkable(s,x,y)));
});

test('generated fly relocation and HP survive a normal save and load beyond ground creature territory',()=>{
 const s=createInitialGameState(1465,true);s.floor=3;s.x=7;s.y=26;s.world.breached=true;syncWorldEnemies(s);
 const e=s.enemies.find(e=>e.sprite==='giant_fly'&&e.floor===3)!;
 const origin=generatedEnemyOrigin(e.id)!;
 e.hp=7;
 const next=syncRealtimeEnemyTile(s,e.id,origin.x,origin.y-7);
 const mem=new Map<string,string>(),old=(globalThis as any).window;
 (globalThis as any).window={localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}};
 try{
  assert.ok(saveExpeditionState(next));assert.ok(mem.get(STORAGE_KEY));
  const loaded=loadExpeditionState()!;assert.ok(loaded);
  assert.equal(loaded.world.roaming?.[e.id]?.y,origin.y-7);
  assert.equal(loaded.enemies.find(x=>x.id===e.id)?.hp,7);
 }finally{if(old===undefined)delete (globalThis as any).window;else (globalThis as any).window=old;}
});
