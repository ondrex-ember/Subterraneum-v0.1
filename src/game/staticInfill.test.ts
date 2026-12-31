import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,interactDungeon,moveParty,toggleChalkMark} from './engine';
import {withoutMuscaAnnex} from './dungeonData';
import {installGallery,GALLERY,GALLERY_BLUEPRINT} from './galleryData';
import {buildFloorFromBlueprint} from './mapBlueprints';
import {INFILL_BLOCKS,INFILL_PLACEMENTS,infillAt,installStaticInfill,withoutInfill,protectInfillBlueprint,isInfillProjection} from './staticInfill';
import {CONNECTORS,linked,ownerSquare,syncConnectors,infillVisualTwin} from './connectors';
import {loadExpeditionState,readExpedition,serializeExpedition,STORAGE_KEY} from './saveState';
import {isFreeTileWalkable} from './freeLook';
import type {Direction,GameState,FloorMap} from './types';
import rawPack from '../maps/static-floors.json';
import type {StaticFloorsPack} from './mapBlueprints';

const roll=()=>20;
const at=(s:GameState,f:number,x:number,y:number)=>s.floors[f].tiles[y][x];
function party(floor=2,x=5,y=17,dir:Direction=3,made=true){
 const s=createInitialGameState(1465,true);if(made)installGallery(s);
 s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.mode='playing';s.enemies=[];s.crates=[];
 return s;
}
function load(s:GameState):GameState{
 const g=globalThis as any,old=g.window,m=new Map([[STORAGE_KEY,serializeExpedition(s)]]);
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{const loaded=loadExpeditionState();assert.ok(loaded);return loaded;}finally{if(old===undefined)delete g.window;else g.window=old;}
}

test('Infill: seven fixed blocks, 115 physical squares, 45 projections, 11 physical gates',()=>{
 const s=createInitialGameState(1465,true);installGallery(s);
 assert.equal(INFILL_BLOCKS.length,7);
 assert.deepEqual(INFILL_BLOCKS.map(b=>b.cells.length),[7,21,20,22,15,15,15]);
 assert.equal(INFILL_PLACEMENTS.filter(p=>p.owner).length,115);
 assert.equal(INFILL_PLACEMENTS.length,160);
 assert.equal(INFILL_PLACEMENTS.filter(p=>p.owner&&p.kind==='door_locked').length,11);
 assert.equal(INFILL_PLACEMENTS.filter(p=>p.kind==='door_locked').length,17);
 assert.equal(new Set(INFILL_PLACEMENTS.map(p=>[p.floor,p.x,p.y].join(','))).size,160);
 for(const p of INFILL_PLACEMENTS){
  const t=at(s,p.floor,p.x,p.y),f=s.floors[p.floor];
  assert.equal(t.kind,p.kind,JSON.stringify(p));
  assert.deepEqual([t.loot,t.portal,t.note,t.barred,t.lockKey],[undefined,undefined,undefined,undefined,undefined]);
  assert.ok(![...s.enemies,...s.containers,...(s.crates??[])].some(e=>e.floor===p.floor&&e.x===p.x&&e.y===p.y));
  if(p.kind==='door_locked'){
   assert.equal(t.lockDc,13);
   const free=(dx:number,dy:number)=>f.tiles[p.y+dy]?.[p.x+dx]?.kind!=='wall';
   assert.ok(free(1,0)&&free(-1,0)&&!free(0,1)&&!free(0,-1)||free(0,1)&&free(0,-1)&&!free(1,0)&&!free(-1,0),JSON.stringify(p));
   assert.equal(isFreeTileWalkable({...s,floor:p.floor},p.x,p.y),false);
  }
 }
 assert.equal(at(s,4,17,12).barFrom,2);
 assert.equal(at(s,1,7,8).lockKey,'bestiary_key');
 assert.ok([5,6].every(y=>[16,18].every(x=>!infillAt(4,x,y))));
});

