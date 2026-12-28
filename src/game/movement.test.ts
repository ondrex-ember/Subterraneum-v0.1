import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,isPassable,moveParty} from './engine';
import {CRACKS,CRACK_HALF,crackAhead,crackBetween,crackSquares,intoCrack,jumpLength,JUMP_MAX,JUMP_REACH} from './cracks';
import {hearRadius,shiftDown,shiftRuns,shiftUp,SHIFT_UP,SNEAK_PACE} from './gait';
import {partyNoiseRadius} from './enemyRoaming';
import {createRealtimeCombatRuntime,stepRealtimeCombat} from './realtimeCombat';
import {FREE_PLAYER_RADIUS,stepFree3DPosition} from './freeLook';
import {installGallery} from './galleryData';
import {deriveAudioCues} from './audio/events';
import type {GameState} from './types';

const R=FREE_PLAYER_RADIUS;
/** A new game with the well corridors already dug. */
const world=()=>{const s=createInitialGameState(1465,true);installGallery(s);return s;};

test('Gait: one press runs, two taps switch the creep, a hold while creeping stands up',()=>{
 let k=shiftDown(SHIFT_UP,1000).key;
 assert.ok(shiftRuns(k,false,1001),'held Shift runs at once');
 k=shiftUp(k,1150);
 const second=shiftDown(k,1300);assert.ok(second.toggle,'second tap switches');
 assert.equal(shiftRuns(second.key,true,2000),false,'the switching press never runs');
 k=shiftUp(second.key,1400);
 const hold=shiftDown(k,3000);assert.equal(hold.toggle,false);
 assert.equal(shiftRuns(hold.key,true,3100),false);assert.ok(shiftRuns(hold.key,true,3300),'held long enough, up and run');
 assert.equal(shiftDown(hold.key,3050).toggle,false,'key repeat is ignored');
 const long=shiftUp(shiftDown(SHIFT_UP,0).key,900);
 assert.equal(shiftDown(long,1000).toggle,false,'a long run is not a tap');
});

test('Gait: creeping is the quietest, landing the loudest, water always splashes',()=>{
 assert.ok(SNEAK_PACE<1);
 assert.ok(hearRadius('sneak',false,false)<hearRadius('walk',false,false));
 assert.ok(hearRadius('walk',false,false)<hearRadius('run',false,false));
 assert.ok(hearRadius('run',false,false)<hearRadius('sneak',false,true));
 assert.equal(hearRadius('sneak',true,false),hearRadius('walk',true,false));
 const s=createInitialGameState(1465,true);
 const at=(gait:GameState['gait'])=>partyNoiseRadius({...s,gait});
 assert.equal(at('sneak'),0);assert.equal(at('walk'),at(undefined));assert.equal(at('run'),at('walk')+3);
});

test('Cracks: each lies between two open squares and no stair or hatch is cut off by them',()=>{
 const s=world();
 for(const floor of [...new Set(CRACKS.map(c=>c.floor))]){
  const map=s.floors[floor as keyof typeof s.floors];assert.ok(map,'floor '+floor);
  for(const c of CRACKS.filter(c=>c.floor===floor))for(const q of crackSquares(c)){
   const t=map.tiles[q.y][q.x];assert.ok(isPassable(t),`${floor} ${q.x},${q.y} ${t.kind}`);
  }
  // walking, without any jump, from one way out every other one is still reached
  const ways:string[]=[];
  map.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(/stairs_|hatch_|foculus_|monastery_/.test(t.kind))ways.push(x+','+y);}));
  assert.ok(ways.length);
  const seen=new Set([ways[0]]),queue=[ways[0]];
  while(queue.length){
   const [x,y]=queue.shift()!.split(',').map(Number);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const n={x:x+dx,y:y+dy},t=map.tiles[n.y]?.[n.x],key=n.x+','+n.y;
    if(!t||seen.has(key)||t.kind==='wall'||crackBetween(floor,{x,y},n))continue;
    seen.add(key);queue.push(key);
   }
  }
  for(const w of ways)assert.ok(seen.has(w),`floor ${floor}: ${w} cut off`);
 }
});

test('Cracks: a step stops at one, a jump carries over it',()=>{
 for(const c of CRACKS){
  const s=world();
  s.floor=c.floor as GameState['floor'];s.x=c.x;s.y=c.y;s.dir=c.side==='E'?1:2;
  s.enemies=s.enemies.filter(e=>e.floor!==c.floor);
  assert.equal(crackAhead(s),c);
  const stopped=moveParty(s,'forward',undefined,undefined,false);
  assert.equal(stopped.moved,false);assert.match(stopped.bumpReason!,/puklina/);
  const over=moveParty(s,'forward',undefined,undefined,false,true);
  assert.equal(over.moved,true,`${c.floor} ${c.x},${c.y}: ${over.bumpReason}`);
 }
});

