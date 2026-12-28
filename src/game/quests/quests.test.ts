import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,isPassable} from '../engine';
import {CHUNK,VECTORS,caveChunk,chunkKey,chunkOf,localOf,tileIndex} from '../world/coords';
import {chunkEnemies} from '../world/populate';
import {forageAnchors} from '../world/caveForage';
import {LAYOUT_NAMES,type WorldLayout} from '../world/worldLayout';
import {chunkCacheSize,clearChunkCache,createWorld,getChunk} from '../world/worldStore';
import type {DungeonTile,GameState} from '../types';
import {PLACES,SURVEY,directionWords,renderTemplate} from './questTemplates';
import {FARTHEST_RING,SCAN_LIMIT,analyzeTiles,ringChunks,ringOf,scanAffordances} from './questSites';
import {REFUGE,generateSurvey,questRng,validateQuest} from './generateQuest';
import type {Quest,QuestSite} from './questTypes';

const base=createInitialGameState();
/** A game whose cave was grown from `seed`; only the world differs from a new game. */
const game=(seed:number):GameState=>({...base,world:createWorld(seed)});
const siteOf=(q:Quest):QuestSite=>{const o=q.nodes.go.objective;assert.equal(o.kind,'reach');return (o as Extract<typeof o,{kind:'reach'}>).site;};
const seedOf=(k:number)=>1465+k*991;

test('the names follow the rooms, and every text renders for every place',()=>{
  for(const layout of Object.keys(LAYOUT_NAMES) as WorldLayout[]){
    const site=PLACES[layout];
    assert.equal(site.nom,LAYOUT_NAMES[layout].toLocaleLowerCase('cs'),layout);
    for(const template of [SURVEY.title,SURVEY.go,SURVEY.sketch,...SURVEY.intros,...SURVEY.outros]){
      const text=renderTemplate(template,{site,dir:'na sever'});
      assert.ok(text&&!/[{}]/.test(text),`${layout}: ${text}`);
    }
  }
  assert.equal(renderTemplate('{site.Nom} a {site.gen}',{site:PLACES.chapel}),'Zapomenutá kaple a zapomenuté kaple');
  assert.throws(()=>renderTemplate('{who}',{}),/placeholder/);
  assert.throws(()=>renderTemplate('{site.voc}',{site:PLACES.dome}),/placeholder/);
  assert.deepEqual([directionWords(0,-9),directionWords(9,0),directionWords(0,9),directionWords(-9,0)],['na sever','na východ','na jih','na západ']);
});

test('the same seed and serial give the same quest, whatever was looked at before',()=>{
  const first=generateSurvey(game(386),1)!.quest;
  clearChunkCache();
  generateSurvey(game(35),4);getChunk(createWorld(386),4,4);
  assert.deepEqual(generateSurvey(game(386),1)!.quest,first);
  assert.equal(first.id,'q:1:1');
  const places=new Set(Array.from({length:20},(_,n)=>{const s=siteOf(generateSurvey(game(386),n+1)!.quest);return `${s.x},${s.y}`;}));
  assert.ok(places.size>10,`only ${places.size} places in 20 quests`);
});

test('a thousand caves, ten quests each: sound graphs on free dry floor, at most twelve chunks read',()=>{
  let most=0;
  for(let k=0;k<1000;k++){
    const state=game(seedOf(k)),{seed,generatorVersion}=state.world;
    for(let serial=1;serial<=10;serial++){
      const made=generateSurvey(state,serial);
      assert.ok(made,`seed ${seed} serial ${serial}`);
      most=Math.max(most,made.scan.generated);
      assert.deepEqual(validateQuest(made.quest),[],`seed ${seed} serial ${serial}`);
      const site=siteOf(made.quest),cx=chunkOf(site.x),cy=chunkOf(site.y);
      const ring=ringOf(cx,cy);assert.ok(ring>=1&&ring<=2,`ring ${ring}`);
      const tiles=getChunk(state.world,cx,cy).tiles,tile=tiles[tileIndex(localOf(site.x),localOf(site.y))];
      assert.ok(tile.kind==='floor'&&!tile.loot&&!tile.note,`seed ${seed}: ${tile.kind} at ${site.x},${site.y}`);
      assert.ok(!chunkEnemies(seed,generatorVersion,cx,cy,tiles).some(e=>e.x===site.x&&e.y===site.y),`seed ${seed}: enemy on the goal`);
      assert.ok(!forageAnchors(seed,generatorVersion,cx,cy,tiles).some(f=>f.tx===site.x&&f.ty===site.y),`seed ${seed}: forage on the goal`);
    }
  }
  assert.ok(most<=SCAN_LIMIT,`${most} chunks`);
});

