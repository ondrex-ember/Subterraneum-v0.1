import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,createMonasteryVisit,grantEnemyResolutionRewards,interactDungeon,performCombatAction,combatActionBlocker,takeAllContainerItems,resolveRealtimeScribeAction} from './engine';
import {useItem,useBlocker,setQuickSlot} from './partyActions';
import {bagCount} from './inventory';
import {performFireAction,fireActionBlocker,BREW_FUEL} from './caveFireActions';
import {fireKey,frontFirePosition,fireInReach,fireRemaining} from './caveFire';
import {spiderEnemy} from './spiderNest';
import {generateChunk} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {syncWorldEnemies} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {stockDailyTonic,tonicSource,installTonicBrick,TONIC,TONIC_DAY_KEY} from './tonic';
import {chestKept} from './homeKeep';
import {buildExpeditionResult} from './expeditionResult';
import type {DungeonEnemy,GameState} from './types';

const fresh=()=>createInitialGameState(1465,true);
const hurt=(s:GameState,player:number,havel:number)=>{s.party.player.hp=player;s.party.havel.hp=havel;return s;};
const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};};
function withStorage<T>(run:(store:ReturnType<typeof memory>)=>T):T{
 const store=memory();(globalThis as any).window={localStorage:store};
 try{return run(store);}finally{delete (globalThis as any).window;}
}

test('from the bag: +30 to the more wounded one who stands, never raising the fallen',()=>{
 const s=hurt(fresh(),2,20);s.bag[TONIC]=2;
 const after=useItem(s,TONIC);
 assert.equal(after.party.player.hp,Math.min(after.party.player.maxHp,32));assert.equal(after.party.havel.hp,20);
 assert.equal(bagCount(after,TONIC),1);
 const down=hurt(fresh(),10,0);down.bag[TONIC]=1;
 const drunk=useItem(down,TONIC);assert.equal(drunk.party.havel.hp,0);assert.ok(drunk.party.player.hp>10);
 const whole=fresh();whole.bag[TONIC]=1;
 assert.ok(useBlocker(whole,TONIC));assert.equal(useItem(whole,TONIC),whole);
});

test('in a fight it takes a place on the belt and a turn; in real time it needs a wound only',()=>{
 const s=hurt(fresh(),24,4);s.bag[TONIC]=1;
 const foe=s.enemies.find(e=>e.id==='wraith_censer')!;s.floor=foe.floor as any;s.activeEnemyId=foe.id;
 assert.equal(combatActionBlocker(s,'player_tonic'),'Není na opasku');
 s.activeEnemyId=null;const belted=setQuickSlot(s,0,TONIC);belted.activeEnemyId=foe.id;
 assert.equal(combatActionBlocker(belted,'player_tonic'),null);
 const after=performCombatAction(belted,'player_tonic',()=>2).state;
 assert.equal(bagCount(after,TONIC),0);assert.ok(after.logs.some(l=>l.text.includes('Tonikum síly')));
 const free=hurt(fresh(),24,4);free.bag[TONIC]=1;
 const live=resolveRealtimeScribeAction(free,'player_tonic',null);
 assert.ok(live.ok);assert.equal(live.state.party.havel.hp,free.party.havel.maxHp);assert.equal(bagCount(live.state,TONIC),0);
 const full=fresh();full.bag[TONIC]=1;assert.equal(resolveRealtimeScribeAction(full,'player_tonic',null).ok,false);
});

test('brewed on a lit stone hearth from roots, mushrooms, a sip of water and the kettle',()=>{
 const s=fresh();s.floor=3;s.world.breached=true;s.bag={kettle:1,cave_root:2,cave_mushroom:2};s.water={raw:1,boiled:1,holy:1};
 const at=frontFirePosition(s);(s.world.fires??={})[fireKey(at.x,at.y)]={...at,stage:'hearth',burnUntil:(s.world.forageClock??0)+40};
 assert.equal(fireActionBlocker(s,'brew'),null);
 const done=performFireAction(s,'brew');
 assert.equal(bagCount(done,TONIC),1);assert.equal(bagCount(done,'cave_root'),0);assert.equal(bagCount(done,'cave_mushroom'),0);assert.equal(bagCount(done,'kettle'),1);
 assert.deepEqual(done.water,{raw:0,boiled:1,holy:1});
 assert.equal(fireRemaining(done,fireInReach(done)!),40-BREW_FUEL);
 assert.equal(fireActionBlocker({...s,bag:{cave_root:2,cave_mushroom:2}},'brew'),'Chybí kotlík');
 assert.equal(fireActionBlocker({...s,water:{raw:0,boiled:0,holy:0}},'brew'),'V měchu není voda');
 assert.equal(fireActionBlocker({...s,bag:{kettle:1,cave_root:1,cave_mushroom:2}},'brew'),'Chybí suroviny');
});

const olda=()=>chunkEnemies(1465,2,1,3,generateChunk(1465,2,1,3).tiles).find(e=>e.sprite==='fire_guardian')!;
function killAt(enemy:DungeonEnemy,rng:number):GameState{
 const s=fresh();s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.rngState=rng;
 const e=structuredClone(enemy);s.enemies.push(e);
 grantEnemyResolutionRewards(s,e,'killed');
 return s;
}
const gave=(s:GameState,id:string)=>s.containers.some(c=>c.sourceEnemyId===id&&c.items.some(i=>i.item===TONIC));

