import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,isPassable} from '../engine';
import {RAW_CALM,SKIN_SIPS,drink,sips,skinOf,waterSource} from '../water';
import {getChunk,getTile,patchTile} from './worldStore';
import {CHUNK,VECTORS,caveChunk} from './coords';
import {worldLayout,isRoom} from './worldLayout';
import {recipeOf} from './recipe';
import {SPRING_KINDS,SPRING_NAMES,chunkSprings,springFacing,springsNear,type Spring} from './caveSprings';
import type {GameState} from '../types';

function cave(seed=1465):GameState{
 const s=createInitialGameState(seed,true);s.enemies=[];s.floor=3;s.world.breached=true;s.x=7;s.y=26;s.dir=0;s.torchFuel=100;s.calm=80;
 return s;
}
const authored=(s:GameState):Spring[]=>[[0,0],[1,0],[0,1],[1,1]].flatMap(([cx,cy])=>chunkSprings(s,cx,cy));
const at=(s:GameState,f:Spring,thirst=60):GameState=>{
 s.x=f.x;s.y=f.y;s.dir=f.dir;s.survival={hunger:0,fatigue:0,starvationTicks:0,thirst};return s;
};
const onWall=(s:GameState,f:Spring)=>{
 const [dx,dy]=VECTORS[f.dir];
 assert.equal(getTile(s,f.x,f.y)?.kind,'floor',`floor at ${f.x},${f.y}`);
 assert.equal(getTile(s,f.x+dx,f.y+dy)?.kind,'wall',`wall behind ${f.x},${f.y}`);
};

test('the hand-built halls hold one spring of each kind, all reachable on foot from the way in',()=>{
 const s=cave(),all=authored(s);
 assert.deepEqual(all.map(f=>f.kind).sort(),[...SPRING_KINDS].sort());
 for(const f of all)onWall(s,f);
 const seen=new Set(['7,26']),queue:[number,number][]=[[7,26]];
 while(queue.length){
  const [x,y]=queue.shift()!;
  for(const [dx,dy] of VECTORS){
   const nx=x+dx,ny=y+dy,id=nx+','+ny;
   if(seen.has(id)||nx<-4||ny<-4||nx>36||ny>36||!isPassable(getTile(s,nx,ny)!))continue;
   seen.add(id);queue.push([nx,ny]);
  }
 }
 for(const f of all)assert.ok(seen.has(f.x+','+f.y),`no way to the ${f.kind} at ${f.x},${f.y}`);
});

test('beyond the halls most open stretches have a spring: always the same one, always in a wall, and the rock is left alone',()=>{
 for(const version of [1,2,3]){
  const s=cave();s.world.generatorVersion=version;
  let open=0,found=0;const kinds=new Set<string>();
  for(let cy=-4;cy<=5;cy++)for(let cx=-4;cx<=5;cx++){
   if(caveChunk(cx,cy)||version>=2&&isRoom(worldLayout(s.world.seed,cx,cy,version)))continue;
   const before=JSON.stringify(getChunk(s.world,cx,cy).tiles);
   const list=chunkSprings(s,cx,cy);open++;
   assert.ok(list.length<=1);
   assert.equal(JSON.stringify(getChunk(s.world,cx,cy).tiles),before);
   for(const f of list){
    found++;kinds.add(f.kind);onWall(s,f);
    assert.ok(f.x-cx*CHUNK>=2&&f.x-cx*CHUNK<CHUNK-2&&f.y-cy*CHUNK>=2&&f.y-cy*CHUNK<CHUNK-2,'clear of the seams');
    const t=getTile(s,f.x,f.y)!;assert.ok(!t.loot&&!t.note);
   }
   assert.deepEqual(chunkSprings(s,cx,cy),list);
  }
  // a dry world has water only in every other stretch
  const dry=version===3&&recipeOf(s.world.seed,version).water==='dry';
  assert.ok(found>=open*(dry?.35:.7),`version ${version}: ${found} springs in ${open} stretches`);
  assert.equal(kinds.size,3,`version ${version} has all three kinds`);
 }
});

test('facing a spring the party drinks its fill, fills the skin and loses no Calm; what it carries away is still raw',()=>{
 for(const f of authored(cave())){
  const s=at(cave(),f);
  assert.equal(springFacing(s)?.kind,f.kind);assert.equal(waterSource(s),'spring');
  assert.equal(getContextualInteractLabel(s),'Napít se a naplnit měch');
  const a=interactDungeon(s).state;
  assert.equal(a.survival!.thirst,0);assert.equal(a.calm,s.calm);assert.equal(sips(a),SKIN_SIPS);assert.equal(skinOf(a).raw,SKIN_SIPS);
  assert.equal(getContextualInteractLabel(a),`${SPRING_NAMES[f.kind]} · měch je plný`);
  const again=interactDungeon(a).state;
  assert.match(again.logs[0].text,/pramenitá voda/);assert.equal(sips(again),SKIN_SIPS);
  a.survival!.thirst=60;assert.equal(drink(a,'raw').calm,a.calm-RAW_CALM);
  // looking elsewhere, or a square away, there is no spring to drink from
  assert.equal(springFacing({...s,dir:((f.dir+2)%4) as GameState['dir']}),undefined);
  const [dx,dy]=VECTORS[f.dir];assert.equal(springFacing({...s,x:s.x-dx,y:s.y-dy}),undefined);
 }
});

test('breaking through the wall behind a spring takes the spring with it',()=>{
 const s=cave(),f=authored(s)[0],[dx,dy]=VECTORS[f.dir];
 at(s,f);assert.equal(waterSource(s),'spring');
 patchTile(s,f.x+dx,f.y+dy,{kind:'floor'});
 assert.equal(springFacing(s),undefined);assert.notEqual(waterSource(s),'spring');
});

test('the nearest springs come first, and there are none above ground',()=>{
 const s=cave(),f=authored(s)[0];at(s,f);
 const near=springsNear(s,40);
 assert.equal(near[0].x,f.x);assert.equal(near[0].y,f.y);assert.ok(near.length>=2);
 s.floor=1;assert.deepEqual(springsNear(s,40),[]);assert.equal(springFacing(s),undefined);
});
