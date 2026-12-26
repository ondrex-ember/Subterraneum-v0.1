import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInitialGameState,moveParty,extinguishTorch,relightTorch,canRelight,interactDungeon,getContextualInteractLabel,performCombatAction} from './engine';
import {torchAppearance} from './torchAppearance';
import {TORCH_PROFILES,burnTorch,estimatedTorchSteps,torchCount,torchBlocker,ignitionSource,nearWorldFlame,canUseTacticalFire,type TorchItemId} from './torchSystem';
import {craftSurvival,craftTorch,setQuickSlot,useItem} from './partyActions';
import {bagCount,bagPlacesUsed} from './inventory';
import {chunkForage,forageAt,forageGrowth,FORAGE_RENEWAL} from './world/caveForage';
import {getTile,patchTile,clearChunkCache} from './world/worldStore';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {saveExpeditionState,loadExpeditionState,STORAGE_KEY,serializeExpedition} from './saveState';
import {applyLinkedLaunch,buildExpeditionResult} from './expeditionResult';
import {derivePresentationEvent} from './presentationEvents';
import {deriveAudioCues} from './audio/events';
import {foragePixels} from './forageArt';
import type {GameState,Direction} from './types';
import {VECTORS} from './world/coords';

const fresh=()=>createInitialGameState(1465,true);
function cave():GameState{const s=fresh();s.floor=3;s.world.breached=true;s.x=8;s.y=-2;s.dir=0;s.activeEnemyId=null;return s;}
function fakeStorage(fn:(store:Map<string,string>)=>void){
 const store=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}};
 try{fn(store);}finally{delete (globalThis as any).window;}
}
test('all four complete torches burn exactly their advertised number of standard steps',()=>{
 for(const id of Object.keys(TORCH_PROFILES) as TorchItemId[]){
  let s=fresh();s.enemies=[];s.torchKind=id;s.torchFuel=100;s.calm=100;
  const n=TORCH_PROFILES[id].steps;assert.ok(n>=100);assert.equal(estimatedTorchSteps(s),n);
  for(let i=0;i<n;i++){
   const r=moveParty(s,i%2===0?'forward':'backward');assert.equal(r.moved,true);s=r.state;
   if(i<n-1)assert.ok(s.torchFuel>0);
  }
  assert.equal(s.torchFuel,0);assert.equal(s.steps,n);assert.equal(estimatedTorchSteps(s),0);
 }
});
test('extinguish, travel in real darkness, reload and relight exactly the preserved fuel without any bonus or item',()=>{
 fakeStorage(()=>{
  const s=fresh();s.torchKind='torch_tallow';s.torchFuel=57.3;s.calm=40;
  const dark=extinguishTorch(s);assert.equal(dark.torchFuel,0);assert.equal(dark.torchReserve,57.3);assert.equal(dark.calm,40);assert.deepEqual(dark.bag,s.bag);
  assert.equal(derivePresentationEvent(s,dark)?.title,'Louč zhasnuta');
  const moved=moveParty(dark,'forward').state;assert.equal(moved.torchReserve,57.3);assert.equal(moved.torchFuel,0);assert.ok(moved.calm<dark.calm);
  assert.ok(saveExpeditionState(moved));const loaded=loadExpeditionState()!;assert.equal(loaded.torchKind,'torch_tallow');assert.equal(loaded.torchReserve,57.3);
  const lit=relightTorch(loaded);assert.equal(lit.torchFuel,57.3);assert.equal(lit.torchReserve,undefined);assert.equal(lit.calm,loaded.calm);assert.deepEqual(lit.bag,loaded.bag);
  assert.deepEqual(deriveAudioCues(loaded,lit,{kind:'torch'}).map(x=>x.id),['torchIgniteClose']);
  assert.equal(extinguishTorch(lit).torchReserve,57.3);
 });
});
test('starter igniter is reusable, old Victus migration preserves fuel, missing source blocks and actual campfire permits ignition',()=>{
 fakeStorage(store=>{
  const legacy=fresh();delete legacy.torchKind;delete legacy.bag.flint_steel;legacy.torchFuel=22;
  store.set(STORAGE_KEY,serializeExpedition(legacy));const migrated=loadExpeditionState()!;
  assert.equal(bagCount(migrated,'flint_steel'),1);assert.equal(migrated.torchFuel,22);assert.equal(migrated.torchKind,'torch_resin');
  assert.equal(bagPlacesUsed(migrated),bagPlacesUsed(legacy));assert.ok(saveExpeditionState(migrated));
  assert.equal(bagCount(loadExpeditionState()!,'flint_steel'),1);
 });
 const dark=cave();dark.bag={torch_simple:1};dark.torchFuel=0;assert.equal(ignitionSource(dark),undefined);assert.match(torchBlocker(dark)!,/křesadlo/);
 assert.equal(relightTorch(dark),dark);assert.equal(canUseTacticalFire(dark),false);
 dark.x=6;dark.y=24;assert.equal(nearWorldFlame(dark),true);assert.equal(ignitionSource(dark),'world');const lit=relightTorch(dark);assert.equal(lit.torchKind,'torch_simple');assert.equal(lit.torchFuel,100);
 dark.x=8;dark.y=-2;dark.bag.ember_coal=1;assert.equal(ignitionSource(dark),'ember');assert.equal(bagCount(relightTorch(dark),'ember_coal'),0);
 dark.bag.flint_steel=1;const next=relightTorch(dark);assert.equal(bagCount(next,'flint_steel'),1);assert.equal(bagCount(next,'ember_coal'),1);
});
test('explicit inventory selects the exact torch kind, generic T prefers a saved torch then largest supply',()=>{
 let s=cave();s.bag={flint_steel:1,torch_resin:1,torch_ember:1,torch_tallow:1,torch_simple:1};s.torchFuel=0;
 const t=useItem(s,'torch_tallow');assert.equal(t.torchKind,'torch_tallow');assert.equal(torchCount(t),3);
 const banked=extinguishTorch(t);assert.equal(relightTorch(banked).torchKind,'torch_tallow');assert.equal(torchCount(relightTorch(banked)),3);
 assert.equal(relightTorch(s).torchKind,'torch_ember');
 s=setQuickSlot(s,0,'torch_resin');s=setQuickSlot(s,1,'torch_tallow');assert.equal(s.quick.filter(x=>x?.startsWith('torch_')).length,1);assert.ok(s.quick.includes('torch_tallow'));
});
test('the chosen new torch on the belt costs the Scribe action, relight in combat preserves banked fuel',()=>{
 let s=fresh();s.bag.torch_tallow=1;s.torchFuel=0;s=setQuickSlot(s,0,'torch_tallow');
 Object.assign(s,{x:3,y:4,dir:0});let fight=moveParty(s,'forward',()=>10).state;
 const lit=performCombatAction(fight,'player_torch',()=>10).state;assert.equal(lit.torchKind,'torch_tallow');assert.equal(lit.torchFuel,100);assert.equal(lit.actedThisRound.player,true);assert.equal(bagCount(lit,'torch_tallow'),0);
 s=fresh();s.torchFuel=40;s.torchKind='torch_ember';s=setQuickSlot(s,0,'torch_resin');s=extinguishTorch(s);
 Object.assign(s,{x:3,y:4,dir:0});fight=moveParty(s,'forward',()=>10).state;
 const restarted=performCombatAction(fight,'player_torch',()=>10).state;assert.equal(restarted.torchFuel,40);assert.equal(restarted.torchKind,'torch_ember');assert.equal(restarted.calm,fight.calm);assert.equal(bagCount(restarted,'torch_resin'),bagCount(fight,'torch_resin'));
});
test('three cave recipes and guardian recipe produce distinct IDs, no new light items in Scriptorium-linked results',()=>{
 const s=cave();s.bag={wooden_stick:3,dry_moss:3,pine_resin:1,tallow:1,ember_coal:1,charred_wood:1,flint_steel:1};
 let t=craftSurvival(s,'simple_torch');t=craftSurvival(t,'tallow_torch');t=craftSurvival(t,'resin_torch');t=craftTorch(t);
 for(const id of Object.keys(TORCH_PROFILES) as TorchItemId[])assert.equal(bagCount(t,id),1);
 assert.equal(torchCount(t),4);assert.equal(bagCount(t,'flint_steel'),1);
 const linked=applyLinkedLaunch(fresh(),{ticketId:'lumen',companionId:'h',metallurgiaRara:false,tools:{}});
 linked.bag={...linked.bag,torch_simple:1,torch_tallow:1,torch_ember:1};linked.mode='gameover';linked.outcome='returned';const result=buildExpeditionResult(linked)!;
 for(const id of ['torch_simple','torch_tallow','torch_ember','flint_steel'] as const){assert.equal(result.items?.[id],undefined);assert.equal(result.carried.bag[id],undefined);}
});
test('fuel profiles visibly alter full light while darkness remains truly unlit',()=>{
 const basic=torchAppearance(100,false,true,'torch_simple'),resin=torchAppearance(100,false,true,'torch_resin'),tallow=torchAppearance(100,false,true,'torch_tallow'),ember=torchAppearance(100,false,true,'torch_ember');
 assert.ok(basic.range<tallow.range&&tallow.range<resin.range&&resin.range<ember.range);
 assert.ok(basic.light<tallow.light&&tallow.light<resin.light);
 assert.equal(torchAppearance(0,false,true,'torch_ember').light,0);
 assert.equal(torchAppearance(0,false,true,'torch_ember').range,0);
});
test('renewal is deterministic, half-grown is visible but not collectible; full harvest restarts cooldown',()=>{
 fakeStorage(()=>{
  let s=cave();s.bag={flint_steel:1};s.enemies=[];const a=chunkForage(s,0,-1).find(n=>n.kind==='harvest_root')!;
  s.x=a.tx;s.y=a.ty;const d=VECTORS.findIndex(([dx,dy])=>getTile(s,a.tx+dx,a.ty+dy)?.kind==='wall');s.dir=Math.max(0,d) as Direction;
  const r=new CaveChunkRenderer();
  try{
   s=interactDungeon(s).state;assert.equal(bagCount(s,'cave_root'),1);assert.equal(forageAt(s,a.tx,a.ty),undefined);
   const patch=getTile(s,a.tx,a.ty)!;assert.equal(patch.forageReadyAt,120);assert.equal(forageGrowth(s,a.kind,patch),0);
   r.update(s,0);const node=()=>r.root.getObjectByName('Cave 0,-1')!.userData.forage.find((f:any)=>f.kind===a.kind);
   assert.equal(node(),undefined);
   s.world.forageClock=60;r.update(s,1);assert.equal(node().growth,.45);assert.equal(forageAt(s,a.tx,a.ty),undefined);
   for(let i=61;i<65;i++){s.world.forageClock=i;r.update(s,i);} // neighboring chunks may finish streaming
   s.world.forageClock=119;assert.equal(forageAt(s,a.tx,a.ty),undefined);
   assert.ok(saveExpeditionState(s));clearChunkCache();s=loadExpeditionState()!;
   assert.equal(s.world.forageClock,119);assert.equal(forageAt(s,a.tx,a.ty),undefined);
   s.world.forageClock=120;r.update(s,2);assert.equal(node().growth,1);assert.ok(forageAt(s,a.tx,a.ty));
   s.enemies=[];s=interactDungeon(s).state;assert.equal(bagCount(s,'cave_root'),2);
   assert.equal(getTile(s,a.tx,a.ty)?.forageReadyAt,240);assert.equal(forageAt(s,a.tx,a.ty),undefined);
  }finally{r.dispose();}
 });
});
test('clock advances only on a real cave move, legacy depleted nodes grow, other biomes use agreed rates',()=>{
 const s=cave(),a=chunkForage(s,0,-1)[0];assert.equal(s.world.forageClock,undefined);
 patchTile(s,a.tx,a.ty,{forageTaken:true});assert.equal(forageGrowth(s,a.kind,getTile(s,a.tx,a.ty)),0);
 assert.deepEqual(FORAGE_RENEWAL,{harvest_root:120,dry_moss:180,resin_root:200,harvest_mushrooms:96});
 const fixed=fresh();assert.equal(moveParty(fixed,'forward').state.world.forageClock,undefined);
 const walk=cave();walk.x=7;walk.y=26;walk.dir=0;const moved=moveParty(walk,'forward');assert.equal(moved.moved,true);assert.equal(moved.state.world.forageClock,1);
});
test('new torch and flint icons have transparent original 64px artwork',()=>{
 for(const id of ['torch_simple','torch_tallow','torch_ember','flint_steel'] as const){
  const pixels=foragePixels(id);const opaque=pixels.filter((a,i)=>i%4===3&&a>0).length;
  assert.ok(opaque>50&&opaque<900);
  const png=readFileSync(new URL('../assets/subterraneum/interface/'+id.replaceAll('_','-')+'.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),64);assert.equal(png.readUInt32BE(20),64);assert.equal(png[25],6);
 }
});
