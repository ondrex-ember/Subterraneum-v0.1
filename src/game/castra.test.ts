import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,fireSling,waitRanged,restAtCamp,revealAround,interactDungeon} from './engine';
import {firePlacementBlocker,fireInReach,fireRemaining,fireKey,CAMP_REST_FUEL,CAMP_REST_CALM,campRestBlocker} from './caveFire';
import {performFireAction} from './caveFireActions';
import {slingBlocker,slingTarget,canPrepareSling,isSlingReady,setSlingReady,rangedOpponent} from './slingSystem';
import {campThreats,gridDistance} from './enemyRoaming';
import {chunkEnemies} from './world/populate';
import {getTile,getChunk,syncWorldEnemies,patchTile,clearChunkCache} from './world/worldStore';
import {VECTORS,caveChunk,chunkOf} from './world/coords';
import {craftSurvival,dropItem} from './partyActions';
import {generatedAnimalLoot} from './survivalRecipes';
import {chunkForage,forageAt,forageDuration} from './world/caveForage';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {loadExpeditionState,saveExpeditionState} from './saveState';
import {deriveAudioCues} from './audio/events';
import {foragePixels} from './forageArt';
import {applyLinkedLaunch,buildExpeditionResult} from './expeditionResult';
import type {GameState,Direction,DungeonEnemy} from './types';

