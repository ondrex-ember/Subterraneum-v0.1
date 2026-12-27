import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,finishExpeditionReturn} from './engine';
import {pocketSaved} from './stores';
import {buildExpeditionResult} from './expeditionResult';
import {parseLinkedExpedition} from './scriptoriumLink';
import {callCat,moveIn} from './homeKeep';
import {BOND_MAX,CAT_GIFTS,chooseGift,GIFT_IDS,openGift,pocketPlaces,validGifts,type GiftId,CAT_MEMORIES,CAT_LEVELS,gateSentence,joinCat,readScroll,SCROLL_IDS,type CatLevel} from './catBond';
import {catCanPass,catSees,scoutRings} from './catWays';
import {askCat,CAT_POWERS,createCatRuntime,endCatPower,offerCat,resolveCatGift,resolveCatPower,resolveCatSwipe,stepCat,type CatEvent,type CatPowerId} from './catPowers';
import {effectiveLight} from './caveFire';
import {createEnemyPreset} from './enemyCatalog';
import {createFreeCameraFromState,padGlide,stepPadGlide} from './freeLook';
import {createRealtimeCombatRuntime,stepRealtimeCombat,type RealtimeCombatRuntime} from './realtimeCombat';
import {isExplored} from './world/worldStore';
import type {GameState} from './types';

const open=()=>true,none=()=>{};
/** The party in a hall with one enemy a step to the east, looking at it. */
function duel(level:CatLevel,species:Parameters<typeof createEnemyPreset>[0]='giant_rat',at={x:8.5,y:10.5}):{s:GameState;rt:RealtimeCombatRuntime;id:string}{
 const s=createInitialGameState(1465,true);
 s.floor=1;s.x=6;s.y=10;s.dir=1;s.steps=1;
 const e={...createEnemyPreset(species,1,Math.floor(at.x),Math.floor(at.y),'t'),id:'foe'};
 s.enemies=[e];
 joinCat(s,{bond:1000,level,scrolls:[...SCROLL_IDS],lore:[],name:'Felis',coat:'black',mood:'mystic'});callCat(s);
 const rt=createRealtimeCombatRuntime(s),a=rt.enemies.get('foe')!;a.wx=at.x;a.wz=at.y;a.aiState='chase';rt.combatActive=true;rt.focusedEnemyId='foe';
 return {s,rt,id:'foe'};
}
const calls={onPlayerSwingImpact:none,onEnemyBleed:none,onConditionExpire:none,onEnemyFled:none,onEnemyTileMoved:none,onDeathSaveTick:none};

test('Felis: the offered power fits the moment and the level',()=>{
 const at=[6.5,10.5] as const,tap=(d:ReturnType<typeof duel>,cat=createCatRuntime())=>offerCat(cat,d.rt,d.s,...at,open).tap;
 assert.equal(tap(duel(1)),null,'on the first level she only helps by herself');
 assert.equal(tap(duel(2))!.id,'eyes');assert.equal(tap(duel(4))!.id,'still');
 const roar=duel(3);roar.rt.enemies.get('foe')!.aiState='windup';assert.equal(tap(roar)!.id,'roar');
 const ghost=duel(5,'wraith');assert.equal(tap(ghost)!.id,'glow');
 const calm=duel(4);calm.rt.combatActive=false;assert.equal(tap(calm)!.id,'scout');
 const eyeless=tap(duel(2,'wraith'))!;assert.equal(eyeless.ready,false);assert.match(eyeless.why!,/nemá oči/);
 const cat=createCatRuntime();cat.cooldown.eyes=12;const waiting=tap(duel(2),cat)!;assert.equal(waiting.ready,false);assert.equal(waiting.cooldown,12);
});

