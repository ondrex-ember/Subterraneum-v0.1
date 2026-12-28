import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,moveParty,getContextualInteractLabel,interactDungeon,revealAround} from './engine';
import {firePlacementBlocker,fireInReach,fireRemaining,effectiveLight,FIRE_INTERACT_LABEL,nearBuiltFlame,fireKey} from './caveFire';
import {fireActionBlocker,performFireAction} from './caveFireActions';
import {useItem,useBlocker} from './partyActions';
import {generatedAnimalLoot} from './survivalRecipes';
import {chunkForage,forageAt,forageDuration} from './world/caveForage';
import {getTile,patchTile,clearChunkCache} from './world/worldStore';
import {VECTORS,chunkOf} from './world/coords';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {ignitionSource} from './torchSystem';
import {bagCount} from './inventory';
import {buildExpeditionResult,applyLinkedLaunch} from './expeditionResult';
import type {GameState,Direction} from './types';
import {foragePixels} from './forageArt';

function setup(){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.enemies=s.enemies.filter(e=>e.floor!==3);s.bag={wooden_stick:5,dry_moss:1,cave_stone:4,raw_meat:2,flint_steel:1,bread:1};s.torchFuel=0;
 // the camp by the pool is a fire of the game's own; these tests are about the party's fires
 delete s.world.fires;
 for(let y=-15;y<-1;y++)for(let x=2;x<14;x++)for(let d=0;d<4;d++){
  s.x=x;s.y=y;s.dir=d as Direction;
  if(getTile(s,x,y)?.kind==='floor'&&!firePlacementBlocker(s)){revealAround(s,3,x,y);return s;}
 }
 throw new Error('test placement not found');
}
test('focus: place, upgrade, cook and relight persistent fire without consuming RNG or clock',()=>{
 const s=setup();const initial=s.rngState;
 let a=performFireAction(s,'build');assert.notEqual(s,a);assert.equal(s.world.fires,undefined);
 let f=fireInReach(a)!;assert.ok(f);assert.equal(fireRemaining(a,f),60);
 assert.equal(a.bag.wooden_stick,3);assert.equal(a.bag.dry_moss,undefined);assert.equal(a.bag.flint_steel,1);
 assert.ok(effectiveLight(a)>0);assert.equal(getContextualInteractLabel(a),FIRE_INTERACT_LABEL);
 assert.equal(performFireAction(a,'build'),a);assert.equal(performFireAction(a,'cook'),a);
 a=performFireAction(a,'upgrade');f=fireInReach(a)!;assert.equal(f.stage,'hearth');assert.equal(a.bag.cave_stone,undefined);assert.equal(fireRemaining(a,f),60);
 a=performFireAction(a,'cook');f=fireInReach(a)!;assert.equal(fireRemaining(a,f),55);assert.equal(a.bag.raw_meat,1);assert.equal(a.bag.cooked_meat,1);
 assert.equal(a.rngState,initial);assert.equal(a.world.forageClock,s.world.forageClock);assert.equal(a.steps,s.steps);
 a.world.forageClock=60;assert.equal(fireRemaining(a,f),0);assert.equal(effectiveLight(a),0);assert.equal(nearBuiltFlame(a),false);
 assert.equal(performFireAction(a,'cook'),a);a=performFireAction(a,'refuel');assert.equal(fireRemaining(a,fireInReach(a)!),45);
 delete a.bag.flint_steel;assert.equal(ignitionSource(a),'world');assert.equal(nearBuiltFlame(a),true);
});
test('focus: build blockers at water, combat, authored area, missing kindling and ember consumption',()=>{
 let s=setup();const [dx,dy]=VECTORS[s.dir];const x=s.x+dx,y=s.y+dy;
 const water=structuredClone(s);patchTile(water,x,y,{kind:'water'});assert.equal(performFireAction(water,'build'),water);
 const fighting={...s,activeEnemyId:'a'};assert.equal(performFireAction(fighting,'build'),fighting);
 for(const floor of [-1,0,1,2] as const){const fixed={...s,floor};assert.equal(performFireAction(fixed,'build'),fixed);}
 const v1={...s,world:{...s.world,generatorVersion:1}};assert.equal(performFireAction(v1,'build'),v1);
 delete s.bag.flint_steel;assert.ok(fireActionBlocker(s,'build'));
 s.bag.ember_coal=1;const built=performFireAction(s,'build');assert.equal(built.bag.ember_coal,undefined);
 assert.ok(fireInReach(built));assert.equal(s.bag.ember_coal,1);
});
test('focus: wall blocks actual local illumination; persistent fire expires on cave clock',()=>{
 let s=performFireAction(setup(),'build');let f=fireInReach(s)!;
 assert.equal(effectiveLight(s)>0,true);
 patchTile(s,f.x,f.y,{kind:'wall'});assert.equal(effectiveLight(s),0);assert.equal(nearBuiltFlame(s),false);
 patchTile(s,f.x,f.y,{kind:'floor'});
 s.world.forageClock=59;assert.equal(fireRemaining(s,f),1);
 s.world.forageClock=60;assert.equal(fireRemaining(s,f),0);
});
test('focus: food heals living party to floor(80%) only; no waste or forced reduction',()=>{
 let s=setup();s.bag.cooked_meat=3;s.party.player.hp=1;s.party.havel.hp=s.party.havel.maxHp;
 const cap=Math.floor(s.party.player.maxHp*.8);
 let a=useItem(s,'cooked_meat');assert.equal(a.party.player.hp,Math.min(9,cap));assert.equal(a.bag.cooked_meat,2);
 a.party.player.hp=cap-1;a=useItem(a,'bread');assert.equal(a.party.player.hp,cap);assert.equal(a.bag.bread,undefined);
 assert.ok(useBlocker(a,'cooked_meat'));assert.equal(useItem(a,'cooked_meat'),a);
 a.party.player.hp=cap+1;assert.equal(useItem(a,'cooked_meat'),a);
 a.party.player.hp=0;assert.equal(useItem(a,'cooked_meat'),a);assert.equal(useItem(a,'raw_meat'),a);
 a.floor=2;a.bag.bread=1;a.party.player.hp=a.party.player.maxHp-1;assert.equal(useItem(a,'bread').party.player.hp,a.party.player.maxHp);
});
test('focus: animal loot defined exactly, remains local to expedition',()=>{
 assert.deepEqual(generatedAnimalLoot('giant_rat'),[{item:'animal_fat',amount:1},{item:'raw_meat',amount:1},{item:'cave_bone',amount:1},{item:'animal_hide',amount:1}]);
 assert.deepEqual(generatedAnimalLoot('giant_snake'),generatedAnimalLoot('giant_rat').filter(i=>i.item!=='animal_hide'));
 assert.deepEqual(generatedAnimalLoot('giant_toad'),[{item:'raw_meat',amount:1},{item:'cave_bone',amount:1}]);
 assert.ok(generatedAnimalLoot('wolf').every(i=>i.amount===2));assert.deepEqual(generatedAnimalLoot('smuggler'),[]);
 let s=applyLinkedLaunch(createInitialGameState(1465,true),{ticketId:'focus',companionId:'h',metallurgiaRara:false,tools:{}});
 s.bag={raw_meat:1,cooked_meat:1,cave_bone:1,cave_stone:4};s.mode='gameover';s.outcome='returned';const r=buildExpeditionResult(s)!;
 for(const id of ['raw_meat','cooked_meat','cave_bone','cave_stone'] as const){assert.equal(r.carried.bag[id],undefined);assert.equal(r.items?.[id],undefined);}
});
test('focus: stone pile provides four stones, renews after 10–15 steps',()=>{
 let s=setup();s.bag={};
 const n=chunkForage(s,0,-1).find(n=>n.kind==='harvest_stones')!;
 s.x=n.tx;s.y=n.ty;s.dir=0;const res=interactDungeon(s);assert.equal(res.sound,'loot');
 s=res.state;assert.equal(bagCount(s,'cave_stone'),4);const wait=forageDuration(s,n);assert.ok(wait>=10&&wait<=15);s.world.forageClock=wait-1;
 assert.equal(forageAt(s,n.tx,n.ty),undefined);s.world.forageClock=wait;assert.ok(forageAt(s,n.tx,n.ty));
});
test('focus: save reload and chunk meshes distinguish ash, flame and hearth; no per-tick rebuild',()=>{
 const storage=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 const r=new CaveChunkRenderer();
 try{
  let s=performFireAction(setup(),'build');const f=fireInReach(s)!,name='Cave '+chunkOf(f.x)+','+chunkOf(f.y);
  assert.ok(saveExpeditionState(s));clearChunkCache();s=loadExpeditionState()!;assert.equal(fireRemaining(s,fireInReach(s)!),60);
  r.update(s,1);let node=r.root.getObjectByName(name)!;assert.deepEqual(node.userData.focusFires,[{x:f.x,y:f.y,stage:'fire',lit:true}]);
  s.world.forageClock=1;r.update(s,2);assert.equal(r.root.getObjectByName(name),node);
  s=performFireAction(s,'upgrade');r.update(s,3);assert.notEqual(r.root.getObjectByName(name),node);node=r.root.getObjectByName(name)!;assert.equal(node.userData.focusFires[0].stage,'hearth');
  s.world.forageClock=60;r.update(s,4);assert.equal(r.root.getObjectByName(name)!.userData.focusFires[0].lit,false);
  assert.ok(saveExpeditionState(s));s=loadExpeditionState()!;assert.equal(fireRemaining(s,fireInReach(s)!),0);
 }finally{r.dispose();delete (globalThis as any).window;}
});
test('focus: transparent new art',()=>{
 for(const a of ['raw_meat','cooked_meat','cave_bone','cave_stone','harvest_stones','toad_carcass'] as const){
  const n=foragePixels(a).filter((v,i)=>i%4===3&&v>0).length;assert.ok(n>60&&n<900,a);
 }
});
