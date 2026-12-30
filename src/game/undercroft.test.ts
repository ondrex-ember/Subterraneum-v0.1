import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty} from './engine';
import {GALLERY,CABINET_LOOT,installGallery} from './galleryData';
import {catCanStep} from './catWays';
import {BODY_R} from './body';
import {penetration} from './ground';
import {loadExpeditionState,readExpedition,saveExpeditionState,serializeExpedition} from './saveState';
import {PRECINCT} from './precinctData';
import {CABINET,DOOR,STAIR_FOOT,STAIR_TOP,STAIR_TOPS,TWIN,UNDERCROFT,UNDERCROFT_BLUEPRINT,installUndercroft,installUndercroftPassage,undercroftGround,undercroftShift,undercroftSolids,wallBetween} from './undercroft';
import {UNDERCROFT_EDGES} from './undercroftData';
import {TILE_METERS as S} from './world/coords';
import type {Direction,DungeonTile,GameState} from './types';

const roll=()=>20;
/** A party alone under the church or around it, with the galleries already there. */
function party(floor:number,x:number,y:number,dir:Direction):GameState{
 const s=createInitialGameState(1465,true);installGallery(s);installUndercroft(s);
 s.enemies=[];s.crates=[];s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.mode='playing';
 return s;
}
/** Saved in a browser and taken up again, mending and all. */
function reload(s:GameState):GameState{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{assert.ok(saveExpeditionState(s));const back=loadExpeditionState();assert.ok(back);return back;}
 finally{if(old===undefined)delete g.window;else g.window=old;}
}
const forward=(s:GameState,dir:Direction)=>moveParty({...s,dir},'forward',roll);
const walkable=(s:GameState,x:number,y:number)=>s.floors[UNDERCROFT].tiles[y]?.[x]?.kind==='floor';
const NEIGHBOURS:readonly (readonly [number,number])[]=[[1,0],[-1,0],[0,1],[0,-1]];

/** Every square that can be walked to from a start, thin walls respected. */
function reach(s:GameState,x:number,y:number):Set<string>{
 const seen=new Set([`${x},${y}`]),queue:[number,number][]=[[x,y]];
 for(let i=0;i<queue.length;i++){
  const [ax,ay]=queue[i];
  for(const [dx,dy] of NEIGHBOURS){
   const bx=ax+dx,by=ay+dy,k=`${bx},${by}`;
   if(!seen.has(k)&&walkable(s,bx,by)&&!wallBetween(UNDERCROFT,ax,ay,bx,by)){seen.add(k);queue.push([bx,by]);}
  }
 }
 return seen;
}

test('Undercroft: every square of the level is reached from the stair, round the thin walls',()=>{
 const s=party(UNDERCROFT,STAIR_FOOT.x,STAIR_FOOT.y,2);
 const all=s.floors[UNDERCROFT].tiles.flatMap((r,y)=>r.flatMap((t,x)=>t.kind==='floor'?[`${x},${y}`]:[]));
 assert.equal(DOOR.floor,GALLERY);
 // the two squares of the landing at the foot of the walked stair among them
 assert.equal(all.length,80);
 assert.equal(reach(s,STAIR_FOOT.x,STAIR_FOOT.y).size,all.length);
 assert.equal(UNDERCROFT_BLUEPRINT.rows.length,19);
});

test('Undercroft: a thin wall stops the party and the cat from both sides',()=>{
 assert.equal(UNDERCROFT_EDGES.length,12);
 for(const [ax,ay,bx,by] of UNDERCROFT_EDGES){
  const dir=(bx>ax?1:bx<ax?3:by>ay?2:0) as Direction;
  for(const [x,y,d,tx,ty] of [[ax,ay,dir,bx,by],[bx,by,(dir+2)%4 as Direction,ax,ay]] as const){
   const s=party(UNDERCROFT,x,y,d);
   assert.ok(walkable(s,x,y)&&walkable(s,tx,ty));
   assert.equal(forward(s,d).moved,false,`party ${x},${y} -> ${tx},${ty}`);
   assert.equal(catCanStep(s,x,y,tx,ty),false,`cat ${x},${y} -> ${tx},${ty}`);
  }
 }
 // and the cat does walk where there is no wall
 assert.ok(catCanStep(party(UNDERCROFT,1,1,2),1,1,1,2));
});