test('Felis: a power of a higher level cannot be asked for, once is once',()=>{
 const {s,rt}=duel(2),cat=createCatRuntime();
 for(const id of ['roar','giant','still','scout','glow','become'] as CatPowerId[]){
  assert.equal(askCat(cat,rt,s,id,6.5,10.5,0,open),null);assert.equal(resolveCatPower(s,{id,targets:['foe']}),s);
 }
 const five=duel(5),once=resolveCatPower(five.s,{id:'glow',targets:[]},()=>3);
 assert.equal(once.catBond!.trip.glow,true);assert.equal(askCat(createCatRuntime(),five.rt,once,'glow',6.5,10.5,0,open),null);
});

test('Felis: scratched eyes last four seconds, the roar breaks a wind-up',()=>{
 const {s,rt}=duel(2),cat=createCatRuntime(),order=askCat(cat,rt,s,'eyes',6.5,10.5,0,open);
 assert.ok(order&&'id' in order);let now=resolveCatPower(s,order,()=>2);
 assert.ok(now.enemies[0].conditions.includes('blinded'));
 let t=0,gone=0;const expire=()=>{gone||=t;now={...now,enemies:[{...now.enemies[0],conditions:[]}]};};
 for(;t<6;t+=.05)stepRealtimeCombat(rt,now,6.5,10.5,0,.05,open,{...calls,onEnemyStrikeImpact:none,onConditionExpire:expire});
 assert.ok(Math.abs(gone-CAT_POWERS.eyes.seconds)<.15,`${gone} s`);
 const b=duel(3,'giant_rat',{x:7.6,y:10.5}),a=b.rt.enemies.get('foe')!;a.aiState='windup';a.windupProgress=.8;a.stateTimer=.1;
 const roar=askCat(createCatRuntime(),b.rt,b.s,'roar',6.5,10.5,0,open);assert.ok(roar&&'id' in roar);assert.equal(a.aiState,'staggered');
 assert.ok(resolveCatPower(b.s,roar).enemies[0].conditions.includes('frightened'));
});

test('Felis: claws come by themselves every four seconds and never finish a man',()=>{
 const {s,rt}=duel(1,'miner',{x:7.6,y:10.5}),cat=createCatRuntime(),seen:CatEvent[]=[];
 const a=rt.enemies.get('foe')!;s.enemies[0].hp=1;
 for(let t=0;t<9.9;t+=.05){a.aiState='staggered';stepCat(cat,rt,s,6.5,10.5,0,.05,open,e=>seen.push(e));}
 assert.equal(seen.filter(e=>e.kind==='swipe').length,3);
 const man=resolveCatSwipe(s,'foe',()=>3);assert.equal(man.enemies[0].hp,1);assert.equal(man.enemies[0].defeated,false);
 const rat=duel(1);rat.s.enemies[0].hp=1;assert.equal(resolveCatSwipe(rat.s,'foe',()=>3).enemies[0].defeated,true);
});

test('Felis: warns once of a hunter behind the back, not of one in view',()=>{
 const {s,rt}=duel(1),cat=createCatRuntime(),seen:CatEvent[]=[],run=(yaw:number)=>{for(let i=0;i<20;i++)stepCat(cat,rt,s,6.5,10.5,yaw,.05,open,e=>seen.push(e));};
 run(0);assert.equal(cat.warn,null);assert.equal(seen.length,0);
 run(Math.PI);assert.ok(Math.abs(cat.warn!.angle)>3);assert.deepEqual(seen,[{kind:'warn',enemyId:'foe'}]);
 run(-Math.PI/2);assert.ok(cat.warn!.angle>1.4,'looking north, the enemy in the east is on the right');
});

