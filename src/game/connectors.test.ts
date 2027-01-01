import {installPalus} from './palus';
import {installSilva} from './silvaOccidentalis';
/** Guard of the underground rules (docs/PODZEMI.md). Do not edit it to make it pass. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {estimateRoomAcoustics} from './audio/acoustics';
import {CONNECTORS,connectorCells,linked,syncConnectors,twinSquare} from './connectors';
import {createInitialGameState,interactDungeon,moveParty,toggleChalkMark} from './engine';
import {GALLERY,installGallery} from './galleryData';
import {buildFloorFromBlueprint} from './mapBlueprints';
import {STORAGE_KEY,loadExpeditionState,serializeExpedition} from './saveState';
import {DOOR,TWIN,UNDERCROFT,installUndercroft} from './undercroft';
import {PASSAGE,passageCrossing} from './wellPassage';
import type {Direction,DungeonTile,GameState} from './types';

const roll=()=>20;
/** A party alone underground, both lazy floors made. */
function party(floor:number,x:number,y:number,dir:Direction,made=true):GameState{
 const s=createInitialGameState(1465,true);
 if(made){installGallery(s);installUndercroft(s);}
 s.enemies=[];s.crates=[];s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.mode='playing';
 return s;
}
const at=(s:GameState,floor:number,x:number,y:number)=>s.floors[floor]!.tiles[y][x];
const seen=(s:GameState,floor:number,x:number,y:number)=>s.floors[floor]!.explored[y][x];
/** The load the game itself does, over a storage of its own. */
function load(raw:string):GameState{
 const g=globalThis as any,old=g.window,m=new Map([[STORAGE_KEY,raw]]);
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{const s=loadExpeditionState();assert.ok(s);return s;}finally{if(old===undefined)delete g.window;else g.window=old;}
}
const core=JSON.parse(readFileSync(new URL('../../docs/jadro-mapy.json',import.meta.url),'utf8'));
const offsets={...core.underground,...core.surfaceExtensions, 'patro-2':{dx:core.bounds.x0,dy:core.bounds.y0}} as Record<string,{dx:number;dy:number}>;

test('Connectors: every one is one place on the plan, walked on both floors, with its things on one of them',()=>{
 const s=party(2,1,1,1),enemies=createInitialGameState(1465,true);installGallery(enemies);installUndercroft(enemies);
 installPalus(s);installPalus(enemies);installSilva(s);installSilva(enemies);
 assert.deepEqual(CONNECTORS.map(c=>c.id),['well_passage','church_door','well_infill_k2','well_infill_k3','well_infill_k4','palus_bank','silva_bank','silva_marsh','silva_cave','palus_tunnel']);
 for(const c of CONNECTORS){
  assert.ok(linked(s.floors,c),c.id);
  const own=offsets['patro'+c.owner.floor],other=offsets['patro'+c.twin.floor];
  assert.deepEqual([own.dx,own.dy],[c.twin.dx+other.dx,c.twin.dy+other.dy],c.id+': one plan square');
  for(const [x,y] of connectorCells(c)){
   const a=at(s,c.owner.floor,x,y),b=at(s,c.twin.floor,x+c.twin.dx,y+c.twin.dy);
   assert.notEqual(a.kind,'wall');assert.equal(b.kind,a.kind,c.id+': the same stone on both floors');
   assert.deepEqual([b.loot,b.note,b.site],[undefined,undefined,undefined],c.id+': things stand on the owner floor');
   if(c.id==='palus_bank'||c.id==='silva_bank'){
    assert.deepEqual([b.portal?.targetFloor,b.portal?.targetX,b.portal?.targetY],[c.owner.floor,x,y]);
    assert.deepEqual([a.portal?.targetFloor,a.portal?.targetX,a.portal?.targetY],[c.twin.floor,x+c.twin.dx,y+c.twin.dy]);
   }
   else assert.equal(b.portal,undefined,c.id);
   for(const t of [...s.containers,...enemies.enemies])assert.ok(!(t.floor===c.twin.floor&&t.x===x+c.twin.dx&&t.y===y+c.twin.dy),c.id);
  }
 }
});

test('Connectors: the registry says the same as the two passages that are walked',()=>{
 const [well,church]=CONNECTORS;
 assert.ok('x' in well.owner&&'x' in church.owner);
 assert.deepEqual([well.owner.floor,well.owner.x,well.owner.y0,well.owner.y1],
  [PASSAGE.crypt.floor,PASSAGE.crypt.x,PASSAGE.gallery.y0+PASSAGE.shift,PASSAGE.crypt.y1]);
 assert.deepEqual(well.twin,{floor:PASSAGE.gallery.floor,dx:PASSAGE.gallery.x-PASSAGE.crypt.x,dy:-PASSAGE.shift});
 assert.deepEqual([church.owner.floor,church.owner.x,church.owner.y1],[DOOR.floor,DOOR.x,DOOR.y]);
 assert.deepEqual(church.twin,{floor:UNDERCROFT,dx:-TWIN.dx,dy:-TWIN.dy});
});

