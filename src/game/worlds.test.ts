import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,moveParty} from './engine';
import {SANCTUM} from './world/caveData';
import {KEPT_WORLDS,awaitWorld,descend,holdWorld,leaveWorld,travel,travelBlocker,worldId,worldName} from './worlds';
import {LAYERS,LIFE,LIGHTS,SHAPES,STONES,WATERS,distinct,drawRecipe,recipeName,recipeOf,seedOf,weights,type Omen,type Recipe} from './world/recipe';
import {generateChunk,getPortal} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {forageAnchors} from './world/caveForage';
import {ROOM_LAYOUTS,worldLayout} from './world/worldLayout';
import {CHUNK,DIRS,caveChunk,edgeTile,rng32,tileIndex} from './world/coords';
import {canCollectWorldLoot,deepFoesToday,getChunk,isExplored,markDefeated,noteDeepLoot,patchTile,revealAt,syncWorldEnemies,tileAt} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {emptyQuests} from './quests/questProgress';
import {generateOffers} from './quests/storylets';
import type {GameState} from './types';

const RECIPES:Recipe[]=SHAPES.flatMap((shape,i)=>WATERS.flatMap((water,j)=>LIFE.map((life,k)=>({shape,water,life,light:LIGHTS[(i+j+k)%4],stone:STONES[(i+k)%5]}))));