test('Infill: all common cells have exactly the declared owner, including reverse direction of K4',()=>{
 const s=party();
 for(const b of INFILL_BLOCKS){if(!b.mirror)continue;
  const m=b.mirror;assert.ok(linked(s.floors,CONNECTORS.find(c=>c.id===m.id)!));
  for(const [x,y] of b.cells){
   const spot={floor:b.floor,x,y};
   assert.deepEqual(ownerSquare(s.floors,b.floor,x,y),spot);
   assert.deepEqual(ownerSquare(s.floors,m.floor,x+m.dx,y+m.dy),spot);
   assert.deepEqual(infillVisualTwin(s.floors[b.floor],x,y),{floor:b.floor,dx:0,dy:0});
   assert.deepEqual(infillVisualTwin(s.floors[m.floor],x+m.dx,y+m.dy),{floor:b.floor,dx:-m.dx,dy:-m.dy});
  }
 }
 assert.deepEqual(ownerSquare(s.floors,4,17,8),{floor:2,x:5,y:24});
});

test('Infill: K2 and K3 are entered on the crypt, K4 on the gallery, no new floor crossing',()=>{
 for(const [f,x,y,dir,gateX] of [[2,5,17,3,4],[2,5,20,1,6],[4,17,8,1,18]] as const){
  let s=party(f,x,y,dir);
  assert.equal(moveParty(s,'forward',roll).moved,false);
  const a=interactDungeon(s,'force',roll).state;
  assert.equal(at(a,f,gateX,y).kind,'door_open');
  const twinFloor=f===2?4:2,tx=gateX+(f===2?12:-12),ty=y+(f===2?-16:16);
  assert.equal(at(a,twinFloor,tx,ty).kind,'door_open');
  assert.equal(isFreeTileWalkable(a,gateX,y),true);
  const xp=a.party.player.xp;
  s=interactDungeon(a,'default',roll).state;
  assert.equal(at(s,twinFloor,tx,ty).doorUnlocked,true);
  assert.equal(at(s,twinFloor,tx,ty).kind,'door_locked');
  s=load(s);assert.equal(at(s,twinFloor,tx,ty).kind,'door_locked');
  s=interactDungeon(s,'default',roll).state;
  assert.equal(s.party.player.xp,xp);
  const r=moveParty(s,'forward',roll);assert.ok(r.moved);assert.equal(r.state.floor,f);
  const marked=toggleChalkMark(r.state);
  assert.equal(at(marked,twinFloor,tx,ty).chalkMark,true);
 }
});

test('Infill: a late gallery derives the current owner lock, chalk and explored state, not a second lock',()=>{
 let s=party(2,5,17,3,false);
 s=interactDungeon(s,'force',roll).state;
 s=interactDungeon(s,'default',roll).state;
 at(s,2,3,17).chalkMark=true;s.floors[2].explored[17][3]=true;
 assert.equal(s.floors[4],undefined);
 installGallery(s);
 assert.equal(at(s,4,16,1).kind,'door_locked');assert.equal(at(s,4,16,1).doorUnlocked,true);
 assert.equal(at(s,4,15,1).chalkMark,true);assert.equal((s.floors[4] as FloorMap).explored[1][15],true);
 const before=JSON.stringify(s.floors[4]);syncConnectors(s.floors);
 assert.equal(JSON.stringify(s.floors[4]),before);
});

test('Infill: old game is extended exactly once without relocating the party, replacing objects or clearing old state',()=>{
 const old=party(1,3,7,0);
 for(const i of [1,2,4])old.floors[i]=withoutInfill(withoutMuscaAnnex(old.floors[i]));
 at(old,1,4,3).kind='door_open';at(old,1,4,3).doorUnlocked=true;
 at(old,1,3,7).chalkMark=true;old.floors[1].explored[7][3]=true;
 old.bag.bread=2;
 const before=structuredClone(old);
 const loaded=load(old);
 assert.deepEqual([loaded.floor,loaded.x,loaded.y],[1,3,7]);
 assert.equal(at(loaded,1,4,3).kind,'door_open');assert.equal(at(loaded,1,3,7).chalkMark,true);
 assert.equal(loaded.floors[1].explored[7][3],true);
 assert.deepEqual(loaded.bag,before.bag);
 for(const p of INFILL_PLACEMENTS)assert.equal(at(loaded,p.floor,p.x,p.y).kind,p.kind,JSON.stringify(p));
 assert.equal(installStaticInfill(loaded),false);
 const imported=readExpedition(serializeExpedition(old));
 for(const p of INFILL_PLACEMENTS)assert.equal(at(imported,p.floor,p.x,p.y).kind,p.kind);
});

