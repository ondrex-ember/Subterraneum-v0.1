import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,moveParty,turnParty,interactDungeon,performCombatAction,fireSling,restAtCamp,restBrieflyAtHearth,restParty} from './engine';
import {applySurvivalEffort,fatiguePenalty,survivalStatus,survivalEnabled,FOOD_PROFILES,STARVATION_INTERVAL,SHORT_REST_FUEL,SHORT_REST_RECOVERY} from './survival';
import {useItem,useBlocker} from './partyActions';
import {firePlacementBlocker,fireRemaining,fireInReach,fireKey,CAMP_REST_FUEL,campRestBlocker,shortCaveRestBlocker} from './caveFire';
import {performFireAction,MUSHROOM_COOK_FUEL,fireActionBlocker} from './caveFireActions';
import {getChunk,getTile,patchTile,clearChunkCache,syncWorldEnemies} from './world/worldStore';
import {forageAt,forageGrowth,chunkForage,forageDuration} from './world/caveForage';
import {chunkEnemies} from './world/populate';
import {VECTORS,caveChunk,chunkOf} from './world/coords';
import {slingTarget} from './slingSystem';
import {campThreats} from './enemyRoaming';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {loadExpeditionState,saveExpeditionState,STORAGE_KEY,SET_ASIDE_KEY,getSaveIssue} from './saveState';
import {applyLinkedLaunch,buildExpeditionResult} from './expeditionResult';
import {foragePixels} from './forageArt';
import {somaticStress} from './audio/acoustics';
import type {GameState,Direction,DungeonEnemy} from './types';
const hi=(s:number)=>s===20?20:2;
function cave():GameState{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.enemies=s.enemies.filter(e=>e.floor!==3);s.x=7;s.y=26;s.dir=0;s.calm=100;s.torchFuel=100;
 s.bag={wooden_stick:8,dry_moss:2,cave_stone:8,animal_hide:2,flint_steel:1,bread:2,cooked_meat:1};
 return s;
}
function build(s:GameState,stage:'hearth'|'camp'='camp'){
 for(let d=0;d<4;d++){
  s.dir=d as Direction;if(firePlacementBlocker(s))continue;
  let a=performFireAction(s,'build');a=performFireAction(a,'upgrade');
  if(stage==='camp')a=performFireAction(a,'camp');
  assert.equal(fireInReach(a)?.stage,stage);return a;
 }
 throw Error('cannot build');
}
function safe(stage:'hearth'|'camp'='camp'){
 const s=cave();
 for(let y=-15;y<-1;y++)for(let x=2;x<14;x++)for(let d=0;d<4;d++){
  s.x=x;s.y=y;s.dir=d as Direction;
  if(getTile(s,x,y)?.kind==='floor'&&!firePlacementBlocker(s))return build(s,stage);
 }
 throw Error('no safe hearth');
}
function target(distance:number):{s:GameState;e:DungeonEnemy}{
 const s=cave();s.bag.sling=1;
 for(let cy=-3;cy<=3;cy++)for(let cx=-3;cx<=3;cx++){
  if(caveChunk(cx,cy))continue;
  for(const enemy of chunkEnemies(s.world.seed,2,cx,cy,getChunk(s.world,cx,cy).tiles)){
   if(enemy.sprite!=='giant_rat')continue;
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];s.x=enemy.x-dx*distance;s.y=enemy.y-dy*distance;s.dir=d as Direction;
    if(getTile(s,s.x,s.y)?.kind!=='floor')continue;
    s.enemies=[...s.enemies.filter(e=>e.floor!==3),structuredClone(enemy)];
    const e=s.enemies.find(a=>a.id===enemy.id)!;
    if(slingTarget(s)?.distance===distance&&campThreats(s).length&&VECTORS.some(([dx,dy])=>getTile(s,s.x+dx,s.y+dy)?.kind==='floor'&&!(s.x+dx===e.x&&s.y+dy===e.y)))return {s,e};
   }
  }
 }
 throw Error('no ranged target');
}
test('Superstes: only successful cave moves spend needs; rotation, blocked steps, menus and other floors do not',()=>{
 const s=cave(),snap=structuredClone(survivalStatus(s)),rng=s.rngState;
 assert.deepEqual(survivalStatus(turnParty(s,1)),snap);
 const blocked=structuredClone(s);patchTile(blocked,blocked.x,blocked.y-1,{kind:'wall'});
 const bump=moveParty(blocked,'forward',hi);assert.equal(bump.moved,false);assert.deepEqual(survivalStatus(bump.state),snap);
 const moved=moveParty(s,'forward',hi);assert.equal(moved.moved,true);assert.equal(moved.state.survival?.hunger,.125);assert.equal(moved.state.survival?.fatigue,.75);
 assert.deepEqual(survivalStatus(s),snap);assert.equal(s.rngState,rng);
 const old=createInitialGameState(1465,true);old.survival={hunger:98,fatigue:88,starvationTicks:0};
 assert.equal(survivalEnabled(old),false);assert.equal(fatiguePenalty(old),0);assert.deepEqual(survivalStatus(moveParty(old,'forward',hi).state),old.survival);
 const v1=cave();v1.world.generatorVersion=1;applySurvivalEffort(v1,'fight');assert.deepEqual(survivalStatus(v1),snap);
});
test('Superstes: wet floor and heavy armor are more tiring; hunger adds small extra fatigue after 70',()=>{
 const s=cave(),wet=structuredClone(s),armored=structuredClone(s);
 patchTile(wet,wet.x,wet.y-1,{kind:'water'});
 const a=moveParty(wet,'forward',hi);assert.ok(a.steppedWater);assert.equal(a.state.survival?.hunger,.125);assert.equal(a.state.survival?.fatigue,1.5);
 armored.party.havel.gear.armor='mail_shirt';assert.equal(moveParty(armored,'forward',hi).state.survival?.fatigue,1);
 s.survival={hunger:70,fatigue:0,starvationTicks:0};applySurvivalEffort(s,'step');assert.equal(s.survival.fatigue,1);
});
test('Superstes: deterministic needs, threshold messages once, bounded mild physical penalties and no extra RNG',()=>{
 const a=cave(),b=structuredClone(a),rng=a.rngState;
 const messages:string[]=[];
 for(let i=0;i<800;i++){messages.push(...applySurvivalEffort(a,'step'));applySurvivalEffort(b,'step');}
 assert.deepEqual(a.survival,b.survival);assert.equal(a.survival?.hunger,100);assert.equal(a.survival?.fatigue,100);assert.equal(a.survival?.starvationTicks,0);assert.equal(a.rngState,rng);
 assert.equal(messages.filter(s=>s.includes('−1 k fyzickým')).length,1);assert.equal(messages.filter(s=>s.includes('−2 k fyzickým')).length,1);
 assert.equal(messages.filter(s=>s.includes('Družina má hlad')).length,1);
 a.survival!.fatigue=54.75;assert.equal(fatiguePenalty(a),0);a.survival!.fatigue=55;assert.equal(fatiguePenalty(a),-1);a.survival!.fatigue=85;assert.equal(fatiguePenalty(a),-2);
 assert.ok(somaticStress(a)>0);a.floor=1;assert.equal(fatiguePenalty(a),0);assert.equal(somaticStress(a),0);
});
test('Superstes: starvation after 24 additional actions, stops at half health, no revival and resets after food',()=>{
 const s=cave();s.survival={hunger:100,fatigue:0,starvationTicks:0};const half=Math.ceil(s.party.player.maxHp/2);s.party.player.hp=half+1;s.party.havel.hp=1;
 for(let i=0;i<STARVATION_INTERVAL-1;i++)applySurvivalEffort(s,'step');
 assert.equal(s.party.player.hp,half+1);applySurvivalEffort(s,'step');assert.equal(s.party.player.hp,half);assert.equal(s.party.havel.hp,1);
 s.party.havel.hp=0;for(let i=0;i<60;i++)applySurvivalEffort(s,'fight');assert.equal(s.party.havel.hp,0);assert.equal(s.party.player.hp,half);
 s.party.havel.hp=1;const a=useItem(s,'bread');assert.equal(a.survival?.hunger,100-FOOD_PROFILES.bread.satiety);assert.equal(a.survival?.starvationTicks,0);
});
test('Superstes: hunger permits eating at full health; meal heals only to 80 percent and never lowers higher HP',()=>{
 const s=cave();s.survival={hunger:70,fatigue:60,starvationTicks:0};
 const full=s.party.player.maxHp;
 assert.equal(useBlocker(s,'cooked_meat'),null);
 const a=useItem(s,'cooked_meat');assert.equal(a.survival?.hunger,22);assert.equal(a.survival?.fatigue,60);assert.equal(a.party.player.hp,full);assert.equal(a.bag.cooked_meat,undefined);
 a.party.player.hp=Math.floor(full*.8)-1;const b=useItem(a,'bread');assert.equal(b.party.player.hp,Math.floor(full*.8));assert.equal(b.survival?.hunger,0);
 assert.ok(useBlocker(b,'bread'));assert.equal(useItem(b,'bread'),b);
 b.survival!.hunger=22;b.party.player.hp=full;assert.equal(useItem(b,'bread').party.player.hp,full);
 assert.equal(useItem({...s,activeEnemyId:'a'},'bread').bag.bread,2);
});
test('Superstes: real melee and sling apply fatigue without changing target AC or underlying stats',()=>{
 const {s,e}=target(3);e.hp=e.maxHp=100;e.ac=13;s.survival={hunger:0,fatigue:85,starvationTicks:0};s.party.havel.stats.obr=1;s.calm=65;
 const a=fireSling(s,n=>n===20?11:2);const fresh=structuredClone(s);fresh.survival!.fatigue=0;
 const b=fireSling(fresh,n=>n===20?11:2);
 assert.equal(a.outcome,'miss');assert.equal(b.outcome,'hit');
 assert.equal(a.state.survival?.fatigue,86.5);assert.equal(a.state.survival?.hunger,.125);assert.equal(a.state.party.havel.stats.obr,1);
 const fight=structuredClone(s),foe=fight.enemies.find(x=>x.id===e.id)!;foe.x=fight.x+VECTORS[fight.dir][0];foe.y=fight.y+VECTORS[fight.dir][1];foe.ac=13;foe.hp=foe.maxHp=100;
 fight.activeEnemyId=foe.id;fight.combatTurn='party';fight.actedThisRound={havel:false,player:false};fight.party.havel.stats.sil=3;
 const normal=structuredClone(fight);normal.survival!.fatigue=0;
 const aa=performCombatAction(fight,'havel_strike',n=>n===20?8:2),bb=performCombatAction(normal,'havel_strike',n=>n===20?8:2);
 assert.equal(aa.sound,'miss');assert.notEqual(bb.sound,'miss');assert.equal(aa.state.survival?.fatigue,87);assert.equal(aa.state.survival?.hunger,.25);
 const impossible=performCombatAction(aa.state,'havel_strike',hi);assert.equal(impossible.state,aa.state);
});
test('Superstes: brief hearth rest spends fuel only, lowers fatigue, not HP or hunger; full camp still restores HP and calm',()=>{
 let s=safe('hearth');s.survival={hunger:85,fatigue:90,starvationTicks:0};s.party.player.hp=4;s.calm=40;
 const f=fireInReach(s)!,left=fireRemaining(s,f),bag=structuredClone(s.bag);
 assert.equal(shortCaveRestBlocker(s),null);
 const a=restBrieflyAtHearth(s,()=>{throw Error('safe hearth should not roll')});
 assert.equal(a.survival?.fatigue,90-SHORT_REST_RECOVERY);assert.equal(a.survival?.hunger,85);assert.equal(a.party.player.hp,4);assert.equal(a.calm,40);assert.deepEqual(a.bag,bag);
 assert.equal(fireRemaining(a,fireInReach(a)!),left-SHORT_REST_FUEL);
 s=performFireAction(a,'camp');const b=restAtCamp(s,hi);assert.equal(b.survival?.fatigue,0);assert.equal(b.survival?.hunger,85-48);assert.equal(b.party.player.hp,b.party.player.maxHp);assert.equal(b.calm,75);assert.equal(b.bag.cooked_meat,undefined);assert.equal(fireRemaining(b,fireInReach(b)!),left-SHORT_REST_FUEL-CAMP_REST_FUEL);
 b.calm=100;b.survival!.hunger=0;assert.ok(campRestBlocker(b));b.survival!.fatigue=45;assert.equal(campRestBlocker(b),null);
});
test('Superstes: an actual reachable foe interrupts both rests; no free fatigue recovery or HP, eaten meal remains eaten',()=>{
 for(const full of [true,false]){
  const {s,e}=target(3);const a=build(s,full?'camp':'hearth');assert.ok(campThreats(a).some(t=>t.enemyId===e.id));
  a.survival={hunger:90,fatigue:90,starvationTicks:0};a.party.player.hp=4;a.calm=40;const left=fireRemaining(a,fireInReach(a)!);
  const r=full?restAtCamp(a,()=>1):restBrieflyAtHearth(a,()=>1);
  assert.equal(r.activeEnemyId,e.id);assert.equal(r.survival?.fatigue,90);assert.equal(r.survival?.hunger,full?42:90);
  assert.ok(r.party.player.hp<=4);assert.equal(r.bag.cooked_meat,full?undefined:1);assert.equal(fireRemaining(r,fireInReach(r)!),left-(full?CAMP_REST_FUEL:SHORT_REST_FUEL));
 }
});
test('Superstes: edible mushrooms use existing F and atomic cooking, renew after 96 steps and never appear under old camp',()=>{
 let s=cave();s.bag={};const n=chunkForage(s,0,-1).find(n=>n.kind==='harvest_mushrooms')!;
 assert.ok(n);s.x=n.tx;s.y=n.ty;assert.equal(forageDuration(s,n),96);
 const a=interactDungeon(s).state;assert.equal(a.bag.cave_mushroom,2);assert.equal(forageAt(a,n.tx,n.ty),undefined);assert.equal(a.steps,s.steps);
 a.world.forageClock=48;assert.equal(forageGrowth(a,n.kind,getTile(a,n.tx,n.ty)),.45);
 a.world.forageClock=95;assert.equal(forageAt(a,n.tx,n.ty),undefined);
 a.world.forageClock=96;assert.ok(forageAt(a,n.tx,n.ty));
 const old=structuredClone(s);old.world.fires={[fireKey(n.tx,n.ty)]:{x:n.tx,y:n.ty,stage:'camp',burnUntil:60}};assert.equal(forageAt(old,n.tx,n.ty),undefined);
 s=safe('hearth');s.bag.cave_mushroom=2;s.survival={hunger:70,fatigue:0,starvationTicks:0};
 assert.equal(useItem(s,'cave_mushroom'),s);const left=fireRemaining(s,fireInReach(s)!);
 const cooked=performFireAction(s,'cook_mushrooms');assert.equal(cooked.bag.cave_mushroom,1);assert.equal(cooked.bag.cooked_mushrooms,1);assert.equal(fireRemaining(cooked,fireInReach(cooked)!),left-MUSHROOM_COOK_FUEL);
 const fullBag=structuredClone(s);fullBag.bag={cave_mushroom:2,bread:55};assert.ok(fireActionBlocker(fullBag,'cook_mushrooms'));assert.equal(performFireAction(fullBag,'cook_mushrooms'),fullBag);
 const fed=useItem(cooked,'cooked_mushrooms');assert.equal(fed.survival?.hunger,46);assert.equal(fed.bag.cooked_mushrooms,undefined);
});
test('Superstes: persisted quarter points and starvation counter; old Castra save gets fresh defaults; invalid saves preserved',()=>{
 const db=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>db.set(k,v),removeItem:(k:string)=>db.delete(k)}};
 try{
  const s=cave();delete s.survival;assert.ok(saveExpeditionState(s));let a=loadExpeditionState()!;assert.equal(survivalStatus(a).hunger,0);assert.equal(survivalStatus(a).fatigue,0);
  a.survival={hunger:100,fatigue:65.75,starvationTicks:6};assert.ok(saveExpeditionState(a));clearChunkCache();
  a=loadExpeditionState()!;assert.deepEqual(a.survival,{hunger:100,fatigue:65.75,starvationTicks:6});applySurvivalEffort(a,'step');assert.equal(a.survival!.starvationTicks,7);
  const bad={...a,survival:{hunger:101,fatigue:0,starvationTicks:0}},raw=JSON.stringify(bad); db.set(STORAGE_KEY,raw);
  assert.equal(loadExpeditionState(),null);assert.ok(getSaveIssue());assert.match(getSaveIssue()!,/hlad a únava/);
  // A new expedition may start and be saved; the unreadable one is kept aside
  assert.ok(saveExpeditionState(s));assert.ok(loadExpeditionState());assert.equal(db.get(SET_ASIDE_KEY),raw);
  const before=db.get(STORAGE_KEY);assert.equal(saveExpeditionState({...s,torchFuel:400}),false);assert.equal(db.get(STORAGE_KEY),before,'a broken state never replaces a good save');
 }finally{delete (globalThis as any).window;}
});
test('Superstes: meal and needs stay local, existing Foculus rest refreshes them without changing other floors',()=>{
 const s=cave();s.floor=-1;s.survival={hunger:75,fatigue:95,starvationTicks:0};const r=restParty(s);assert.deepEqual(r.survival,{hunger:0,fatigue:0,starvationTicks:0});
 s.floor=1;assert.deepEqual(restParty(s).survival,s.survival);
 const linked=applyLinkedLaunch(createInitialGameState(1465,true),{ticketId:'superstes',companionId:'h',metallurgiaRara:false,tools:{}});
 linked.bag={cave_mushroom:3,cooked_mushrooms:2};linked.mode='gameover';linked.outcome='returned';linked.survival={hunger:50,fatigue:70,starvationTicks:0};
 const res=buildExpeditionResult(linked)!;assert.equal(res.carried.bag.cave_mushroom,undefined);assert.equal(res.carried.bag.cooked_mushrooms,undefined);assert.equal(res.items?.cooked_mushrooms,undefined);
 assert.ok(!('survival' in res));
});
test('Superstes: mushroom atlas cards grow and original icon art is transparent',()=>{
 const s=cave(),n=chunkForage(s,0,-1).find(a=>a.kind==='harvest_mushrooms')!;s.x=n.tx;s.y=n.ty;
 const renderer=new CaveChunkRenderer();
 try{renderer.update(s,0);const name='Cave '+chunkOf(s.x)+','+chunkOf(s.y);
 const plant=()=>renderer.root.getObjectByName(name)!.userData.forage.find((a:any)=>a.kind==='harvest_mushrooms');
 assert.equal(plant().growth,1);patchTile(s,n.tx,n.ty,{forageTaken:true,forageReadyAt:96});renderer.update(s,1);assert.equal(plant(),undefined);
 s.world.forageClock=48;renderer.update(s,2);assert.equal(plant().growth,.45);s.world.forageClock=96;renderer.update(s,3);assert.equal(plant().growth,1);
 }finally{renderer.dispose();}
 for(const kind of ['harvest_mushrooms','cave_mushroom','cooked_mushrooms'] as const){const pixels=foragePixels(kind),area=pixels.filter((v,i)=>i%4===3&&v>0).length;assert.ok(area>60&&area<900,kind);}
});