test('Cracks: the dry niche cannot be emptied from the near side',()=>{
 const s=world();s.floor=4 as GameState['floor'];s.x=14;s.y=20;s.dir=2;s.enemies=s.enemies.filter(e=>e.floor!==4);
 assert.notEqual(getContextualInteractLabel(s),'Dosáhnout do výklenku');
 const tried=interactDungeon(s).state;assert.equal(tried.grose,s.grose);assert.equal(tried.floors[s.floor].tiles[21][14].loot!.collected,false);
 const over=moveParty(s,'forward',undefined,undefined,false,true).state;
 assert.equal(over.y,21);assert.match(getContextualInteractLabel(over)!,/výklenek/);
 assert.equal(interactDungeon(over).state.grose,s.grose+12);
});

test('Cracks: a party in the middle of a square is clear of it and the free step keeps out',()=>{
 for(const c of CRACKS){
  const [a]=crackSquares(c),x=a.x+.5,y=a.y+.5,dx=c.side==='E'?1:0,dy=c.side==='S'?1:0;
  assert.equal(intoCrack(c.floor,x,y,x,y,R),false);
  assert.equal(intoCrack(c.floor,x,y,x+dx*.05,y+dy*.05,R),true);
  assert.equal(intoCrack(c.floor,x,y,x-dx*.05,y-dy*.05,R),false,'away from it is free');
 }
 // running west at the cellar crack, whose border is x=2
 let x=2.5;
 for(let i=0;i<40;i++)x=stepFree3DPosition(x,7.5,Math.PI,{forward:1,strafe:0,sprint:true},.05,()=>true,R,(fx,fy,tx,ty)=>intoCrack(1,fx,fy,tx,ty,R)).x;
 assert.ok(x-2>CRACK_HALF+R-1e-6&&x<=2.5,String(x));
});

test('Jump: crosses a crack from the middle of a square and never lands in one',()=>{
 const open=()=>false,crack=(x:number)=>Math.abs(x-2)<CRACK_HALF+R-1e-9;
 const len=jumpLength(2.5,.5,-1,0,open,(x)=>crack(x));
 assert.ok(len>=JUMP_REACH-1e-6&&len<=JUMP_MAX+1e-6);assert.ok(!crack(2.5-len));assert.ok(2.5-len<2);
 for(let from=2.5;from<3.6;from+=.05){
  const l=jumpLength(from,.5,-1,0,open,(x)=>crack(x));assert.ok(!crack(from-l),`from ${from.toFixed(2)} ${l.toFixed(2)}`);
 }
 const wall=(x:number)=>x<1.3;
 const short=jumpLength(2.6,.5,-1,0,wall,(x)=>crack(x));
 assert.ok(!wall(2.6-short)&&!crack(2.6-short),'a wall behind it');
 assert.equal(jumpLength(2.5,.5,-1,0,()=>true,()=>false),0);
});

test('Real time: a creeping party is noticed only nearer than a walking one, a running one no nearer',()=>{
 const base=createInitialGameState(1465,true),foe=base.enemies.find(e=>e.floor===1&&!e.defeated)!;
 base.enemies=[foe];
 const reach=(gait:'sneak'|'walk'|'run')=>{
  let far=0;
  for(let d=.6;d<9;d+=.1){
   const s=structuredClone(base),rt=createRealtimeCombatRuntime(s);rt.gait=gait;
   stepRealtimeCombat(rt,s,foe.x+.5+d,foe.y+.5,Math.PI,.016,()=>true,{onPlayerSwingImpact(){},onEnemyStrikeImpact(){},onEnemyBleed(){},onConditionExpire(){},onEnemyFled(){},onEnemyTileMoved(){},onDeathSaveTick(){}});
   if(rt.enemies.get(foe.id)!.aiState!=='idle')far=d;
  }
  return far;
 };
 const sneak=reach('sneak'),walk=reach('walk'),run=reach('run');
 assert.ok(sneak<walk,`${sneak} ${walk}`);assert.ok(run>=walk,`${walk} ${run}`);
});

test('Sound: creeping on stone is all but silent, running is louder, a jump has no step in the air',()=>{
 const before=createInitialGameState(1465,true),after={...before,steps:before.steps+1};
 const cues=(gait:GameState['gait'],leap=false)=>deriveAudioCues(before,{...after,gait},{kind:'move',moved:true,leap}).filter(c=>c.id.startsWith('step'));
 assert.ok(cues('sneak')[0].gain!<.3);assert.equal(cues('walk')[0].gain,undefined);
 assert.equal(cues('run').length,2);assert.equal(cues('walk',true).length,0);
});