test('a recipe is read back from the seed; every world has a name of its own words',()=>{
 for(const [i,r] of RECIPES.entries()){const seed=seedOf(r,i*37);assert.ok(Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff);assert.deepEqual(recipeOf(seed,3),r);assert.match(recipeName(r),/^[A-ZÁČĎÉÍŇÓŘŠŤÚŽ][a-záčďéěíňóřšťúůýž ]+$/);}
 assert.equal(recipeOf(1465,2).shape,'domes');assert.equal(recipeOf(1465,2).water,'dry');
});
test('two worlds in a row always differ in two layers, one of them seen at first glance',()=>{
 const random=rng32(7),omens:(Omen|undefined)[]=[undefined,{weather:'rain',season:'autumn'},{weather:'snow',season:'winter'},{weather:'clear',season:'summer'},{weather:'fog',season:'spring'}];
 const seen=new Set<string>();let last=recipeOf(1465,2) as Recipe;
 for(let i=0;i<2000;i++){const next=drawRecipe(last,omens[i%5],random);assert.ok(distinct(last,next));seen.add(LAYERS.map(l=>next[l]).join());last=next;}
 assert.ok(seen.size>800,'different recipes: '+seen.size);
 const share=(o:Omen,test:(r:Recipe)=>boolean)=>{let n=0;for(let i=0;i<1500;i++)if(test(drawRecipe(recipeOf(1465,2),o,random)))n++;return n/1500;};
 assert.ok(share({weather:'rain',season:'autumn'},r=>r.water!=='dry')>share({weather:'clear',season:'autumn'},r=>r.water!=='dry')+.15,'rain brings water');
 for(const o of omens)for(const table of Object.values(weights(o)))assert.ok(Object.values(table).every(n=>n>0),'no option is ever ruled out');
});
test('every chunk of every kind of world holds together: ways through, foes on dry ground, something to gather',()=>{
 for(const [i,r] of RECIPES.entries()){
  const seed=seedOf(r,i*91+5);
  for(const [cx,cy] of [[0,-1],[2,0],[1,2],[-1+(i%3),-2],[3,2],[-4,i%5]] as const){
   if(caveChunk(cx,cy))continue;
   const c=generateChunk(seed,3,cx,cy),where=`${recipeName(r)} ${cx},${cy}`,open=c.tiles.map(t=>t.kind!=='wall');
   const start=open.indexOf(true),todo=[start],reached=new Set(todo);
   while(todo.length){const k=todo.pop()!,x=k%CHUNK,y=k/CHUNK|0;for(const [u,v] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(u>=0&&v>=0&&u<CHUNK&&v<CHUNK){const n=tileIndex(u,v);if(open[n]&&!reached.has(n)){reached.add(n);todo.push(n);}}}
   assert.equal(reached.size,open.filter(Boolean).length,where+': one piece');
   for(const d of DIRS){const p=getPortal(seed,3,cx,cy,d);if(p<0)continue;const [x,y]=edgeTile(d,p);assert.ok(open[tileIndex(x,y)],where+': portal');}
   const foes=chunkEnemies(seed,3,cx,cy,c.tiles),at=new Set(foes.map(e=>e.x+','+e.y));assert.equal(at.size,foes.length,where);
   for(const e of foes)assert.equal(c.tiles[tileIndex(e.x-cx*CHUNK,e.y-cy*CHUNK)].kind,'floor',where+': '+e.sprite);
  }
  const first=new Set([[0,-1],[2,0],[1,2]].flatMap(([cx,cy])=>forageAnchors(seed,3,cx,cy,generateChunk(seed,3,cx,cy).tiles).map(a=>a.kind)));
  assert.equal(first.size,5,recipeName(r)+': all to gather behind the first exits');
  const rooms=new Set<string>();for(let y=-2;y<=3;y++)for(let x=-2;x<=3;x++)if(!caveChunk(x,y))rooms.add(worldLayout(seed,x,y,3));
  for(const l of ROOM_LAYOUTS)assert.ok(rooms.has(l),recipeName(r)+': '+l);
 }
});

const RAIN:Omen={weather:'rain',season:'autumn'};
/** A party that has walked north of the halls in its first world, with traces in both. */
function traveller():GameState{
 const s=createInitialGameState(1465,true);s.omen=RAIN;s.world.breached=true;s.world.devoted=true;s.floor=3;s.x=8;s.y=-3;
 revealAt(s,3,8,-3,1);revealAt(s,3,8,20,1);
 patchTile(s,8,-3,{chalkMark:true});patchTile(s,8,24,{chalkMark:true});
 s.world.fires={'11,8':{x:11,y:8,stage:'camp',burnUntil:90},'7,-5':{x:7,y:-5,stage:'fire',burnUntil:40}};s.world.forageClock=12;
 s.containers.push({id:'drop_a',kind:'dropped_pack',label:'Odložená výbava',subtitle:'',floor:3,x:8,y:-3,items:[],looted:false},{id:'drop_b',kind:'dropped_pack',label:'Odložená výbava',subtitle:'',floor:3,x:8,y:22,items:[],looted:false});
 syncWorldEnemies(s);return s;
}
test('another world from the menu: the halls and the party stay, everything beyond is new, and the way back finds all as it was',()=>{
 const s=traveller(),first=worldId(s.world),a=travel(s,'new');
 assert.notEqual(worldId(a.world),first);assert.equal(a.world.generatorVersion,3);assert.deepEqual(a.world.omen,RAIN);
 assert.deepEqual([a.floor,a.x,a.y],[3,8,25]);assert.deepEqual(a.bag,s.bag);assert.equal(a.party.player.hp,s.party.player.hp);assert.equal(a.steps,s.steps);assert.equal(a.rngState,s.rngState);
 assert.ok(a.world.breached&&a.world.devoted);
 assert.equal(tileAt(a,3,8,24)?.chalkMark,true);assert.ok(isExplored(a,3,8,20));assert.ok(a.world.fires?.['11,8']);assert.ok(a.containers.some(c=>c.id==='drop_b'));
 assert.notEqual(tileAt(a,3,8,-3)?.chalkMark,true);assert.ok(!isExplored(a,3,8,-3));assert.ok(!a.world.fires?.['7,-5']);assert.ok(!a.containers.some(c=>c.id==='drop_a'));
 assert.equal(a.worlds!.length,1);
 a.world.forageClock=100;revealAt(a,3,8,-6,1);
 const second=worldId(a.world),b=travel(a,first);
 assert.equal(worldId(b.world),first);assert.equal(tileAt(b,3,8,-3)?.chalkMark,true);assert.ok(b.world.fires?.['7,-5']);assert.ok(b.containers.some(c=>c.id==='drop_a')&&b.containers.some(c=>c.id==='drop_b'));
 assert.equal(b.world.forageClock,100,'time runs on everywhere');assert.deepEqual(b.worlds!.map(k=>worldId(k.world)),[second]);
 assert.equal(s.worlds,undefined,'the state it came from is untouched');
});
test('going up and down again opens another world; walking about in between does not',()=>{
 const step=(from:GameState)=>{const s=structuredClone(from);s.floor=SANCTUM.floor;s.x=SANCTUM.portal.x;s.y=SANCTUM.portal.y-1;s.dir=2;s.floors[SANCTUM.floor].tiles[SANCTUM.portal.y][SANCTUM.portal.x].kind='breach';return moveParty(s,'forward').state;};
 const s=traveller(),same=step(s);assert.equal(same.floor,3);assert.equal(worldId(same.world),worldId(s.world));
 leaveWorld(s);const other=step(s);assert.notEqual(worldId(other.world),worldId(s.world));assert.ok(!other.world.left);
 assert.ok(other.logs.some(l=>l.text.includes('Průlom se otevřel jinam')));
 const fresh=awaitWorld(createInitialGameState(1465,true));fresh.world.breached=true;descend(fresh);
 assert.equal(fresh.world.generatorVersion,3);assert.deepEqual(fresh.worlds,[],'a world nobody saw is not filed');
});
test('a job in hand leads back to its own world, and waits there when the party goes elsewhere',()=>{
 const s=traveller();s.x=8;s.y=24;s.quests={...emptyQuests(),modeEnabled:true};
 const [quest]=generateOffers(s);assert.ok(quest);quest.status='active';s.quests.active=[quest];
 const node=quest.nodes[quest.currentNodeId];node.stepLimit=50;node.startedAtStep=s.steps;s.steps+=20;
 const back=structuredClone(s);leaveWorld(back);descend(back);assert.equal(worldId(back.world),worldId(s.world));assert.ok(back.logs[0].text.includes('Rozdělaná zakázka'));
 const away=travel(s,'new');assert.equal(away.quests!.active.length,0);away.steps+=500;
 const again=travel(away,worldId(s.world)),n=again.quests!.active[0].nodes[quest.currentNodeId];
 assert.equal(again.steps-n.startedAtStep!,20,'the countdown stood still');
 const offers=generateOffers({...away,x:8,y:24});assert.ok(offers.length>0,'a new world has jobs of its own');
});
test('five worlds are kept, held ones longest; a save carries them and drops only a broken one',()=>{
 let s=travel(traveller(),'new');const held=worldId(s.world);revealAt(s,3,8,-3,1);s=holdWorld(s,held,true);assert.ok(s.worldHeld);
 for(let i=0;i<8;i++){s=travel(s,'new');revealAt(s,3,8,-3,1);}
 assert.equal(s.worlds!.length,KEPT_WORLDS);const k=s.worlds!.find(k=>worldId(k.world)===held);assert.ok(k?.held);assert.ok(!s.worldHeld);
 assert.equal(new Set([worldId(s.world),...s.worlds!.map(k=>worldId(k.world))]).size,KEPT_WORLDS+1);
 const store=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}}};
 try{
  assert.ok(saveExpeditionState(s));let l=loadExpeditionState()!;assert.deepEqual(l.worlds!.map(k=>worldId(k.world)),s.worlds!.map(k=>worldId(k.world)));assert.deepEqual(l.world.omen,s.world.omen);
  const [key,raw]=[...store].find(([,v])=>v.includes('"worlds"'))!,broken=JSON.parse(raw);broken.worlds[1].world.seed='x';store.set(key,JSON.stringify(broken));
  l=loadExpeditionState()!;assert.ok(l);assert.equal(l.worlds!.length,KEPT_WORLDS-1);
 }finally{delete (globalThis as any).window;}
});
test('supplies and experience of the deep are counted by the day, not by the world',()=>{
 let s=traveller();for(let i=0;i<8;i++){assert.ok(canCollectWorldLoot(s));noteDeepLoot(s);}
 assert.ok(!canCollectWorldLoot(s));s=travel(s,'new');assert.ok(!canCollectWorldLoot(s),'a new world brings nothing extra');
 const foe={...s.enemies[0],id:'w:9,9:40',floor:3 as const};const n=deepFoesToday(s);markDefeated(s,foe);assert.equal(deepFoesToday(s),n+1);
 s=travel(s,'new');assert.equal(deepFoesToday(s),n+1);
 s.spoils!.day='2020-01-01';assert.ok(canCollectWorldLoot(s));assert.equal(deepFoesToday(s),0);
});
test('no way elsewhere from a fight, before the Průlom is open, or on an errand of Scriptorium',()=>{
 const s=traveller();assert.equal(travelBlocker(s),null);
 assert.ok(travelBlocker({...s,activeEnemyId:'x'}));assert.ok(travelBlocker({...s,world:{...s.world,breached:false}}));
 const sent={...s,launch:{ticketId:'t',companionId:'c',metallurgiaRara:false}};assert.ok(travelBlocker(sent));assert.equal(travel(sent,'new'),sent);
 assert.equal(worldName(s.world),'Stará jeskyně');assert.equal(travel(s,'3:404').x,s.x);
});