test('Undercroft: in the free view every square is still reached, and no thin wall can be slipped through',()=>{
 const s=party(UNDERCROFT,1,1,2),solids=undercroftSolids(s),centre=(v:number)=>(v+.5)*S;
 const clear=(ax:number,ay:number,bx:number,by:number)=>{
  // try three lines through the opening: a wall closes it only if it blocks them all
  return [-.7,0,.7].some(off=>{
   for(let t=0;t<=1.001;t+=.05){
    const x=centre(ax)+(bx-ax)*S*t+(by!==ay?off:0),z=centre(ay)+(by-ay)*S*t+(bx!==ax?off:0);
    if(solids.some(o=>penetration(o,x,z,BODY_R)>0))return false;
   }
   return true;
  });
 };
 for(const [ax,ay,bx,by] of UNDERCROFT_EDGES)assert.equal(clear(ax,ay,bx,by),false,`${ax},${ay} -> ${bx},${by} is open`);
 let open=0,shut:string[]=[];
 for(let y=0;y<19;y++)for(let x=0;x<21;x++)for(const [dx,dy] of [[1,0],[0,1]] as const){
  if(!walkable(s,x,y)||!walkable(s,x+dx,y+dy)||wallBetween(UNDERCROFT,x,y,x+dx,y+dy))continue;
  if(clear(x,y,x+dx,y+dy))open++;else shut.push(`${x},${y} -> ${x+dx},${y+dy}`);
 }
 assert.deepEqual(shut,[]);
 assert.ok(open>70);
});

test('Undercroft: down the stair from the church and up again',()=>{
 for(const t of STAIR_TOPS){
  const s=party(PRECINCT,t.x,t.y,1);
  assert.equal(getContextualInteractLabel(s),'Sejít po schodech pod kostel');
 }
 let s=party(PRECINCT,STAIR_TOP.x,STAIR_TOP.y,1);
 delete (s.floors as Partial<GameState['floors']>)[UNDERCROFT];
 s=interactDungeon(s,'default',roll).state;
 assert.deepEqual([s.floor,s.x,s.y,s.dir],[UNDERCROFT,STAIR_FOOT.x,STAIR_FOOT.y,STAIR_FOOT.dir]);
 assert.ok(s.floors[UNDERCROFT]);
 s.dir=0;
 assert.equal(getContextualInteractLabel(s),'Vystoupat po schodech do kostela');
 s=interactDungeon(s,'default',roll).state;
 assert.deepEqual([s.floor,s.x,s.y,s.dir],[PRECINCT,STAIR_TOP.x,STAIR_TOP.y,STAIR_TOP.dir]);
});

test('Undercroft: through the door from the galleries and back, the eye moving along',()=>{
 let s=party(GALLERY,DOOR.x,DOOR.y-1,2);
 delete (s.floors as Partial<GameState['floors']>)[UNDERCROFT];
 let r=forward(s,2);assert.ok(r.moved,r.bumpReason);
 assert.deepEqual([r.state.floor,r.state.x,r.state.y],[UNDERCROFT,DOOR.x-TWIN.dx,DOOR.y-TWIN.dy]);
 assert.deepEqual(undercroftShift(s,r.state,0,1),{x:-TWIN.dx,y:-TWIN.dy});
 const inside=r.state,back=forward(inside,0);assert.ok(back.moved,back.bumpReason);
 assert.deepEqual([back.state.floor,back.state.x,back.state.y],[GALLERY,DOOR.x,DOOR.y-1]);
 assert.deepEqual(undercroftShift(inside,back.state,0,-1),{x:TWIN.dx,y:TWIN.dy});
 assert.equal(undercroftShift(inside,{floor:PRECINCT,x:1,y:1},0,1),null);
 // on from the door the passage leads to the level itself
 s=r.state;r=forward(s,2);assert.ok(r.moved,r.bumpReason);assert.equal(r.state.floor,UNDERCROFT);
});

