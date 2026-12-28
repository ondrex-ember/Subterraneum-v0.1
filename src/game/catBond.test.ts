import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,createMonasteryVisit,finishExpeditionReturn,interactDungeon} from './engine';
import {CAT_LEVELS,LORE,POCKET_PER_LEVEL,SCROLL_IDS,SCROLLS,WHISPERS,answerWhisper,catBondNow,chooseWhisper,feedCat,nextCatLevel,readScroll,strokeCat,tripGain,validCatBond,witnessCat} from './catBond';
import {HOME_KEY,LOCAL_CHEST,moveIn,rememberHome} from './homeKeep';
import {FREE_SUPPLIES,leftOutside,moveStock,placesUsed,pocketSaved,storeItems} from './stores';
import {applyLinkedLaunch,buildExpeditionResult} from './expeditionResult';
import {parseLinkedExpedition} from './scriptoriumLink';
import {loadExpeditionState,saveExpeditionState} from './saveState';
import {LANDMARKS} from './world/caveData';
import {ROOM_NOTES} from './world/worldLayout';
import {getChunk} from './world/worldStore';
import {reconcileFriendlyCat} from './friendlyCat';
import type {GameState} from './types';

function memory(fn:(m:Map<string,string>)=>void){
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
}
const LINK='expedition=abc-12345&seed=77&mercenary=hanus&torches=2&bread=1&player=29,13,1,600&man=43,12,1,600,3,0';
const linked=(extra:string)=>{const l=parseLinkedExpedition('?'+LINK+extra)!;return applyLinkedLaunch(createInitialGameState(l.seed,true,l.mercenary),l.launch);};
const CAT='&catname=B%C4%9B%C5%A1ka&coat=gingerTabby&cat=95,1,hunting,0&scrolls=&lore=bertold';
const home=(s:GameState)=>{const n=structuredClone(s);n.floor=-1;n.x=3;n.y=5;n.dir=0;return reconcileFriendlyCat(n);};
const facing=(s:GameState)=>{const n=home(s);n.x=31;n.y=5;n.dir=2;return interactDungeon(reconcileFriendlyCat(n)).state;};

