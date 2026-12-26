import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty,performCombatAction,takeAllContainerItems,relightTorch} from './engine';
import {craftSurvival,survivalRecipeBlocker} from './partyActions';
import {bagCount,bagPlacesUsed} from './inventory';
import {generatedAnimalLoot,SURVIVAL_RECIPES} from './survivalRecipes';
import {generateChunk} from './world/generateChunk';
import {forageAnchors,chunkForage,forageAt} from './world/caveForage';
import {syncWorldEnemies,worldLootClaims,clearChunkCache,getTile,patchTile} from './world/worldStore';
import {chunkEnemies} from './world/populate';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {buildExpeditionResult,applyLinkedLaunch} from './expeditionResult';
import {foragePixels} from './forageArt';
import {readFileSync} from 'node:fs';
import {VECTORS,CHUNK,tileIndex,caveChunk} from './world/coords';
import type {GameState,Direction,DungeonEnemy} from './types';
const seed=1465;
function setup(){
 const s=createInitialGameState(seed,true);s.mode='playing';s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.enemies=s.enemies.filter(e=>e.floor!==3);return s;
}
test('all three first exits have reachable starter ingredients across 500 seeds; stable placement, untouched v1 and fixed cave',()=>{
 for(let z=0;z<500;z++)for(const [cx,cy,entry] of [[0,-1,tileIndex(8,15)],[2,0,tileIndex(0,8)],[1,2,tileIndex(8,0)]]){
  const c=generateChunk(z,2,cx,cy),a=forageAnchors(z,2,cx,cy,c.tiles);
  assert.equal(a.length,5);assert.deepEqual(a,forageAnchors(z,2,cx,cy,c.tiles));
  assert.deepEqual(a.map(n=>n.item).sort(),['cave_mushroom','cave_root','cave_stone','dry_moss','pine_resin']);
  const q=[entry],d=new Int16Array(CHUNK*CHUNK).fill(-1);d[entry]=0;
  for(let i=0;i<q.length;i++){const j=q[i],x=j%CHUNK,y=j/CHUNK|0;for(const [dx,dy] of VECTORS){const nx=x+dx,ny=y+dy;if(nx<0||nx>=CHUNK||ny<0||ny>=CHUNK)continue;const k=tileIndex(nx,ny);if(d[k]<0&&!['wall','fixture'].includes(c.tiles[k].kind)){d[k]=d[j]+1;q.push(k);}}}
  for(const n of a){assert.ok(d[n.index]>=0&&d[n.index]<=12,`seed ${z}, distance ${d[n.index]}`);assert.equal(c.tiles[n.index].kind,'floor');assert.equal(c.tiles[n.index].loot,undefined);}
 }
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  const c=generateChunk(seed,2,x,y),a=forageAnchors(seed,2,x,y,c.tiles);
  assert.equal(forageAnchors(seed,1,x,y,c.tiles).length,0);
  assert.ok(a.length<=5);assert.equal(new Set(a.map(n=>n.index)).size,a.length);
  if(caveChunk(x,y))assert.deepEqual(a,[]);
 }
});
test('use the production F action on roots/moss/resin; one-time collection, no XP/cap/RNG, craft then relight',()=>{
 let s=setup();s.bag={flint_steel:1};s.torchFuel=0;const sites=chunkForage(s,0,-1);
 const rng=s.rngState,xp=s.party.player.xp,steps=s.steps;
 for(const n of sites){
  const d=VECTORS.findIndex(([dx,dy])=>getTile(s,n.tx-dx,n.ty-dy)?.kind==='floor');
  if(d>=0){s.x=n.tx-VECTORS[d][0];s.y=n.ty-VECTORS[d][1];s.dir=d as Direction;}
  else{s.x=n.tx;s.y=n.ty;}
  assert.equal(getContextualInteractLabel(s),n.label);
  const next=interactDungeon(s);assert.equal(next.sound,'loot');
  assert.equal(bagCount(next.state,n.item),n.amount);s=next.state;
  assert.equal(forageAt(s,n.tx,n.ty),undefined);assert.equal(forageAt({...s,floor:2},n.tx,n.ty),undefined);
  assert.equal(s.rngState,rng);assert.equal(s.party.player.xp,xp);assert.equal(s.steps,steps);assert.equal(worldLootClaims(s),0);
 }
 s=craftSurvival(s,'stick');assert.equal(s.bag.cave_root,undefined);assert.equal(s.bag.wooden_stick,1);
 s=craftSurvival(s,'resin_torch');assert.deepEqual(s.bag,{flint_steel:1,torch_resin:1,cave_stone:4,cave_mushroom:2});s=relightTorch(s);
 assert.equal(s.torchFuel,100);assert.deepEqual(s.bag,{flint_steel:1,cave_stone:4,cave_mushroom:2});
 for(const n of sites)assert.equal(forageAt(s,n.tx,n.ty),undefined);
});
test('full bag leaves resource, safe crafting at capacity, no duplicate or combat effect',()=>{
 const s=setup(),n=chunkForage(s,0,-1)[0];s.x=n.tx;s.y=n.ty;s.bag={bread:60};
 const result=interactDungeon(s);assert.equal(result.sound,'fail');assert.ok(forageAt(result.state,n.tx,n.ty));assert.deepEqual(result.state.bag,s.bag);
 s.bag={bread:55,cave_root:2};assert.equal(bagPlacesUsed(s),12);
 assert.ok(survivalRecipeBlocker(s,'stick'));assert.equal(craftSurvival(s,'stick'),s);
 s.bag.cave_root=1;assert.equal(survivalRecipeBlocker(s,'stick'),null);
 const made=craftSurvival(s,'stick');assert.equal(bagPlacesUsed(made),12);assert.equal(made.bag.wooden_stick,1);assert.equal(made.bag.cave_root,undefined);
 const fight={...s,activeEnemyId:'a'};assert.equal(craftSurvival(fight,'stick'),fight);assert.equal(interactDungeon(fight).state,fight);
 for(const floor of [-1,0,1,2] as const){const fixed={...s,floor};assert.equal(craftSurvival(fixed,'stick'),fixed);}
 const v1={...s,world:{...s.world,generatorVersion:1}};assert.equal(craftSurvival(v1,'stick'),v1);
});
test('fat recipe works and local ingredients do not enter linked result',()=>{
 let s=applyLinkedLaunch(createInitialGameState(seed,true),{ticketId:'victus',companionId:'h',metallurgiaRara:false,tools:{}});
 s.mode='playing';s.floor=3;s.world.breached=true;s.bag={...s.bag,cave_root:1,dry_moss:1,animal_fat:2,pine_resin:1};
 const old=bagCount(s,'torch_tallow');s=craftSurvival(s,'stick');s=craftSurvival(s,'tallow');s=craftSurvival(s,'tallow_torch');
 assert.equal(bagCount(s,'torch_tallow'),old+1);assert.equal(s.bag.animal_fat,1);assert.equal(s.bag.pine_resin,1);assert.equal(s.bag.tallow,undefined);
 s.mode='gameover';s.outcome='returned';const result=buildExpeditionResult(s)!;
 assert.equal(result.items?.torch_resin,undefined);assert.equal(result.items?.torch_tallow,undefined);assert.equal(result.items?.animal_fat,undefined);assert.equal(result.carried.bag.pine_resin,undefined);
});
test('real fat loot from killed beasts, including old active save without loot; toad leaves meat and bone',()=>{
 const seen=new Map<string,DungeonEnemy>();
 for(let cy=-3;cy<=3;cy++)for(let cx=-3;cx<=3;cx++)for(const e of chunkEnemies(seed,2,cx,cy,generateChunk(seed,2,cx,cy).tiles))if(['giant_rat','giant_snake','giant_toad','wolf'].includes(e.sprite))seen.set(e.sprite,e);
 assert.equal(seen.size,4);
 for(const e of seen.values()){
  const s=setup();s.x=e.x;s.y=e.y+1;s.dir=0;syncWorldEnemies(s);
  // Preserve the old saved, active enemy's empty loot definition intentionally.
  const foe=s.enemies.find(a=>a.id===e.id)!;foe.hp=1;foe.loot=[];
  const engaged=moveParty(s,'forward',d=>d).state;assert.equal(engaged.activeEnemyId,e.id);
  const dead=performCombatAction(engaged,'havel_strike',d=>d).state;assert.ok(dead.world.defeated.includes(e.id));
  const fat=generatedAnimalLoot(e.sprite),box=dead.containers.find(c=>c.sourceEnemyId===e.id);
  assert.equal(dead.grose,engaged.grose);assert.deepEqual(dead.bag,engaged.bag);
  if(fat.length){assert.ok(box);assert.equal(box.kind,'corpse');assert.equal(box.corpseSprite,e.sprite);assert.deepEqual(box.items.map(({item,amount})=>({item,amount})),fat);const opened=interactDungeon(dead).state;assert.equal(opened.activeContainerId,box.id);const picked=takeAllContainerItems(opened,box.id).state;assert.equal(bagCount(picked,'animal_fat'),fat.find(i=>i.item==='animal_fat')?.amount??0);assert.equal(takeAllContainerItems(picked,box.id).state,picked);}
  else assert.equal(box,undefined);
  if(e.sprite!=='wolf')assert.equal(dead.party.player.xp,engaged.party.player.xp);
 }
});
test('sparse depletion survives old-save roundtrip, unload/reload and renderer hides harvested node only',()=>{
 const storage=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 const r=new CaveChunkRenderer();
 try{
  let s=setup();const n=chunkForage(s,0,-1)[0];s.x=n.tx;s.y=n.ty;
  assert.ok(saveExpeditionState(s));s=loadExpeditionState()!;assert.ok(forageAt(s,n.tx,n.ty));
  r.update(s,1);const before=r.root.getObjectByName('Cave 0,-1')!.userData.forage;assert.equal(before.length,5);
  const snapshot=s.rngState;
  patchTile(s,n.tx,n.ty,{forageTaken:true});r.update(s,2);
  assert.equal(r.root.getObjectByName('Cave 0,-1')!.userData.forage.length,4);
  assert.equal(s.rngState,snapshot);assert.ok(saveExpeditionState(s));clearChunkCache();
  const restored=loadExpeditionState()!;assert.equal(forageAt(restored,n.tx,n.ty),undefined);assert.equal(chunkForage(restored,0,-1).length,5);assert.equal(worldLootClaims(restored),0);
  restored.x=100;restored.y=100;r.update(restored,4);restored.x=n.tx;restored.y=n.ty;r.update(restored,5);
  assert.equal(r.root.getObjectByName('Cave 0,-1')!.userData.forage.length,4);
 }finally{r.dispose();delete (globalThis as any).window;}
});
test('six transparent icons, descriptions and recipes use original pixel art',()=>{
 for(const kind of ['cave_root','wooden_stick','dry_moss','pine_resin','animal_fat','tallow'] as const){
  const p=foragePixels(kind);assert.equal(p.length,4096);const solid=p.filter((a,i)=>i%4===3&&a>0).length;assert.ok(solid>50&&solid<900);
  const b=readFileSync(new URL('../assets/subterraneum/interface/'+kind.replaceAll('_','-')+'.png',import.meta.url));
  assert.equal(b.readUInt32BE(16),64);assert.equal(b.readUInt32BE(20),64);assert.equal(b[25],6);
 }
 assert.equal(SURVIVAL_RECIPES.resin_torch.result.item,'torch_resin');assert.equal(SURVIVAL_RECIPES.tallow_torch.result.item,'torch_tallow');
});