test('Undercroft: the floor of the passage climbs from the door, the level is flat',()=>{
 const at=(x:number,y:number)=>undercroftGround({floor:UNDERCROFT},(x+.5)*S,(y+.5)*S);
 assert.equal(at(1,1),-3.2);
 assert.equal(at(STAIR_FOOT.x,STAIR_FOOT.y),0);
 assert.equal(undercroftGround({floor:GALLERY},4,4),0);
 let last=-3.2;
 for(let z=1.5*S;z<30;z+=.25){const h=undercroftGround({floor:UNDERCROFT},4.5,z);assert.ok(h>=last-1e-9&&h-last<.2,`${z}: ${h}`);last=h;}
 assert.equal(last,0);
});

test('Undercroft: the inscription over the door can be read, and the key taken from the cupboard once',()=>{
 let s=party(GALLERY,DOOR.x,DOOR.y-1,2);
 assert.equal(getContextualInteractLabel(s),'Přečíst nápis nad dveřmi');
 const read=interactDungeon(s,'default',roll).state;
 assert.match(JSON.stringify([read.activeInscription,read.logs]),/Ještě není čas/);
 s=party(GALLERY,DOOR.x,DOOR.y-1,1);
 assert.deepEqual([DOOR.x+1,DOOR.y-1],[CABINET.x,CABINET.y]);
 assert.equal(getContextualInteractLabel(s),'Vzít klíč ze skříňky');
 s=interactDungeon(s,'default',roll).state;
 assert.equal(s.bag.clavis_nondum_tempus,1);
 assert.equal(s.floors[GALLERY].tiles[CABINET.y][CABINET.x].loot?.collected,true);
 assert.notEqual(getContextualInteractLabel(s),'Vzít klíč ze skříňky');
});

test('Undercroft: an expedition saved with the passage bricked up gets it opened, nothing else changes',()=>{
 const s=party(GALLERY,DOOR.x,DOOR.y-1,2);
 const old=s.floors[GALLERY].tiles.map(r=>[...r]);
 old[DOOR.y][DOOR.x]={kind:'inscription'} as DungeonTile;
 old[CABINET.y][CABINET.x]={kind:'wall'};
 s.floors={...s.floors,[GALLERY]:{...s.floors[GALLERY],tiles:old}};
 delete (s.floors as Partial<GameState['floors']>)[UNDERCROFT];
 const snapshot=JSON.stringify(s.floors[GALLERY]);
 const patched={floors:s.floors};installUndercroftPassage(patched);
 assert.equal(JSON.stringify(s.floors[GALLERY]),snapshot,'the old floor object is not written into');
 const g=patched.floors[GALLERY];
 assert.equal(g.tiles[DOOR.y][DOOR.x].kind,'floor');
 assert.deepEqual(g.tiles[CABINET.y][CABINET.x].loot?.items,CABINET_LOOT.items);
 assert.equal(g.tiles.flatMap((r,y)=>r.filter((t,x)=>t!==old[y][x])).length,2);
 const again={floors:patched.floors};installUndercroftPassage(again);assert.equal(again.floors,patched.floors);
 const back=reload(s);
 assert.equal(back.floors[GALLERY].tiles[DOOR.y][DOOR.x].kind,'floor');
 assert.equal(back.floors[UNDERCROFT],undefined,'the level waits for somebody to come down');
});

test('Undercroft: a key taken stays taken after saving, and a party left below comes back below',()=>{
 let s=interactDungeon(party(GALLERY,DOOR.x,DOOR.y-1,1),'default',roll).state;
 let back=readExpedition(serializeExpedition(s))!;
 assert.equal(back.floors[GALLERY].tiles[CABINET.y][CABINET.x].loot?.collected,true);
 assert.equal(back.bag.clavis_nondum_tempus,1);
 s=party(UNDERCROFT,STAIR_FOOT.x,STAIR_FOOT.y,0);
 back=readExpedition(serializeExpedition(s))!;
 assert.deepEqual([back.floor,back.x,back.y],[UNDERCROFT,STAIR_FOOT.x,STAIR_FOOT.y]);
});