/** Every square that can be walked to from the refuge, within `ring` chunks of the hand-made cave. */
function reachable(state:GameState,ring:number):Set<string>{
  const low=-ring*CHUNK,high=(2+ring)*CHUNK-1;
  const open=(x:number,y:number)=>isPassable(getChunk(state.world,chunkOf(x),chunkOf(y)).tiles[tileIndex(localOf(x),localOf(y))]);
  const seen=new Set([`${REFUGE.x},${REFUGE.y}`]),queue=[[REFUGE.x,REFUGE.y]];
  for(let i=0;i<queue.length;i++)for(const [dx,dy] of VECTORS){
    const x=queue[i][0]+dx,y=queue[i][1]+dy,key=`${x},${y}`;
    if(x<low||y<low||x>high||y>high||seen.has(key)||!open(x,y))continue;
    seen.add(key);queue.push([x,y]);
  }
  return seen;
}
test('every goal can be walked to from the refuge',()=>{
  let goals=0,lost=0;
  for(let k=0;k<200;k++){
    const state=game(seedOf(k)),walk=reachable(state,3);
    for(let serial=1;serial<=10;serial++){
      const s=siteOf(generateSurvey(state,serial)!.quest);
      goals++;if(!walk.has(`${s.x},${s.y}`))lost++;
    }
  }
  assert.equal(lost,0,`${lost} of ${goals}`);
});

test('making a quest changes nothing: not the dice, the world, the enemies or the chunk cache',()=>{
  clearChunkCache();
  const state=game(386);getChunk(state.world,0,0);
  const before=structuredClone(state),cached=chunkCacheSize();
  generateSurvey(state,1);generateSurvey(state,2);
  assert.deepEqual(state,before);
  assert.equal(chunkCacheSize(),cached);
});

test('water is waded, never aimed at; a walled-in pocket is never offered',()=>{
  const floor=():DungeonTile=>({kind:'floor'});
  // A room open to the whole edge, a pond at 5..10 with a dry square at (7,7) in it.
  const pond=Array.from({length:CHUNK*CHUNK},floor);
  for(let y=5;y<=10;y++)for(let x=5;x<=10;x++)pond[tileIndex(x,y)]={kind:'water'};
  pond[tileIndex(7,7)]=floor();
  const wet=analyzeTiles(pond,()=>false);
  assert.ok(wet.hasWater);
  assert.ok(wet.clean.every(c=>pond[c.index].kind==='floor'));
  assert.ok(wet.clean.some(c=>c.index===tileIndex(7,7)),'an island can be waded to');
  // The same square shut in by rock can not be reached at all.
  const walled=pond.map(t=>t.kind==='water'?{kind:'wall'} as DungeonTile:t);
  assert.ok(!analyzeTiles(walled,()=>false).clean.some(c=>c.index===tileIndex(7,7)));
  assert.ok(!analyzeTiles(pond,i=>i===tileIndex(1,1)).clean.some(c=>c.index===tileIndex(1,1)),'a taken square');
});

const explore=(state:GameState,from:number,to:number)=>{
  for(const {cx,cy} of ringChunks(from,to))state.world.explored[chunkKey(cx,cy)]='f'.repeat(64);
};
test('when the surroundings are used up the search moves out, and ends',()=>{
  const state=game(386);explore(state,1,2);
  for(let serial=1;serial<=20;serial++){
    const made=generateSurvey(state,serial)!,s=siteOf(made.quest);
    assert.ok(ringOf(chunkOf(s.x),chunkOf(s.y))>=3);
    assert.ok(made.scan.generated<=SCAN_LIMIT);
  }
  explore(state,3,FARTHEST_RING);
  assert.equal(generateSurvey(state,1),null);
});

test('a stronger hero is sent further, and a square already used is left alone',()=>{
  const state=game(386);
  const veteran={...state,party:{...state.party,player:{...state.party.player,level:3 as const}}};
  for(let serial=1;serial<=20;serial++){
    const s=siteOf(generateSurvey(veteran,serial)!.quest),ring=ringOf(chunkOf(s.x),chunkOf(s.y));
    assert.ok(ring>=3&&ring<=5,`ring ${ring}`);
  }
  const first=siteOf(generateSurvey(state,1)!.quest),key=`${first.x},${first.y}`;
  const scan=scanAffordances(state,questRng(386,1,0),3,new Set([key]));
  assert.ok(scan.chunks.every(c=>!caveChunk(c.cx,c.cy)&&!c.clean.some(t=>`${t.x},${t.y}`===key)));
  const second=siteOf(generateSurvey(state,1,new Set([key]))!.quest);
  assert.notEqual(`${second.x},${second.y}`,key);
});
