import test from 'node:test';
import assert from 'node:assert/strict';
import {canThrowStone,createInitialGameState,getContextualInteractLabel,interactDungeon,revealAround,throwStone,STONE_LABEL} from './engine';
import {naturalStone,restStone,stoneInReach,stonesNear,stonesOn,readStones,readStonesTaken,takeStone,STONE_RETURNS,SURE_STONES,THROWN_LIMIT} from './looseStones';
import {PLAN,PRECINCT,enclosed,woodland} from './precinctData';
import {readExpedition,serializeExpedition} from './saveState';
import {getChunk,getTile} from './world/worldStore';
import {VECTORS} from './world/coords';
import type {Direction,GameState} from './types';

function outside(seed=1465):GameState{
 const s=createInitialGameState(seed,true);s.mode='playing';s.floor=PRECINCT;s.expeditionStarted=true;s.enemies=s.enemies.filter(e=>e.floor!==PRECINCT);
 return s;
}
/** Stands the party on a walkable square next to (tx,ty), facing it. */
function facing(s:GameState,tx:number,ty:number):GameState{
 for(let d=0;d<4;d++){
  const [dx,dy]=VECTORS[d],x=tx-dx,y=ty-dy,t=getTile({...s,x,y},x,y);
  if(t?.kind!=='floor'||t.loot||t.note||t.site||stonesOn({...s,x,y},x,y).length)continue;
  s.x=x;s.y=y;s.dir=d as Direction;revealAround(s,s.floor,x,y);return s;
 }
 throw new Error(`no way to face ${tx},${ty}`);
}

test('stones lie in the woods, on the ways of the abbey and on the trails outside it',()=>{
 const s=outside(),rows=s.floors[PRECINCT].tiles,found={forest:0,arboretum:0,abbey:0,trail:0};
 for(let ty=0;ty<rows.length;ty++)for(let tx=0;tx<rows[ty].length;tx++){
  if(!naturalStone(s,tx,ty))continue;
  const t=rows[ty][tx],x=tx+PLAN.x0,y=ty+PLAN.y0,woods=woodland(x,y);
  assert.equal(t.kind,'floor',`${x},${y}`);
  if(woods)found[woods]++;else if(t.yard==='trail')found.trail++;else if(t.yard==='path'){assert.ok(enclosed(x,y));found.abbey++;}
  else assert.equal(t.yard,'scrub',`${x},${y}`);
 }
 assert.ok(found.forest>=4&&found.arboretum>=4&&found.abbey>=30&&found.trail>=8,JSON.stringify(found));
 for(const [x,y] of SURE_STONES)assert.ok(naturalStone(s,x-PLAN.x0,y-PLAN.y0),`no stone at ${x},${y}`);
});

test('every stretch of the cave holds a few stones, the same ones every time',()=>{
 const s=outside();s.floor=3;s.world.breached=true;
 const count=(cx:number,cy:number)=>{
  let n=0;const tiles=getChunk(s.world,cx,cy).tiles;
  for(let i=0;i<tiles.length;i++){const tx=cx*16+i%16,ty=cy*16+Math.floor(i/16),a=naturalStone(s,tx,ty);if(a){n++;assert.equal(tiles[i].kind,'floor');assert.deepEqual(naturalStone(s,tx,ty),a);}}
  return n;
 };
 for(const [cx,cy] of [[2,1],[-2,-1],[3,3],[-3,2]])assert.ok(count(cx,cy)>=1&&count(cx,cy)<=3,`${cx},${cy}: ${count(cx,cy)}`);
});

test('a stone ahead is named, picked up into the bag and lies there again later',()=>{
 const [x,y]=SURE_STONES[0],tx=x-PLAN.x0,ty=y-PLAN.y0,s=facing(outside(),tx,ty);
 assert.equal(getContextualInteractLabel(s),STONE_LABEL);
 const got=interactDungeon(s);
 assert.equal(got.sound,'loot');
 assert.equal(got.state.bag.cave_stone,1);
 assert.equal(naturalStone(got.state,tx,ty),undefined);
 assert.ok(naturalStone({...got.state,steps:got.state.steps+STONE_RETURNS},tx,ty));
 // the state before is left as it was
 assert.equal(s.bag.cave_stone,undefined);
 assert.ok(naturalStone(s,tx,ty));
});

test('a thrown stone leaves the bag, lies where it came down and can be taken again',()=>{
 const s=facing(outside(),SURE_STONES[1][0]-PLAN.x0,SURE_STONES[1][1]-PLAN.y0);s.bag.cave_stone=2;
 const rest={x:(s.x+.5)*3+.4,z:(s.y+.5)*3-.3},one=throwStone(s,rest);
 assert.equal(one.bag.cave_stone,1);
 assert.equal(one.stones?.length,1);
 const found=stonesOn(one,s.x,s.y)[0];
 assert.ok(found&&!found.key&&Math.abs(found.x*3-rest.x)<.01&&Math.abs(found.y*3-rest.z)<.01);
 assert.ok(stonesNear(one,3).some(a=>a.x===found.x&&a.y===found.y));
 takeStone(one,found);
 assert.equal(one.stones?.length,0);
 // gone into the water: the bag is one lighter and nothing lies anywhere
 const two=throwStone(s,null);
 assert.equal(two.bag.cave_stone,1);assert.equal(two.stones,undefined);assert.equal(two.logs[0].text,'Kámen je pryč.');
});

test('without a stone there is no throw, and on the movement yard a throw costs nothing',()=>{
 const s=outside();s.x=57;s.y=44;
 assert.ok(!canThrowStone(s));
 assert.equal(throwStone(s,{x:1,z:1}),s);
 const yard={...s,yard:true,x:53,y:48};
 assert.ok(canThrowStone(yard));
 assert.equal(throwStone(yard,{x:160,z:140}),yard);
});

test('the world remembers only the latest thrown stones, and only its own cave',()=>{
 const s=outside();
 for(let i=0;i<THROWN_LIMIT+5;i++)restStone(s,100+i,100);
 assert.equal(s.stones?.length,THROWN_LIMIT);
 s.floor=3;restStone(s,6,6);s.x=2;s.y=2;
 assert.ok(stoneInReach(s,{x:2,y:2}));
 const other=structuredClone(s);other.world.seed++;
 assert.ok(!stonesNear(other,1).some(a=>!a.key));
});

test('stones are kept in the saved game, and a damaged entry costs only itself',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';s.bag.cave_stone=1;
 s.stones=[{floor:PRECINCT,x:53.5,y:28.5}];s.stonesTaken={'k:53,28':40};
 const back=readExpedition(serializeExpedition(s));
 assert.deepEqual(back.stones,s.stones);assert.deepEqual(back.stonesTaken,s.stonesTaken);
 const raw=JSON.parse(serializeExpedition(s));raw.stones=[{floor:'x',x:1,y:1},null,s.stones[0]];raw.stonesTaken={a:'b','k:1,1':3};
 const mended=readExpedition(JSON.stringify(raw));
 assert.deepEqual(mended.stones,s.stones);assert.deepEqual(mended.stonesTaken,{'k:1,1':3});
 assert.deepEqual(readStones('no'),[]);assert.deepEqual(readStonesTaken([1]),{});
});