test('only Olda\'s guardian and the mother spider of the cave can leave one, about as often as said',()=>{
 const guard=olda(),mother=spiderEnemy('spider_mother','s:4,4:40',3,70,70,{id:'s:4,4:40',homeX:71,homeY:70,x0:68,y0:67});
 assert.equal(tonicSource(guard),'olda');assert.equal(tonicSource(mother),'mother');
 assert.equal(tonicSource({...guard,id:'f:6,7:70'}),null);
 assert.equal(tonicSource(spiderEnemy('spiderling','s:4,4:41',3,70,71)),null);
 assert.equal(tonicSource({...mother,floor:2}),null);
 const share=(e:DungeonEnemy)=>Array.from({length:600},(_,i)=>gave(killAt(e,i*7919+1),e.id)).filter(Boolean).length/600;
 const a=share(guard),b=share(mother);
 assert.ok(a>.42&&a<.58,'Olda '+a);assert.ok(b>.28&&b<.42,'mother '+b);
});

test('the vial of the mother lies in her cocoon, can be taken and survives a save',()=>{
 const mother=spiderEnemy('spider_mother','s:4,4:40',3,70,70,{id:'s:4,4:40',homeX:71,homeY:70,x0:68,y0:67});
 let s!:GameState;for(let i=1;;i++){s=killAt(mother,i*7919);if(gave(s,mother.id))break;}
 const box=s.containers.find(c=>c.sourceEnemyId===mother.id)!;
 assert.equal(box.kind,'cocoon');assert.deepEqual([box.x,box.y],[71,70]);
 s.x=71;s.y=70;syncWorldEnemies(s);
 const opened=interactDungeon(s).state;assert.equal(opened.activeContainerId,box.id);
 const took=takeAllContainerItems(opened,box.id).state;assert.equal(bagCount(took,TONIC),1);
 withStorage(()=>{assert.ok(saveExpeditionState(s));assert.ok(loadExpeditionState()!.containers.some(c=>c.id===box.id));});
});

test('a loose brick over the flooded passage of the crypt holds one, in older saves too',()=>{
 const s=fresh();assert.equal(s.floors[2].tiles[0][4].looseBrick,true);
 s.floor=2;s.x=4;s.y=1;s.dir=0;
 const took=interactDungeon(s).state;assert.equal(bagCount(took,TONIC),1);
 assert.equal(bagCount(interactDungeon(took).state,TONIC),1,'it is there once');
 const old=fresh();old.floors[2].tiles[0][4]={kind:'wall'};
 withStorage(()=>{assert.ok(saveExpeditionState(old));assert.equal(loadExpeditionState()!.floors[2].tiles[0][4].looseBrick,true);});
 installTonicBrick(took);assert.equal(took.floors[2].tiles[0][4].loot!.collected,true,'a taken one does not come back');
 const other=fresh();other.floors[2]={...other.floors[2],height:12,tiles:other.floors[2].tiles.slice(0,12)};other.floors[2].tiles[0][4]={kind:'wall'};
 installTonicBrick(other);assert.equal(other.floors[2].tiles[0][4].looseBrick,undefined);
});

const atChest=()=>{
 const s=createMonasteryVisit(1465);s.monastery.chest={places:24,items:{}};
 s.activeInscription={title:'Truhla',body:'',facility:'chest'};return s;
};
test('one a day in the chest of the Cella, not doubled and not without a chest',()=>{
 const store=memory(),first=stockDailyTonic(atChest(),'2026-12-28',store);
 assert.equal(first.monastery.chest!.items[TONIC],1);assert.equal(store.getItem(TONIC_DAY_KEY),'2026-12-28');
 assert.equal(stockDailyTonic(first,'2026-12-28',store),first);
 const taken=atChest();assert.equal(stockDailyTonic(taken,'2026-12-28',store),taken,'none after it was taken the same day');
 assert.equal(stockDailyTonic(atChest(),'2026-12-31',store).monastery.chest!.items[TONIC],1,'missed days do not add up');
 assert.equal(stockDailyTonic(first,'2027-01-01',store),first,'one still lying there is not doubled');
 const none=atChest();none.monastery.chest!.places=0;assert.equal(stockDailyTonic(none,'2027-01-02',store),none);
 const shut=atChest();shut.activeInscription=null;assert.equal(stockDailyTonic(shut,'2027-01-02',store),shut);
});
test('a standalone chest keeps it for the next game; a linked one sends it up to the stores',()=>{
 const own=atChest();own.monastery.chest!.items={[TONIC]:1};
 assert.deepEqual(chestKept(own),{[TONIC]:1});
 const linked=atChest();linked.monastery.chest!.items={[TONIC]:1};
 linked.launch={ticketId:'q',companionId:'h',metallurgiaRara:false};linked.mode='gameover';linked.outcome='returned';linked.expeditionId='q';
 assert.deepEqual(chestKept(linked),{});
 assert.equal(buildExpeditionResult(linked)!.items?.[TONIC],1);
});