test('Felis: the great cat closes the passage and takes one enemy for twelve seconds',()=>{
 const {s,rt}=duel(3,'giant_rat',{x:9.5,y:10.5}),cat=createCatRuntime(),a=rt.enemies.get('foe')!,passage=(x:number,y:number)=>y===10;
 const order=askCat(cat,rt,s,'giant',6.5,10.5,0,passage);assert.ok(order&&'id' in order);
 const now=resolveCatPower(s,order);assert.equal(now.catBond!.trip.giant,true);assert.equal(rt.guard?.held[0],'foe');
 let hit=0,t=0;const strike=()=>{hit++;};
 for(;t<11.5;t+=.05){stepCat(cat,rt,now,6.5,10.5,0,.05,passage,none);stepRealtimeCombat(rt,now,6.5,10.5,0,.05,passage,{...calls,onEnemyStrikeImpact:strike});assert.ok(a.wx>8,'nobody gets past her');}
 assert.equal(hit,0);
 for(;t<20;t+=.05){stepCat(cat,rt,now,6.5,10.5,0,.05,passage,none);stepRealtimeCombat(rt,now,6.5,10.5,0,.05,passage,{...calls,onEnemyStrikeImpact:strike});}
 assert.equal(rt.guard,null);assert.ok(hit>0,'then he goes for the party again');
 const blocked=askCat(createCatRuntime(),duel(3).rt,duel(3).s,'giant',6.5,10.5,0,()=>false);assert.ok(blocked&&'why' in blocked);
});

test('Felis: the stare stops flesh, a ghost it only slows',()=>{
 const rat=duel(4);askCat(createCatRuntime(),rat.rt,rat.s,'still',6.5,10.5,0,open);
 assert.equal(rat.rt.enemies.get('foe')!.aiState,'staggered');assert.equal(rat.rt.enemies.get('foe')!.stateDuration,2.5);
 const ghost=duel(4,'wraith');askCat(createCatRuntime(),ghost.rt,ghost.s,'still',6.5,10.5,0,open);
 assert.equal(ghost.rt.enemies.get('foe')!.aiState,'chase');assert.equal(ghost.rt.enemies.get('foe')!.slowTimer,5);
});

test('Felis: a still party is noticed one tile later from the second level',()=>{
 const seenAt=(level:CatLevel)=>{const {s,rt}=duel(level,'giant_rat',{x:11.8,y:10.5}),cat=createCatRuntime(),a=rt.enemies.get('foe')!;a.aiState='idle';rt.combatActive=false;s.torchFuel=100;
  for(let i=0;i<20;i++){stepCat(cat,rt,s,6.5,10.5,0,.05,open,none);if(i<15)a.aiState='idle';stepRealtimeCombat(rt,s,6.5,10.5,0,.05,open,{...calls,onEnemyStrikeImpact:none});}return a.aiState;};
 assert.equal(seenAt(1),'chase');assert.equal(seenAt(2),'idle');
});

test('Felis: scouting passes grates, not walls, and only draws the map',()=>{
 const s=duel(4).s;s.x=7;s.y=7;s.enemies=[];
 const rings=scoutRings(s,7,7,14).flat(),beyond=rings.filter(t=>t.y>=9);
 assert.ok(beyond.length>10,'the hall behind the grate of the Bestiary');
 assert.ok(rings.every(t=>catCanPass(s,t.x,t.y)));
 const next=catSees(s,beyond);assert.ok(isExplored(next,1,7,12));assert.ok(!isExplored(s,1,7,12));
 assert.deepEqual({x:next.x,y:next.y,bag:next.bag,steps:next.steps},{x:s.x,y:s.y,bag:s.bag,steps:s.steps});
 assert.match(endCatPower(next,'scout').logs[0].text,/je zpátky/);
});

test('Felis: glowing eyes burn the undead, light the dark and go out',()=>{
 const {s}=duel(5,'wraith');s.torchFuel=0;assert.equal(effectiveLight(s),0);
 const lit=resolveCatPower(s,{id:'glow',targets:['foe']},()=>3);
 assert.ok(lit.enemies[0].hp<s.enemies[0].hp);assert.ok(effectiveLight(lit)>=45);
 assert.equal(effectiveLight(endCatPower(lit,'glow')),0);
});