test('every text and scroll of the bond really exists in the dungeon',()=>{
 const s=createInitialGameState(1465,true),titles=new Set<string>([...LANDMARKS.map(l=>l.title),...Object.values(ROOM_NOTES).map(n=>n.title),...Object.values(s.floors).flatMap(f=>f.tiles.flat().map(t=>t.note?.title??''))]);
 for(const title of Object.keys(LORE))assert.ok(titles.has(title),title);
 assert.deepEqual(Object.values(LORE).flatMap(l=>l.scroll??[]).sort(),[...SCROLL_IDS].sort());
 assert.deepEqual(CAT_LEVELS.flatMap(l=>l.scroll??[]),SCROLL_IDS);
 // The two deep scrolls lie in rooms that every map has.
 for(const seed of [1,77,1465,99991])for(const [cx,cy,title] of [[1,-1,'Zapomenutá kaple'],[1,3,'Opuštěná kovárna']] as const){
  const w=createInitialGameState(seed,true).world;assert.ok(getChunk(w,cx,cy).tiles.some(t=>t.kind==='inscription'&&t.note?.title===title),title+seed);
 }
});
test('the bond grows by at most 20 for one expedition and never touches the dice',()=>{
 const s=linked(CAT);assert.equal(s.catBond!.name,'Běška');assert.equal(s.friendlyCat!.following,true);
 assert.equal(catBondNow(s.catBond!),95);
 const read=structuredClone(s);read.activeInscription={title:'Boží muka u stezky k Moravě · Chronicon 1465',body:''};
 let n=witnessCat(read,s);assert.equal(n.rngState,s.rngState);assert.deepEqual(n.bag,s.bag);
 assert.deepEqual([n.catBond!.scrolls,n.catBond!.lore,tripGain(n.catBond!)-(n.catBond!.whisper!.id==='inscription'?3:0)],[['isidorus'],['bertold','shrine'],6]);
 assert.equal(witnessCat(structuredClone(n),n).catBond!.lore.length,2,'the same text only once');
 const won=structuredClone(n);won.activeInscription=null;won.enemies[0].defeated=true;n=witnessCat(won,n);
 n=strokeCat(n);assert.equal(strokeCat(n),n);
 n.catBond!.whisper={id:'mercy',count:1};assert.equal(tripGain(n.catBond!),20);
 assert.equal(answerWhisper(n,'no'),n,'done is done');
 const known=structuredClone(s);known.activeInscription={title:'Nápis opata Bertolda (L. P. 1241)',body:''};
 assert.equal(witnessCat(known,s).catBond!.trip.lore,undefined,'a text known from before brings nothing');
});
test('a refused whisper brings nothing and can be taken back; the deep ones need a pickaxe',()=>{
 let s=linked(CAT);s.catBond!.whisper={id:'mercy',count:0};
 s=answerWhisper(s,'no');const spared=structuredClone(s);spared.enemies[0].defeated=spared.enemies[0].spared=true;
 assert.equal(witnessCat(spared,s).catBond!.whisper!.count,0);
 s=answerWhisper(s,'yes');const again=structuredClone(s);again.enemies[0].defeated=again.enemies[0].spared=true;
 assert.equal(witnessCat(again,s).catBond!.whisper!.count,1);
 for(let seed=1;seed<40;seed++){const g=createInitialGameState(seed,true);assert.ok(!WHISPERS[chooseWhisper(g,[]).id].deep);}
 const all=Object.values(LORE).map(l=>l.id);
 const g=createInitialGameState(5,true);g.bag.iron_pickaxe=1;const seen=new Set<string>();
 for(let seed=1;seed<60;seed++)seen.add(chooseWhisper({...g,seed},[]).id);assert.equal(seen.size,6);
 for(let seed=1;seed<60;seed++)assert.notEqual(chooseWhisper({...g,seed},all).id,'inscription');
});
test('raw meat answers the whisper even after she was stroked',()=>{
 let s=linked(CAT);s.catBond!.whisper={id:'meat',count:0};s=strokeCat(s);
 s.bag.raw_meat=2;s.bag.cooked_meat=1;assert.equal(feedCat(s,'cooked_meat'),s);
 s=feedCat(s,'raw_meat');assert.equal(s.bag.raw_meat,1);assert.equal(s.catBond!.whisper!.count,1);assert.equal(feedCat(s,'raw_meat'),s);
});
test('a level asks for the bond, the scroll and the fire, and widens the pocket',()=>{
 let s=home(linked(CAT));assert.equal(readScroll(s),s);
 s.catBond!.scrolls.push('isidorus');assert.equal(nextCatLevel(s)!.ready,false,'95 is not 100');
 s=strokeCat(s);s.catBond!.trip.deed=true;assert.equal(nextCatLevel(s)!.ready,true);
 const cold=structuredClone(s);cold.monastery.fuel=0;assert.equal(readScroll(cold),cold);
 const below=structuredClone(s);below.floor=1;below.x=3;below.y=8;assert.equal(readScroll(reconcileFriendlyCat(below)).catBond!.level,1);
 s=readScroll(s);assert.equal(s.catBond!.level,2);
 s.bag.cave_stone=8*30;s=moveStock(s,'pocket','cave_stone',9999,'store');
 assert.equal(placesUsed(s.catBond!.pocket),2*POCKET_PER_LEVEL);assert.equal(s.bag.cave_stone,8*10);
});
test('the pocket is closed in a fight, refuses the ember and counts among the things carried home',()=>{
 let s=linked(CAT);s.bag.ember_coal=1;s.bag.pavise=1;s.bag.antimony=1;
 assert.equal(moveStock(s,'pocket','ember_coal',1,'store'),s);assert.equal(moveStock(s,'pocket','flint_steel',1,'store'),s);
 const fight={...s,activeEnemyId:s.enemies[0].id};assert.equal(moveStock(fight,'pocket','pavise',1,'store'),fight);
 s=moveStock(s,'pocket','pavise',1,'store');s=moveStock(s,'pocket','antimony',1,'store');assert.equal(s.bag.pavise,undefined);
 const back=buildExpeditionResult({...s,mode:'gameover',outcome:'retreat'})!;assert.deepEqual([back.items!.pavise,back.items!.antimony],[1,1]);
 // Level 1 = the first place only.
 assert.deepEqual(pocketSaved(s),{pavise:1});
 const lost=buildExpeditionResult({...s,mode:'gameover',outcome:'defeat',injuryDays:1})!;assert.deepEqual(lost.items,{pavise:1});assert.equal(lost.grose,0);
 assert.equal(lost.cat!.level,1);
});
test('used supplies stay used after a defeat even when the rest is in the pocket',()=>{
 let s=linked(CAT);assert.equal(s.bag.torch_resin,2);s=moveStock(s,'pocket','torch_resin',1,'store');s.bag.torch_resin=0;delete s.bag.torch_resin;
 assert.equal(buildExpeditionResult({...s,mode:'gameover',outcome:'defeat',injuryDays:1})!.items!.torch_resin,-1);
});
test('the chest keeps cave things, saves finds from a defeat and only fills up the free supplies',()=>{
 let s=linked(CAT+'&chest=24&stored=bandage.2,tallow.7,raw_meat.4,pavise.1,nonsense.3');
 assert.deepEqual(s.monastery.chest,{places:24,items:{bandage:2,tallow:7}});assert.equal(s.bag.bandage,1);assert.equal(s.startedWith!.items.bandage,1);
 s.bag.pavise=1;s.bag.animal_hide=3;s.bag.raw_meat=1;
 assert.equal(moveStock(s,'chest','pavise',1,'store'),s,'only at the chest');
 s=facing(s);assert.equal(s.activeInscription!.facility,'chest');
 assert.equal(moveStock(s,'chest','raw_meat',1,'store'),s);
 s=moveStock(s,'chest','pavise',1,'store');assert.deepEqual(leftOutside(s),['Kůže'],'the free supplies come back by themselves');
 s=moveStock(s,'chest','animal_hide',99,'store');assert.deepEqual(leftOutside(s),[]);
 assert.deepEqual(leftOutside({...s,bag:{...s.bag,bandage:2}}),['Bylinný obvaz'],'one more than the next start gives');
 for(const id of Object.keys(FREE_SUPPLIES) as (keyof typeof FREE_SUPPLIES)[])assert.equal(createInitialGameState().bag[id],FREE_SUPPLIES[id]);
 const lost=buildExpeditionResult({...s,mode:'gameover',outcome:'defeat',injuryDays:1})!;
 assert.equal(lost.items!.pavise,1);assert.deepEqual(lost.chest,{bandage:2,tallow:7,animal_hide:3});
});
test('without a chest there is only a paler square; without a bond she stays the black stray',()=>{
 let s=facing(linked(''));assert.equal(s.catBond!.locked,true);assert.equal(s.monastery.chest,undefined);
 s.bag.tallow=2;assert.equal(moveStock(s,'chest','tallow',1,'store'),s);assert.equal(moveStock(s,'pocket','tallow',1,'store'),s);
 assert.equal(strokeCat(s),s);const r=buildExpeditionResult({...s,mode:'gameover',outcome:'retreat'})!;assert.equal(r.cat,undefined);assert.equal(r.chest,undefined);
 const named=linked('&catname=Micka&coat=greyTabby');assert.deepEqual([named.catBond!.name,named.catBond!.coat,named.catBond!.locked],['Micka','greyTabby',true]);
 assert.equal(linked('&catname=X&cat=5000,9,x,1').catBond!.locked,true,'nonsense gives no bond');
});
test('a standalone game remembers the bond and the chest, an older save gets both',()=>memory(m=>{
 let s=moveIn(createMonasteryVisit(7));assert.equal(s.catBond!.bond,0);assert.equal(s.monastery.chest!.places,LOCAL_CHEST);assert.equal(moveIn(s),s);
 s.expeditionStarted=true;s=strokeCat(s);s.bag.tallow=3;s=facing(s);s=moveStock(s,'chest','tallow',3,'store');s=moveStock(s,'chest','bandage',2,'store');
 rememberHome(finishExpeditionReturn(s));assert.ok(m.get(HOME_KEY));
 const again=moveIn(createInitialGameState(8,true));
 assert.equal(again.catBond!.bond,3);assert.equal(again.friendlyCat!.following,true);assert.deepEqual(storeItems(again,'chest'),{bandage:2,tallow:3});assert.equal(again.bag.bandage,1);
 assert.equal(saveExpeditionState(again),true);assert.deepEqual(loadExpeditionState()!.catBond,again.catBond);
 const old=structuredClone(again);delete old.catBond;delete old.monastery.chest;old.floors[-1].tiles[5][31]={kind:'floor'};old.floors[-1].tiles[2][0]={kind:'wall'};old.steps=12;old.bag.bandage=3;
 saveExpeditionState(old);const loaded=moveIn(loadExpeditionState()!);
 assert.equal(loaded.floors[-1].tiles[5][31].wallFacility!.facility,'chest');assert.equal(loaded.bag.bandage,3);assert.ok(validCatBond(loaded.catBond));
 m.set(HOME_KEY,'{"cat":{"bond":1e9}}');assert.equal(moveIn(createInitialGameState(9,true)).catBond!.bond,0);
}));
test('only the scrolls checked against a source carry Latin',()=>{
 assert.deepEqual(SCROLL_IDS.filter(id=>SCROLLS[id].latin),['isidorus','vitriacus','cantimpratensis']);
});
test('a named cat goes along even without the research, a strange one waits in the Foculus',()=>{
 const own=linked('&catname=Micka&coat=greyTabby'),strange=linked('');
 assert.equal(own.catBond!.name,'Micka');assert.equal(own.catBond!.locked,true);assert.equal(own.friendlyCat!.following,true);assert.equal(own.friendlyCat!.floor,own.floor);
 assert.equal(strange.catBond!.locked,true);assert.equal(strange.friendlyCat!.following,false);
});
