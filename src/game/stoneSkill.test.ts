import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,resolveStoneHit,stoneClatter,stoneOdds,throwStoneAt} from './engine';
import {advanceEnemyExploration,drawToNoise,heardDistance,visibleEnemyIds} from './enemyRoaming';
import {speechOf} from './speech';
import {PRECINCT} from './precinctData';
import {createRealtimeCombatRuntime,lureByNoise,stepRealtimeCombat,type RealtimeCombatStepCallbacks} from './realtimeCombat';
import {buildOf,THROW_PRACTICE,throwLevel} from './stoneOdds';
import {readExpedition,serializeExpedition} from './saveState';
import {getTile} from './world/worldStore';
import {TILE_METERS as S} from './world/coords';
import type {DungeonEnemy,GameState} from './types';

/** Every die shows its highest face. */
const best=(sides:number)=>sides;
const foeIn=(s:GameState,id:string)=>s.enemies.find(e=>e.id===id)!;
const gap=(a:{x:number;y:number},b:{x:number;y:number})=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const metres=(p:{x:number;y:number})=>({x:(p.x+.5)*S,z:(p.y+.5)*S});

function fight():{state:GameState;id:string}{
 const state=createInitialGameState(1465,true);state.mode='playing';
 const foe=state.enemies.find(e=>e.floor===state.floor&&!e.defeated&&!e.caged)!;
 foe.hp=foe.maxHp=40;foe.conditions=[];foe.dnd={...foe.dnd,resistances:[]};
 return {state,id:foe.id};
}

/** A man who knows of nobody, alone on his floor, a spot three steps of sound away that he can walk to, and the
 * party out of his sight and hearing but near enough for the map to move him (ENEMY_ROAM.localRadius). */
function watch():{s:GameState;id:string;spot:{x:number;y:number}}{
 const base=createInitialGameState(1465,true);base.mode='playing';base.torchFuel=100;
 for(const man of base.enemies.filter(e=>e.floor===base.floor&&!e.defeated&&!e.caged&&buildOf(e)==='man')){
  const s=structuredClone(base);s.enemies=[foeIn(s,man.id)];
  const e=foeIn(s,man.id);delete e.roam;delete (s as {enemyRoamMemory?:unknown}).enemyRoamMemory;
  const spots:{x:number;y:number}[]=[];
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
   const p={x:e.x+dx,y:e.y+dy};
   if(gap(e,p)>=2&&getTile(s,p.x,p.y)?.kind==='floor'&&heardDistance(s,e,p,4)===gap(e,p))spots.push(p);
  }
  if(!spots.length)continue;
  for(let y=0;y<60;y++)for(let x=0;x<60;x++){
   if(gap({x,y},e)<8||gap({x,y},e)>9||getTile(s,x,y)?.kind!=='floor')continue;
   s.x=x;s.y=y;
   for(const spot of spots){
    const probe=structuredClone(s);
    if(drawToNoise(probe,spot).length&&gap(foeIn(probe,man.id),spot)<gap(e,spot))return {s,id:man.id,spot};
   }
  }
 }
 throw Error('failed to find a man to draw off');
}

test('the art of throwing: level two after ten stones that struck a foe, level three after thirty',()=>{
 assert.deepEqual([...THROW_PRACTICE],[0,10,30]);
 for(const [hits,level] of [[undefined,1],[0,1],[9,1],[10,2],[29,2],[30,3],[500,3]] as const)
  assert.equal(throwLevel({stoneHits:hits}),level,`${hits}`);
});

test('every stone that strikes a foe is counted, and the chronicle tells of a new level once',()=>{
 const {state,id}=fight();state.stoneHits=8;
 const nine=resolveStoneHit(state,id,'body',best)!.state;
 assert.equal(nine.stoneHits,9);assert.equal(state.stoneHits,8,'the state handed in is left alone');
 assert.ok(!nine.logs.some(l=>l.text.includes('stupeň')));
 const ten=resolveStoneHit(nine,id,'legs',best)!.state;
 assert.equal(ten.stoneHits,10);assert.equal(throwLevel(ten),2);
 const eleven=resolveStoneHit(ten,id,'legs',best)!.state;
 assert.equal(eleven.logs.filter(l=>l.text.includes('stupeň 2 ze 3')).length,1);
});