function quiet(){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.enemies=s.enemies.filter(e=>e.floor!==3);
 s.bag={wooden_stick:8,dry_moss:2,cave_stone:8,raw_meat:2,flint_steel:1,bread:2,animal_hide:2};s.torchFuel=100;
 return s;
}
function shooter(distance=3):{s:GameState;e:DungeonEnemy}{
 const s=quiet();s.bag.sling=1;
 for(let cy=-3;cy<=3;cy++)for(let cx=-3;cx<=3;cx++){
  if(caveChunk(cx,cy))continue;
  const gen=getChunk(s.world,cx,cy);
  for(const enemy of chunkEnemies(s.world.seed,2,cx,cy,gen.tiles)){
   if(enemy.sprite!=='giant_rat'&&enemy.sprite!=='giant_snake'&&enemy.sprite!=='giant_toad')continue;
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];s.x=enemy.x-dx*distance;s.y=enemy.y-dy*distance;s.dir=d as Direction;
    if(getTile(s,s.x,s.y)?.kind!=='floor')continue;
    s.enemies=[...s.enemies.filter(e=>e.floor!==3),structuredClone(enemy)];
    const e=s.enemies.find(a=>a.id===enemy.id)!;
    if(slingTarget(s)?.distance===distance&&campThreats(s).length){revealAround(s,3,s.x,s.y);return {s,e};}
   }
  }
 }
 throw Error('failed to find straight target');
}
function buildCamp(s:GameState){
 for(let d=0;d<4;d++){s.dir=d as Direction;if(!firePlacementBlocker(s)){
   let a=performFireAction(s,'build');assert.notEqual(a,s);a=performFireAction(a,'upgrade');a=performFireAction(a,'camp');
   assert.equal(fireInReach(a)?.stage,'camp');return a;
 }}
 throw Error('no valid camp placement');
}
function safeCamp(){
 const s=quiet();
 for(let y=-15;y<-1;y++)for(let x=2;x<14;x++)for(let d=0;d<4;d++){
  s.x=x;s.y=y;s.dir=d as Direction;
  if(getTile(s,x,y)?.kind==='floor'&&!firePlacementBlocker(s))return buildCamp(s);
 }
 throw Error('no quiet camp');
}
const hi=(sides:number)=>sides===20?20:2;
test('Castra: local hide from rat and dog, sling crafting consumes hide and stick only',()=>{
 let s=quiet();const old=s.bag.wooden_stick!;
 s=craftSurvival(s,'sling');assert.equal(s.bag.sling,1);assert.equal(s.bag.animal_hide,1);assert.equal(s.bag.wooden_stick,old-1);assert.equal(s.party.havel.gear.weapon,'iron_flail');
 assert.equal(generatedAnimalLoot('giant_rat').find(i=>i.item==='animal_hide')?.amount,1);assert.equal(generatedAnimalLoot('wolf').find(i=>i.item==='animal_hide')?.amount,2);
 for(const id of ['giant_snake','giant_toad','smuggler','wraith','fire_guardian'] as const)assert.ok(!generatedAnimalLoot(id).some(i=>i.item==='animal_hide'));
 const linked=applyLinkedLaunch(createInitialGameState(1465,true),{ticketId:'castra',companionId:'h',metallurgiaRara:false,tools:{}});
 linked.bag={sling:1,animal_hide:2,cave_stone:4};linked.mode='gameover';linked.outcome='returned';const result=buildExpeditionResult(linked)!;
 for(const id of ['sling','animal_hide','cave_stone'] as const){assert.equal(result.carried.bag[id],undefined);assert.equal(result.items?.[id],undefined);}
});
test('Castra: stone renewal is stable per site, no duplication before deadline',()=>{
 const s=quiet();const n=chunkForage(s,0,-1).find(n=>n.kind==='harvest_stones')!;
 s.x=n.tx;s.y=n.ty;s.bag={};const a=interactDungeon(s).state;assert.equal(a.bag.cave_stone,4);
 const delay=forageDuration(a,n);assert.ok(delay>=10&&delay<=15);assert.equal(getTile(a,n.tx,n.ty)?.forageReadyAt,delay);
 a.world.forageClock=delay-1;assert.equal(forageAt(a,n.tx,n.ty),undefined);
 a.world.forageClock=delay;assert.ok(forageAt(a,n.tx,n.ty));assert.equal(forageDuration(a,n),delay);
 const b=interactDungeon(a).state;assert.equal(b.bag.cave_stone,8);assert.equal(getTile(b,n.tx,n.ty)?.forageReadyAt,delay*2);
});
test('Castra: sling needs facing line, vision, 2–4 tiles, living Havel and ammunition',()=>{
 const {s}=shooter(3);
 assert.equal(slingBlocker(s),null);
 for(const bad of [{...s,torchFuel:0},{...s,bag:{sling:1}},{...s,activeEnemyId:'a'},{...s,floor:2 as const},{...s,dir:((s.dir+1)%4) as Direction}]){
  assert.ok(slingBlocker(bad));assert.equal(fireSling(bad,hi).state,bad);
 }
 const b=structuredClone(s),[dx,dy]=VECTORS[s.dir];patchTile(b,b.x+dx,b.y+dy,{kind:'door_locked'});
 const before=b.rngState;assert.equal(fireSling(b,hi).state,b);assert.equal(b.rngState,before);assert.equal(b.bag.cave_stone,8);
 assert.equal(fireSling(s,hi,()=>false).state,s);
});
test('Castra: ranged hit damages, consumes stone, closes distance only one square; miss provokes as well',()=>{
 const {s,e}=shooter(4);e.hp=e.maxHp=25;
 const res=fireSling(s,d=>d===20?18:2);assert.equal(res.outcome,'hit');assert.equal(s.bag.cave_stone,8);assert.equal(res.state.bag.cave_stone,7);
 const after=res.state.enemies.find(n=>n.id===e.id)!;assert.equal(after.hp,25-res.damage!);assert.equal(gridDistance(after,s),3);assert.equal(res.state.activeEnemyId,null);
 assert.equal(after.roam?.awareness?.level,'alerted');assert.equal(res.state.world.roaming?.[e.id]?.hp,after.hp);
 const miss=fireSling(res.state,()=>1);assert.equal(miss.outcome,'miss');assert.equal(miss.state.bag.cave_stone,6);
 assert.equal(gridDistance(miss.state.enemies.find(n=>n.id===e.id)!,s),2);assert.equal(miss.state.activeEnemyId,null);
 const contact=fireSling(miss.state,()=>1);assert.equal(contact.state.activeEnemyId,e.id);assert.equal(gridDistance(contact.state.enemies.find(n=>n.id===e.id)!,s),1);
});
test('Castra: ranged kill uses original corpse reward policy and spatial contact sound',()=>{
 const {s,e}=shooter(3);e.hp=1;const grose=s.grose,xp=s.party.player.xp;
 const res=fireSling(s,hi);assert.equal(res.outcome,'crit');assert.ok(res.state.world.defeated.includes(e.id));
 assert.equal(res.state.party.player.xp,xp);assert.equal(res.state.grose,grose);
 const box=res.state.containers.find(c=>c.sourceEnemyId===e.id)!;assert.deepEqual(box.items.map(({item,amount})=>({item,amount})),generatedAnimalLoot(e.sprite));assert.equal(box.x,e.x);assert.equal(box.y,e.y);
 const cues=deriveAudioCues(s,res.state,{kind:'sling',result:'crit',target:res.target!});
 assert.ok(cues.some(c=>c.id==='weaponMiss'&&c.near));assert.ok(cues.some(c=>c.id==='bodyBluntClose'&&c.position?.x===e.x&&c.position?.y===e.y));
});
test('Castra: ranged injury survives unload and save reload without healing the actor',()=>{
 const {s,e}=shooter(4);const res=fireSling(s,d=>d===20?18:1);assert.equal(res.outcome,'hit');const a=res.state,enemy=a.enemies.find(n=>n.id===e.id)!;assert.ok(enemy.hp>0);
 const value=enemy.hp,oldX=a.x,oldY=a.y;const backing=new Map<string,string>();
 (globalThis as any).window={localStorage:{getItem:(k:string)=>backing.get(k)??null,setItem:(k:string,v:string)=>backing.set(k,v),removeItem:(k:string)=>backing.delete(k)}};
 try{
  a.x+=100;a.y+=100;syncWorldEnemies(a);assert.ok(!a.enemies.some(n=>n.id===e.id));assert.ok(saveExpeditionState(a));
  clearChunkCache();const restored=loadExpeditionState()!;assert.ok(restored);restored.x=oldX;restored.y=oldY;syncWorldEnemies(restored);
  assert.equal(restored.enemies.find(n=>n.id===e.id)?.hp,value);
 }finally{delete (globalThis as any).window;}
});
test('Castra: camp upgrade persists, cooking/refuelling still works, safe rest restores full HP and Calm',()=>{
 let s=safeCamp(),fire=fireInReach(s)!;assert.equal(fire.stage,'camp');
 assert.equal(s.bag.animal_hide,1);assert.equal(s.bag.wooden_stick,4);assert.equal(s.bag.dry_moss,undefined);
 const initial=fireRemaining(s,fire);s=performFireAction(s,'cook');assert.equal(s.bag.cooked_meat,1);
 s.party.player.hp=2;s.party.havel.hp=5;s.calm=35;
 const a=restAtCamp(s,()=>{throw Error('no threats: must not roll');});
 assert.equal(a.party.player.hp,a.party.player.maxHp);assert.equal(a.party.havel.hp,a.party.havel.maxHp);assert.equal(a.calm,35+CAMP_REST_CALM);
 assert.equal(a.bag.cooked_meat,undefined);assert.equal(a.bag.bread,2);assert.equal(fireRemaining(a,fireInReach(a)!),initial-5-CAMP_REST_FUEL);
 assert.equal(performFireAction(a,'camp'),a);a.calm=100;assert.ok(campRestBlocker(a));assert.equal(restAtCamp(a,hi),a);
});
test('Castra: failed safety roll interrupts rest using a real reachable foe, not a spawned attacker',()=>{
 const {s,e}=shooter(3);const a=buildCamp(s);assert.ok(campThreats(a).some(t=>t.enemyId===e.id));
 a.party.player.hp=3;a.party.havel.hp=7;a.calm=30;
 const ids=a.enemies.map(x=>x.id),left=fireRemaining(a,fireInReach(a)!);
 const r=restAtCamp(a,()=>1);assert.equal(r.activeEnemyId,e.id);
 assert.ok(r.party.player.hp<=3&&r.party.havel.hp<=7);assert.ok(r.calm<=30);
 assert.equal(r.bag.bread,1);assert.equal(fireRemaining(r,fireInReach(r)!),left-CAMP_REST_FUEL);
 assert.deepEqual(r.enemies.map(x=>x.id),ids);assert.equal(gridDistance(r.enemies.find(x=>x.id===e.id)!,r),1);
 assert.ok(r.logs.some(l=>l.text.includes('Odpočinek byl přerušen')));
});
test('Castra: real threat cannot ambush through solid walls',()=>{
 const {s,e}=shooter(3);const a=buildCamp(s);for(const [dx,dy] of VECTORS)patchTile(a,e.x+dx,e.y+dy,{kind:'wall'});
 a.party.player.hp=4;a.calm=50;
 assert.equal(campThreats(a).length,0);const r=restAtCamp(a,()=>{throw Error('unreachable actor cannot ambush');});assert.equal(r.party.player.hp,r.party.player.maxHp);
});
test('Castra: camp state renders and reloads, art transparent',()=>{
 const backing=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>backing.get(k)??null,setItem:(k:string,v:string)=>backing.set(k,v),removeItem:(k:string)=>backing.delete(k)}};
 const r=new CaveChunkRenderer();
 try{let s=safeCamp(),f=fireInReach(s)!;assert.ok(saveExpeditionState(s));s=loadExpeditionState()!;assert.equal(fireInReach(s)?.stage,'camp');r.update(s,1);const node=r.root.getObjectByName('Cave '+chunkOf(f.x)+','+chunkOf(f.y))!;assert.equal(node.userData.focusFires[0].stage,'camp');}
 finally{r.dispose();delete (globalThis as any).window;}
 for(const kind of ['animal_hide','sling','sling_hand','camp_bedroll','camp_bundle'] as const){const pixels=foragePixels(kind),solid=pixels.filter((v,i)=>i%4===3&&v>0).length;assert.ok(solid>60&&solid<900,kind);}
});