test('Infill: own layout or occupied new rock remains untouched, a lazy gallery stays lazy',()=>{
 const s=party(1,3,7,0,false);
 s.floors[1]=withoutInfill(withoutMuscaAnnex(s.floors[1]));s.floors[2]=withoutInfill(s.floors[2]);
 at(s,1,0,0).kind='floor';at(s,2,4,8).chalkMark=true;
 const before=JSON.stringify(s.floors);
 assert.equal(installStaticInfill(s),false);assert.equal(JSON.stringify(s.floors),before);
 assert.equal(s.floors[GALLERY],undefined);
});

test('Infill: editor cannot paint over shared geometry or put content in the K4 projection, owner content stays editable',()=>{
 const original=(rawPack as unknown as StaticFloorsPack).floors.find(f=>f.id===2)!;
 const edited=structuredClone(original);
 const put=(x:number,y:number,c:string)=>edited.rows[y]=edited.rows[y].slice(0,x)+c+edited.rows[y].slice(x+1);
 put(7,24,'#');put(3,17,'#');edited.tileProps!['7,24']={note:{title:'Duplicitní',body:'Ne'}};
 edited.tileProps!['3,20']={note:{title:'Nové',body:'Na vlastníkovi'}};
 put(2,9,'#');
 const got=protectInfillBlueprint(original,edited);
 assert.equal(got.rows[24][7],original.rows[24][7]);assert.equal(got.tileProps!['7,24'],undefined);
 assert.equal(got.rows[17][3],original.rows[17][3]);assert.equal(got.tileProps!['3,20'].note!.title,'Nové');
 assert.equal(isInfillProjection(got,7,24),true);assert.equal(isInfillProjection(got,3,20),false);
 assert.equal(got.rows[9][2],'#');
});

test('Infill: the new grates give no XP, with the key or a pick',()=>{
 for(const key of [1,0])for(const p of INFILL_PLACEMENTS.filter(p=>p.owner&&p.kind==='door_locked')){
  const s=party();
  const side=([[0,-1,2],[1,0,3],[0,1,0],[-1,0,1]] as const).find(([dx,dy])=>{const n=s.floors[p.floor].tiles[p.y+dy]?.[p.x+dx];return n&&n.kind!=='wall'&&!infillAt(p.floor,p.x+dx,p.y+dy);})!;
  assert.ok(side,JSON.stringify(p));
  Object.assign(s,{floor:p.floor,x:p.x+side[0],y:p.y+side[1],dir:side[2]});s.bag.cellar_key=key;
  // a store lies where one stands before one of the cellar grates; it is picked up by the same button
  const here=at(s,p.floor,s.x,s.y);if(here.loot)here.loot.collected=true;
  const xp=s.party.player.xp,r=interactDungeon(s,'force',roll).state;
  assert.equal(at(r,p.floor,p.x,p.y).kind,'door_open',JSON.stringify(p));
  assert.equal(r.party.player.xp,xp,JSON.stringify(p));
 }
});

test('Infill: nothing is dug under the garden well',()=>{
 const s=party();
 assert.equal(at(s,1,2,17).kind,'wall');assert.equal(at(s,1,1,17).kind,'floor');
});

test('Infill: an expedition saved with the first passage past the garden well gets it moved, once',()=>{
 const s=party(1,2,17,0),f=s.floors[1];
 // as it was saved before: the square under the well dug, its neighbour to the west still rock
 f.tiles[17][2]={kind:'floor',chalkMark:true};f.tiles[17][1]={kind:'wall'};f.explored[17][2]=true;
 const got=load(s),g=got.floors[1];
 assert.equal(g.tiles[17][2].kind,'wall');assert.equal(g.tiles[17][1].kind,'floor');
 assert.ok(g.tiles[17][1].chalkMark&&g.explored[17][1]);
 assert.deepEqual([got.floor,got.x,got.y],[1,1,17]);
 assert.equal(installStaticInfill(got),false);
 // without the flying beasts' wing yet: it still comes
 const old=party(1,7,7,1);old.floors[1]=withoutMuscaAnnex(old.floors[1]);
 old.enemies=createInitialGameState(1465,true).enemies.filter(e=>!(e.floor===1&&e.y>=21)&&e.id!=='bestiary_giant_fly');
 old.floors[1].tiles[17][2]={kind:'floor'};old.floors[1].tiles[17][1]={kind:'wall'};
 const moved=load(old).floors[1];
 assert.equal(moved.height,25);assert.equal(moved.tiles[17][2].kind,'wall');assert.equal(moved.tiles[17][1].kind,'floor');
});