test('by turns a hit counts and a miss does not, and the practised hand has better odds',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';s.torchFuel=100;s.bag={cave_stone:3};
 const e=s.enemies.find(e=>e.floor===s.floor&&!e.defeated&&!e.caged&&buildOf(e)==='man')!;
 e.hp=e.maxHp=40;e.dnd={...e.dnd,resistances:[],fleeHpRatio:0};s.x=e.x;s.y=e.y+1;s.dir=0;
 assert.equal(stoneOdds(s)!.chance,85);assert.equal(stoneOdds(s,'head')!.chance,55);
 assert.equal(stoneOdds({...s,stoneHits:30})!.chance,95);assert.equal(stoneOdds({...s,stoneHits:30},'head')!.chance,85);
 assert.equal(throwStoneAt(s,'body',()=>100)!.state.stoneHits,undefined);
 assert.equal(throwStoneAt(s,'body',sides=>sides===100?1:sides)!.state.stoneHits,1);
});

test('the practice is saved; an old save has none and a spoiled number starts again',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';
 const back=(hits:unknown)=>{
  const raw=JSON.parse(serializeExpedition(s));raw.stoneHits=hits;
  return readExpedition(JSON.stringify(raw)).stoneHits;
 };
 assert.equal(readExpedition(serializeExpedition(s)).stoneHits,undefined);
 assert.equal(back(17),17);
 for(const spoiled of [-3,2.5,'many',null,1e300])assert.equal(back(spoiled),0,`${spoiled}`);
});

test('a noise draws a man to it without telling him of the party, and he goes on looking',()=>{
 const {s,id,spot}=watch(),was=foeIn(s,id);
 const next=stoneClatter(s,metres(spot));
 assert.notEqual(next,s);
 const now=foeIn(next,id);
 assert.ok(gap(now,spot)<gap(was,spot),'a step towards the noise');
 assert.equal(now.roam?.awareness?.level,'unaware');
 assert.deepEqual([foeIn(s,id).x,foeIn(s,id).y],[was.x,was.y],'the state handed in is left alone');
 assert.ok(next.logs.some(l=>/^Ze tmy: „/.test(l.text)),'a man out of sight is only heard');
 const saved=foeIn(readExpedition(serializeExpedition(next)),id);
 assert.deepEqual([saved.x,saved.y,saved.roam?.investigation],[now.x,now.y,now.roam?.investigation],'the save keeps where he is and what he is after');
 let near=gap(now,spot);
 for(let turn=0;turn<5&&foeIn(next,id).roam?.investigation;turn++){
  advanceEnemyExploration(next,'step');
  near=Math.min(near,gap(foeIn(next,id),spot));
 }
 assert.ok(near<=1,`he got to within ${near} of the noise`);
});

test('a noise means nothing to one who is already after the party, to one too far, or to the dead',()=>{
 const {s,id,spot}=watch();
 const far={x:spot.x+40,y:spot.y+40};
 assert.equal(drawToNoise(structuredClone(s),far).length,0);
 assert.equal(stoneClatter(s,metres(far)),s);
 const hunting=structuredClone(s);
 foeIn(hunting,id).roam={...drawnRoam(s,id,spot),investigation:undefined,awareness:{level:'alerted',facing:0,warning:0,lost:0}};
 assert.equal(drawToNoise(hunting,spot).length,0);
 const dead=structuredClone(s);const e=foeIn(dead,id);
 e.dnd={...e.dnd,archetype:'undead' as DungeonEnemy['dnd']['archetype']};
 assert.equal(drawToNoise(dead,spot).length,0);
 assert.equal(drawToNoise({...structuredClone(s),activeEnemyId:id},spot).length,0,'not while blows are traded');
});
const SAID=['Co to cvaklo?','Zas ty krysy…','Jestli se sype strop, končím.'];