test('Funditor: a crafted sling can be prepared without ammo, has no turn cost and does not replace the flail',()=>{
 const s=quiet();s.bag={sling:1};const a=setSlingReady(s,true);
 assert.ok(canPrepareSling(s));assert.ok(isSlingReady(a));assert.equal(slingBlocker(a),'Chybí kámen');
 assert.equal(a.steps,s.steps);assert.equal(a.rngState,s.rngState);assert.equal(a.torchFuel,s.torchFuel);assert.equal(a.party.havel.gear.weapon,s.party.havel.gear.weapon);
 assert.equal(setSlingReady(a,true),a);assert.ok(!isSlingReady(setSlingReady(a,false)));
 patchTile(a,a.x,a.y,{kind:'floor'});const dropped=dropItem(a,'sling');assert.equal(dropped.slingReady,undefined);assert.equal(dropped.bag.sling,undefined);
 assert.ok(!canPrepareSling({...a,floor:2}));assert.ok(!isSlingReady({...a,activeEnemyId:'a'}));
});
test('Funditor: forward diagonal target can be hit, solid tile and an intervening actor stop the shot',()=>{
 const {s,e}=shooter(3);const [dx,dy]=VECTORS[s.dir],side=[-dy,dx];
 // A real local target in a small open firing lane, 2 forward and 1 across.
 for(let f=0;f<=3;f++)for(let r=-1;r<=1;r++)patchTile(s,s.x+dx*f+side[0]*r,s.y+dy*f+side[1]*r,{kind:'floor'});
 e.x=s.x+dx*2+side[0];e.y=s.y+dy*2+side[1];
 assert.equal(slingTarget(s)?.enemy.id,e.id);assert.equal(slingTarget(s)?.distance,3);
 const blocked=structuredClone(s);patchTile(blocked,s.x+dx,s.y+dy,{kind:'door_locked'});
 assert.equal(slingTarget(blocked),undefined);
 const occupied=structuredClone(s);occupied.enemies.push({...structuredClone(e),id:'interceptor',x:s.x+dx,y:s.y+dy});
 assert.equal(slingTarget(occupied),undefined);
});
test('Funditor: actual ranged encounter, miss, wait and contact with no stone cost for waiting',()=>{
 const {s,e}=shooter(4);e.hp=e.maxHp=25;
 const shot=fireSling(s,()=>1).state;
 assert.equal(shot.rangedEnemyId,e.id);assert.equal(rangedOpponent(shot)?.distance,3);assert.equal(shot.activeEnemyId,null);assert.ok(isSlingReady(shot));
 const w=waitRanged(shot,hi);assert.equal(rangedOpponent(w)?.distance,2);assert.equal(w.bag.cave_stone,7);assert.equal(w.steps,s.steps);assert.equal(w.world.forageClock,s.world.forageClock);assert.ok(w.torchFuel<shot.torchFuel);
 const contact=waitRanged(w,hi);assert.equal(contact.activeEnemyId,e.id);assert.equal(contact.rangedEnemyId,undefined);assert.equal(contact.slingReady,undefined);
 assert.equal(waitRanged(contact,hi),contact);
});
test('Funditor: hidden opponent is not exposed and old save retains a compatible prepared sling',()=>{
 const {s,e}=shooter(4);e.hp=e.maxHp=25;const shot=fireSling(s,()=>1).state;
 assert.equal(rangedOpponent({...shot,torchFuel:0}),undefined);
 const [dx,dy]=VECTORS[s.dir];const hidden=structuredClone(shot);patchTile(hidden,s.x+dx,s.y+dy,{kind:'wall'});assert.equal(rangedOpponent(hidden),undefined);
 const backing=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>backing.get(k)??null,setItem:(k:string,v:string)=>backing.set(k,v),removeItem:(k:string)=>backing.delete(k)}};
 try{assert.ok(saveExpeditionState(shot));const restored=loadExpeditionState()!;assert.equal(restored.rangedEnemyId,e.id);assert.ok(isSlingReady(restored));assert.equal(rangedOpponent(restored)?.distance,3);}
 finally{delete (globalThis as any).window;}
});