test('Felis: every scroll opens a memory of three sentences, the last sentence waits at the gate',()=>{
 for(const l of [2,3,4,5] as CatLevel[]){assert.equal(CAT_MEMORIES[l]!.lines.length,3);}
 const years=[2,3,4,5].map(l=>CAT_MEMORIES[l as CatLevel]!.year);assert.deepEqual(years,[...years].sort());
 const s=duel(4).s;s.enemies=[];s.floor=-1;s.x=3;s.y=4;callCat(s);s.monastery.fuel=5;
 const up=readScroll(s);assert.equal(up.catBond!.level,5);assert.equal(CAT_LEVELS[4].name,'Paní domu');
 const note={title:'Zapečetěná brána do 3. patra · Žíla Carbunculi',body:''};
 assert.equal(gateSentence({...s,activeInscription:note}),null);assert.match(gateSentence({...up,activeInscription:note})!.latin,/ut carbo vivus/);
});

test('Panel arrows walk one square in the free view and presses add up',()=>{
 const s=createInitialGameState(1465,true),pose=createFreeCameraFromState({...s,x:7,y:10,dir:2});
 let g=padGlide(pose,null,'forward');g=padGlide(pose,g,'forward');
 for(let i=0;i<60&&stepPadGlide(pose,g,.05,open);i++);
 assert.ok(Math.abs(pose.x-7.5)<.05&&Math.abs(pose.y-12.5)<.05,`${pose.x},${pose.y}`);
 g=padGlide(pose,null,'turn_right');for(let i=0;i<60&&stepPadGlide(pose,g,.05,open);i++);
 assert.ok(Math.abs(Math.abs(pose.yaw)-Math.PI)<.05);
});

test('Felis: ?felis=N also lifts her in a continued game, once, never in one from Scriptorium',()=>{
 const g=globalThis as {window?:unknown},before=g.window;
 g.window={location:{search:'?felis=5'},localStorage:{getItem:()=>null}};
 try{
  const old=duel(1).s,next=moveIn(old);assert.equal(next.catBond!.level,5);assert.equal(old.catBond!.level,1);assert.equal(moveIn(next),next);
  const linked={...duel(1).s,launch:{ticketId:'t',companionId:'hanus',metallurgiaRara:false}} as GameState;assert.equal(moveIn(linked),linked);
  g.window={location:{search:'?felis=2'},localStorage:{getItem:()=>null}};assert.equal(moveIn(next).catBond!.level,2);
 }finally{g.window=before;}
});