test('a man in sight is named with what he says; out of sight there is only the voice',()=>{
 const {s,id,spot}=watch();
 const unseen=stoneClatter(s,metres(spot),[id]);
 assert.equal(speechOf(unseen)?.speakerId,null);
 assert.ok(SAID.includes(speechOf(unseen)!.text));
 assert.equal(unseen.logs.find(l=>l.text.includes(speechOf(unseen)!.text))!.text,`Ze tmy: „${speechOf(unseen)!.text}“`,'no name, no way to him');
 assert.equal(speechOf(s),undefined,'the state handed in said nothing');
 assert.equal(speechOf(readExpedition(serializeExpedition(unseen))),undefined,'and the words are not saved');

 const near=structuredClone(s),man=foeIn(near,id);
 let found=false;
 for(let dy=-2;dy<=2&&!found;dy++)for(let dx=-2;dx<=2&&!found;dx++){
  if(!dx&&!dy||getTile(near,man.x+dx,man.y+dy)?.kind!=='floor')continue;
  near.x=man.x+dx;near.y=man.y+dy;found=visibleEnemyIds(near).has(id);
 }
 assert.ok(found);
 const seen=stoneClatter(near,metres(spot),[id]);
 assert.equal(speechOf(seen)?.speakerId,id);
 assert.ok(seen.logs.some(l=>l.text===`${man.name}: „${speechOf(seen)!.text}“ Jde po zvuku kamene.`));
});

test('a beast only turns, and under the open sky nobody fears for the ceiling',()=>{
 const {s,id,spot}=watch();
 const beast=structuredClone(s),e=foeIn(beast,id);
 e.dnd={...e.dnd,archetype:'beast' as DungeonEnemy['dnd']['archetype']};
 const turned=stoneClatter(beast,metres(spot),[id]);
 assert.equal(speechOf(turned),undefined);
 assert.ok(turned.logs.some(l=>l.text.startsWith('Kámen zarachotil')));
 const out=structuredClone(s);out.floor=PRECINCT;
 for(let n=0;n<30;n++){
  out.nextLogId=n;
  assert.notEqual(speechOf(stoneClatter(out,metres(spot),[id]))!.text,SAID[2]);
 }
});

function drawnRoam(s:GameState,id:string,spot:{x:number;y:number}){
 const probe=structuredClone(s);drawToNoise(probe,spot);return foeIn(probe,id).roam!;
}

const quiet=(moved:(id:string,x:number,y:number)=>void):RealtimeCombatStepCallbacks=>({
 onPlayerSwingImpact:()=>{},onEnemyStrikeImpact:()=>{},onEnemyBleed:()=>{},onConditionExpire:()=>{},onEnemyFled:()=>{},
 onEnemyTileMoved:moved,onDeathSaveTick:()=>{},
});

test('in real time the one who hears it walks over, and drops it the moment he sees the party',()=>{
 const {s,id,spot}=watch(),rt=createRealtimeCombatRuntime(s),actor=rt.enemies.get(id)!;
 const walk=(x:number,y:number)=>getTile(s,x,y)?.kind==='floor';
 assert.deepEqual(lureByNoise(rt,s,spot),[id]);
 const before=Math.hypot(actor.wx-spot.x-.5,actor.wz-spot.y-.5);
 const calls=quiet((_,x,y)=>{const e=foeIn(s,id);e.x=x;e.y=y;});
 let near=before;
 for(let i=0;i<200&&actor.lure;i++){
  stepRealtimeCombat(rt,s,s.x+.5,s.y+.5,0,.05,walk,calls);
  near=Math.min(near,Math.hypot(actor.wx-spot.x-.5,actor.wz-spot.y-.5));
 }
 assert.ok(near<1&&near<before,`from ${before.toFixed(1)} to ${near.toFixed(1)}`);
 assert.equal(actor.aiState,'idle');assert.equal(actor.lure,undefined,'it gives up in the end');
 assert.deepEqual([foeIn(s,id).x,foeIn(s,id).y],[Math.floor(actor.wx),Math.floor(actor.wz)],'the map knows where it went');
 assert.doesNotThrow(()=>readExpedition(serializeExpedition(s)));
 lureByNoise(rt,s,spot);
 s.gait='run';
 stepRealtimeCombat(rt,s,actor.wx+.9,actor.wz,0,.05,walk,calls);
 assert.equal(actor.aiState,'chase');assert.equal(actor.lure,undefined);
 assert.deepEqual(lureByNoise(rt,s,spot),[],'a hunter is not lured');
});