test('Connectors: a chalk cross drawn on either floor is there on the other, and wiped from both',()=>{
 let s=toggleChalkMark(party(2,5,21,2));
 assert.equal(at(s,2,5,21).chalkMark,true);
 assert.equal(at(s,GALLERY,17,5).chalkMark,true);
 s.floor=GALLERY;s.x=17;s.y=5;s=toggleChalkMark(s);
 assert.equal(at(s,GALLERY,17,5).chalkMark,false);
 assert.equal(at(s,2,5,21).chalkMark,false);
 // beside the church door
 const c=toggleChalkMark(party(UNDERCROFT,1,1,0));
 assert.equal(at(c,GALLERY,8,21).chalkMark,true);
 assert.ok(at(c,GALLERY,8,21).note,'the writing above the door stays');
 assert.equal(at(c,UNDERCROFT,1,1).note,undefined);
});

test('Connectors: what was seen from one floor is on the map of the other, walls and all',()=>{
 let s=party(2,5,18,2);
 for(let i=0;i<3;i++)s=moveParty(s,'forward',roll).state;
 assert.deepEqual([s.floor,s.x,s.y],[2,5,21]);
 for(const x of [4,5,6]){assert.ok(seen(s,2,x,22));assert.ok(seen(s,GALLERY,x+12,6),`${x}`);}
});

test('Connectors: a floor made later is given what was drawn and seen before',()=>{
 let s=party(2,5,17,2,false);
 s=toggleChalkMark(moveParty(s,'forward',roll).state);
 assert.equal(s.floors[GALLERY],undefined);
 installGallery(s);
 assert.equal(at(s,GALLERY,17,2).chalkMark,true);
 assert.ok(seen(s,GALLERY,17,2)&&seen(s,GALLERY,16,3));
});

test('Connectors: a saved game with two different halves loads with one, and loading again changes nothing',()=>{
 const s=party(2,1,1,1);
 at(s,2,5,20).chalkMark=true;at(s,GALLERY,17,8).chalkMark=true;
 s.floors[2]!.explored[19][5]=true;s.floors[GALLERY]!.explored[9][17]=true;
 const l=load(serializeExpedition(s));
 for(const [y,gy] of [[20,4],[24,8]]){assert.ok(at(l,2,5,y).chalkMark,`${y}`);assert.ok(at(l,GALLERY,17,gy).chalkMark,`${gy}`);}
 assert.ok(seen(l,GALLERY,17,3));assert.ok(seen(l,2,5,25));
 const again=load(serializeExpedition(l));
 assert.deepEqual([again.floors[2],again.floors[GALLERY]],[l.floors[2],l.floors[GALLERY]]);
});

test('Connectors: a door in a shared stretch is one door',()=>{
 const locked=():DungeonTile=>({kind:'door_locked',barred:true,barFrom:2});
 const s=party(2,5,21,0);
 s.floors[2]!.tiles[20][5]=locked();s.floors[GALLERY]!.tiles[4][17]=locked();
 // from the south side, where the bar is
 s.y=21;s.dir=0;
 const open=interactDungeon(s,'default',roll).state;
 assert.equal(at(open,2,5,20).kind,'door_open');
 assert.equal(at(open,GALLERY,17,4).kind,'door_open');
 assert.equal(at(open,GALLERY,17,4).barred,undefined);
 // a game in which only one half was opened
 const half=party(2,1,1,1);
 half.floors[2]!.tiles[20][5]={kind:'door_open',doorUnlocked:true};half.floors[GALLERY]!.tiles[4][17]=locked();
 syncConnectors(half.floors);
 assert.deepEqual(at(half,GALLERY,17,4),{kind:'door_open',doorUnlocked:true,barred:undefined,barFrom:undefined});
});

test('Connectors: an own map keeps to itself',()=>{
 const own=buildFloorFromBlueprint({id:GALLERY,name:'Vlastní',subtitle:'',era:'',isOutdoors:false,wallKind:'wall',rows:['#####','#...#','#####']});
 const s=party(2,5,21,2);
 s.floors[GALLERY]=own;
 const before=JSON.stringify(own);
 assert.equal(linked(s.floors,CONNECTORS[0]),false);
 assert.equal(twinSquare(s.floors,2,5,21),null);
 toggleChalkMark(s);
 assert.equal(JSON.stringify(s.floors[GALLERY]),before);
 assert.equal(passageCrossing({floors:s.floors,floor:2,x:5,y:22}),null);
});

test('Connectors: the whole stretch sounds like the floor that owns it',()=>{
 const crypt=estimateRoomAcoustics(party(2,5,20,2)),gallery=estimateRoomAcoustics(party(GALLERY,17,4,2));
 assert.deepEqual(gallery,crypt);
 assert.equal(estimateRoomAcoustics(party(GALLERY,17,14,2)).height,3.47,'beyond the grate the gallery sounds as before');
});

test('Underground: floor numbers stay, and every grate has a way through it and stone beside it',()=>{
 assert.deepEqual([GALLERY,UNDERCROFT],[4,5]);
 const s=party(2,1,1,1);
 for(const f of Object.values(s.floors))f?.tiles.forEach((row,y)=>row.forEach((t,x)=>{
  if(!t.barred)return;
  const open=(dx:number,dy:number)=>(f.tiles[y+dy]?.[x+dx]?.kind??'wall')!=='wall';
  const across=open(0,-1)&&open(0,1)&&!open(-1,0)&&!open(1,0),along=open(-1,0)&&open(1,0)&&!open(0,-1)&&!open(0,1);
  assert.ok(across||along,`grate ${f.id}:${x},${y}`);
 }));
});