const gifted=(level:CatLevel,gifts:GiftId[],species:Parameters<typeof duel>[1]='giant_rat',at?:{x:number;y:number})=>{const d=duel(level,species,at);d.s.catBond!.gifts=gifts;return d;};
test('Felis gifts: one of two after every 60 bond, only once she has the level, for good',()=>{
 const s=duel(1).s;Object.assign(s.catBond!,{bond:200,level:1,gifts:[]});assert.equal(openGift(s),null,'the scroll comes first');
 s.catBond!.level=2;assert.equal(openGift(s)!.bond,160);
 const one=chooseGift(s,'gas');assert.deepEqual(one.catBond!.gifts,['gas']);assert.equal(openGift(one),null);assert.equal(chooseGift(one,'swipe4'),one);
 assert.equal(chooseGift(s,'coin'),s,'not ahead of time');
 assert.deepEqual(CAT_GIFTS.map(g=>g.bond),[160,220,340,400,460,640,700,760]);assert.equal(new Set(GIFT_IDS).size,16);
 assert.deepEqual(validGifts(['swipe4','gas','coin','nonsense'],300),['swipe4']);
});
test('Felis gifts: each does what it says',()=>{
 const pos=[6.5,10.5] as const;
 const e=gifted(2,['eyes18','eyes2']);e.s.enemies.push({...e.s.enemies[0],id:'two',y:11});const rt=createRealtimeCombatRuntime(e.s);rt.focusedEnemyId='foe';rt.combatActive=true;
 for(const a of rt.enemies.values())a.aiState='chase';
 const cat=createCatRuntime(),order=askCat(cat,rt,e.s,'eyes',...pos,0,open);assert.ok(order&&'id' in order);assert.equal(order.targets.length,2);assert.equal(cat.cooldown.eyes,18);
 assert.equal(resolveCatPower(e.s,order).enemies.filter(x=>x.conditions.includes('blinded')).length,2);
 const g=gifted(3,['giant16','giant2']);assert.ok(askCat(cat.act?createCatRuntime():cat,g.rt,g.s,'giant',...pos,0,open));
 const calm=gifted(3,['calm5']).s;calm.calm=50;assert.equal(resolveCatPower(calm,{id:'roar',targets:[]}).calm,55);
 const ghost=gifted(4,['still_ghost'],'wraith');askCat(createCatRuntime(),ghost.rt,ghost.s,'still',...pos,0,open);assert.equal(ghost.rt.enemies.get('foe')!.aiState,'staggered');
 const long=gifted(4,['still35']);askCat(createCatRuntime(),long.rt,long.s,'still',...pos,0,open);assert.equal(long.rt.enemies.get('foe')!.stateDuration,3.5);
 const rat=gifted(2,['rats']),seen:CatEvent[]=[];const c=createCatRuntime();for(let i=0;i<20;i++)stepCat(c,rat.rt,rat.s,...pos,0,.05,open,x=>seen.push(x));
 assert.deepEqual(seen.filter(x=>x.kind==='dread'),[{kind:'dread',enemyId:'foe'}]);assert.ok(resolveCatGift(rat.s,{kind:'dread',enemyId:'foe'}).enemies[0].conditions.includes('frightened'));
 const gas=gifted(2,['gas']).s;gas.enemies=[];gas.floor=2;gas.x=5;gas.y=2;gas.floors[2].tiles[4][5]={kind:'gas'};callCat(gas);const smell:CatEvent[]=[],k=createCatRuntime(),none2=createRealtimeCombatRuntime(gas);
 for(let i=0;i<5;i++)stepCat(k,none2,gas,5.5,2.5,Math.PI/2,.05,open,x=>smell.push(x));assert.deepEqual(smell,[{kind:'gas'}]);
 const herb=gifted(3,['herb']).s,got=resolveCatGift(herb,{kind:'find'});assert.equal(got.catBond!.pocket.bandage,1);assert.equal(got.catBond!.trip.found,true);
 assert.equal(pocketPlaces({level:2,gifts:['pocket2']}),22);
 const lost=gifted(1,['save2']).s;lost.catBond!.level=1;lost.catBond!.pocket={torch_resin:5,bread:5,antimony:1};assert.equal(Object.keys(pocketSaved(lost)).length,3);
 const home=gifted(5,['coin']).s;Object.assign(home,{enemies:[],floor:-1,x:3,y:4,expeditionStarted:true});const coins=home.grose;assert.equal(finishExpeditionReturn(home).grose,coins+8);
});
test('Felis gifts: they come from Scriptorium in the address and go back in the result',()=>{
 const q='?expedition=abcdef-1&seed=5&mercenary=hanus&catname=Mica&coat=black&cat=420,3,playful,0&scrolls=isidorus,vitriacus&lore=&gifts=gas,pocket2,eyes2,coin';
 const bond=parseLinkedExpedition(q)!.launch.cat!.bond!;assert.deepEqual([...bond.gifts!].sort(),['coin','eyes2','gas','pocket2']);
 const s=duel(1).s;joinCat(s,{...bond,name:'Mica',coat:'black'});assert.deepEqual(s.catBond!.gifts,['gas','pocket2','eyes2'],'the coin is not opened yet');
 Object.assign(s,{mode:'gameover',outcome:'retreat',expeditionId:'abcdef-1'});assert.deepEqual(buildExpeditionResult(s)!.cat!.gifts,['gas','pocket2','eyes2']);
 assert.ok(!('gifts' in parseLinkedExpedition(q.replace(/&gifts.*/,''))!.launch.cat!.bond!)||parseLinkedExpedition(q.replace(/&gifts.*/,''))!.launch.cat!.bond!.gifts!.length===0);
 assert.equal(BOND_MAX,1000);
});
