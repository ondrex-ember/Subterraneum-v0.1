import {infillAt,withoutInfill} from './staticInfill';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialFloors} from './dungeonData';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty} from './engine';
import {GALLERY,GALLERY_BLUEPRINT,GALLERY_PLAN,installGallery} from './galleryData';
import {buildFloorFromBlueprint} from './mapBlueprints';
import {readExpedition,serializeExpedition} from './saveState';
import {PASSAGE,installPassage,passageShift} from './wellPassage';
import {installSanctum} from './sanctum';
import type {Direction,DungeonTile,FloorMap,GameState} from './types';

const {crypt,gallery,shift,grate}=PASSAGE;
const roll=()=>20;
/** A party alone in the dungeon, with the well already climbed down once. */
function party(floor:number,x:number,y:number,dir:Direction):GameState{
 const s=createInitialGameState(1465,true);installGallery(s);
 s.enemies=[];s.crates=[];s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.mode='playing';
 return s;
}
const walk=(s:GameState,n:number)=>{for(let i=0;i<n;i++){const r=moveParty(s,'forward',roll);assert.ok(r.moved,`step ${i} at ${s.floor}:${s.x},${s.y} ${r.bumpReason??''}`);s=r.state;}return s;};

test('Passage: the two floors hold one straight corridor under the same plan column',()=>{
 const f=createInitialFloors(1465),g=buildFloorFromBlueprint(GALLERY_BLUEPRINT);
 assert.equal(crypt.x+4,gallery.x+GALLERY_PLAN.dx,'plan x');
 assert.equal(-5+shift,GALLERY_PLAN.dy,'plan y');
 assert.deepEqual([f[2].width,f[2].height,g.width,g.height],[crypt.width,crypt.height,gallery.width,gallery.height]);
 for(let y:number=crypt.y0;y<=crypt.y1;y++){
  assert.equal(f[2].tiles[y][crypt.x].kind,'floor');
  // no other corridor meets it: rock on both sides (the split wall of the statue's chamber stands beside it)
  for(const x of [crypt.x-1,crypt.x+1])assert.ok(['wall','breachable_wall'].includes(f[2].tiles[y][x].kind)||infillAt(2,x,y)?.kind==='door_locked',`${x},${y}`);
 }
 for(let y:number=gallery.y0;y<=gallery.y1;y++){
  assert.equal(g.tiles[y][gallery.x].kind,y===grate.y?'door_locked':'floor');
  for(const x of [gallery.x-1,gallery.x+1])assert.equal(g.tiles[y][x].kind,infillAt(GALLERY,x,y)?.kind??'wall');
 }
});

test('Passage: the grate opens first from the well side only, then the way goes both ways',()=>{
 let s=party(GALLERY,grate.x,grate.y-1,2);
 assert.equal(getContextualInteractLabel(s),'Prohlédnout mříž');
 s=interactDungeon(s,'default',roll).state;
 assert.equal(s.floors[GALLERY].tiles[grate.y][grate.x].kind,'door_locked');

 s=party(GALLERY,grate.x,grate.y+1,0);
 assert.equal(moveParty(s,'forward',roll).moved,false);
 assert.equal(getContextualInteractLabel(s),'Zvednout závoru a otevřít mříž');
 s=interactDungeon(s,'default',roll).state;
 assert.deepEqual(s.floors[GALLERY].tiles[grate.y][grate.x],{kind:'door_open',doorUnlocked:true,barred:undefined,barFrom:undefined});

 // north: from the room below the grate up to the sealed room of the crypt
 s=walk(s,grate.y+1-gallery.y0-PASSAGE.toCrypt);
 assert.deepEqual([s.floor,s.x,s.y],[crypt.floor,crypt.x,PASSAGE.toCrypt+shift]);
 s=walk(s,s.y-(crypt.y0-1));
 assert.deepEqual([s.floor,s.x,s.y],[crypt.floor,crypt.x,crypt.y0-1]);
 // and south again, into the gallery room
 s.dir=2;s=walk(s,grate.y+1+shift-(crypt.y0-1));
 assert.deepEqual([s.floor,s.x,s.y],[GALLERY,grate.x,grate.y+1]);
});

test('Passage: turning back in the middle does not flicker between the floors',()=>{
 let s=walk(party(crypt.floor,crypt.x,PASSAGE.toGallery-1,2),1);
 assert.equal(s.floor,GALLERY);
 const back=moveParty(s,'backward',roll).state;
 assert.equal(back.floor,GALLERY);
 assert.equal(moveParty(back,'forward',roll).state.floor,GALLERY);
});

test('Passage: the eye moves along with the squares, other changes of floor are left alone',()=>{
 assert.deepEqual(passageShift({floor:2,x:5,y:21},{floor:4,x:17,y:6},0,1),{x:12,y:-16});
 assert.deepEqual(passageShift({floor:4,x:17,y:5},{floor:2,x:5,y:20},0,-1),{x:-12,y:16});
 assert.equal(passageShift({floor:2,x:6,y:7},{floor:3,x:8,y:8},0,1),null);
 assert.equal(passageShift({floor:2,x:5,y:9},{floor:2,x:5,y:10},0,1),null);
});

test('Passage: the split wall beside it is struck from the passage; the old one by the gate is walled up',()=>{
 const s=party(crypt.floor,5,8,1);
 assert.equal(s.floors[2].tiles[8][6].kind,'wall');assert.equal(getContextualInteractLabel(s),null);
 s.y=11;assert.equal(getContextualInteractLabel(s),'Prohlédnout puklinu');
 s.bag.worn_iron_pickaxe=1;assert.equal(getContextualInteractLabel(s),'Prorazit krumpáčem');
});

test('Passage: an expedition saved before it gets it on both floors, and nothing else changes',()=>{
 const s=party(crypt.floor,1,1,1);
 const cut=(f:FloorMap,height:number):FloorMap=>({...f,height,tiles:f.tiles.slice(0,height),explored:f.explored.slice(0,height)});
 const rock=():DungeonTile=>({kind:'wall'});
 const old2=cut(withoutInfill(s.floors[2]),crypt.before);old2.tiles[crypt.y0]=old2.tiles[crypt.y0].map((t,x)=>x===crypt.x?rock():t);
 const oldGallery=withoutInfill(s.floors[GALLERY]);
 const old4={...oldGallery,tiles:oldGallery.tiles.map((r,y)=>y<=gallery.y1?r.map((t,x)=>x===gallery.x?rock():t):r)};
 const before={floors:{...s.floors,2:old2,4:old4}};
 const snapshot=JSON.stringify(before.floors);
 const patched={floors:before.floors};installPassage(patched);
 const rest={enemies:[],containers:[],world:s.world};installSanctum({...rest,floors:patched.floors});
 assert.deepEqual(patched.floors[2].tiles,withoutInfill(s.floors[2]).tiles);
 assert.deepEqual(patched.floors[GALLERY].tiles,withoutInfill(s.floors[GALLERY]).tiles);
 assert.equal(patched.floors[2].height,crypt.height);
 assert.equal(JSON.stringify(before.floors),snapshot,'the old floors are not written into');
 const twice={floors:patched.floors};installPassage(twice);assert.equal(twice.floors,patched.floors);
 // an opened grate survives saving and loading
 const open=interactDungeon(party(GALLERY,grate.x,grate.y+1,0),'default',roll).state;
 assert.equal(readExpedition(serializeExpedition(open)).floors[GALLERY].tiles[grate.y][grate.x].kind,'door_open');
});
