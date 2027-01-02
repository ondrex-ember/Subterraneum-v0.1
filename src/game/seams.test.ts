/** Guard of the walkable borders (seams.ts). It runs over every seam of the registry, every shared square, from
 * both sides, so a new border is tested by its entry in connectors.ts alone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CONNECTORS,connectorCells,type Connector} from './connectors';
import {createInitialGameState,moveParty,takeStair} from './engine';
import {deltaToMoveKind,isPartyTileWalkable,stepFree3DPosition} from './freeLook';
import {installGallery} from './galleryData';
import {buildLand} from './landView';
import {installPalus} from './palus';
import {readExpedition,serializeExpedition} from './saveState';
import {LAND_DEPTH,landBeyond,openBorder,seamAt,seamPassage,seamShift} from './seams';
import {installSilva} from './silvaOccidentalis';
import {installUndercroft} from './undercroft';
import type {Direction,GameState} from './types';

const STEP=[[0,-1],[1,0],[0,1],[-1,0]] as const;
const HEADING=[-Math.PI/2,0,Math.PI/2,Math.PI];
const SEAMS=CONNECTORS.filter(c=>c.seam);
const made=(()=>{const s=createInitialGameState(1465,true);installGallery(s);installUndercroft(s);installPalus(s);installSilva(s);s.enemies=[];s.crates=[];s.mode='playing';return s;})();
const party=(floor:number,x:number,y:number,dir:Direction):GameState=>Object.assign(structuredClone(made),{floor,x,y,dir});
/** Every shared square of a seam, seen from both of its maps. */
function sides(c:Connector){
 return connectorCells(c).flatMap(([x,y])=>{
  const a={floor:c.owner.floor,x,y},b={floor:c.twin.floor,x:x+c.twin.dx,y:y+c.twin.dy};
  const out=c.seam!.out,back=((out+2)%4) as Direction;
  return [{here:a,there:b,out},{here:b,there:a,out:back}];
 });
}
/** The walk of the free view, as DungeonViewport does it: move the body, cross a seam, then take the square. */
function body(state:GameState){
 let s=state,x=s.x+.5,y=s.y+.5;
 return {
  get s(){return s;},get x(){return x;},get y(){return y;},
  set(nx:number,ny:number){x=nx;y=ny;},
  go(dir:Direction,tiles:number,dt=1/60,sprint=false){
   const frames=Math.ceil(tiles/(1.68*(sprint?1.42:1)*dt));
   for(let i=0;i<frames;i++){
    s.dir=dir;
    const m=stepFree3DPosition(x,y,HEADING[dir],{forward:1,strafe:0,sprint},dt,(tx,ty)=>isPartyTileWalkable(s,tx,ty));
    x=m.x;y=m.y;
    const over=seamPassage(s.floors,s.floor,x*3,y*3);
    if(over){
     const ox=over.dx/3,oy=over.dz/3,next=takeStair(s,{floor:over.floor,x:Math.floor(x+ox),y:Math.floor(y+oy)});
     if(next.floor===over.floor){s=next;s.enemies=[];x+=ox;y+=oy;}
    }
    const tx=Math.floor(x),ty=Math.floor(y);
    if(tx!==s.x||ty!==s.y){
     const kind=deltaToMoveKind(s.dir,Math.sign(tx-s.x),Math.sign(ty-s.y))!;
     const n=moveParty(s,kind,()=>20,undefined,true,false,true);
     if(n.moved){s=n.state;s.enemies=[];}
     else{x=Math.max(s.x+.14,Math.min(s.x+.86,x));y=Math.max(s.y+.14,Math.min(s.y+.86,y));}
    }
   }
  },
 };
}

test('Seams: every shared square of the registry can be crossed from both of its maps',()=>{
 assert.deepEqual(SEAMS.map(c=>c.id),['silva_marsh','silva_cave','palus_tunnel']);
 assert.equal(connectorCells(SEAMS[0]).length,40,'the whole bank between the marsh and the forest');
 for(const c of SEAMS)for(const {here,there,out} of sides(c)){
  const s=seamAt(made.floors,here.floor,here.x,here.y);
  assert.ok(s,`${c.id} ${here.floor}:${here.x},${here.y}`);
  assert.deepEqual([s.out,s.to],[out,there]);
  assert.deepEqual(seamShift(here.floor,there.floor),{x:there.x-here.x,y:there.y-here.y});
 }
});

for(const [name,dt,sprint] of [['a fast frame rate',1/60,false],['a slow frame and a run',.08,true]] as const)
test(`Seams: the body of the free view goes over and comes back, never stuck (${name})`,()=>{
 for(const c of SEAMS)for(const {here,there,out} of sides(c)){
  const back=((out+2)%4) as Direction,[ox,oy]=STEP[out],label=`${c.id} ${here.floor}:${here.x},${here.y}`;
  const inward={x:here.x-ox,y:here.y-oy},room=isPartyTileWalkable(party(here.floor,here.x,here.y,out),inward.x,inward.y);
  const beyond=isPartyTileWalkable(party(there.floor,there.x,there.y,out),there.x+ox,there.y+oy);
  // from the shared square itself, as after loading a saved game, and from the square before it
  for(const from of room?[here,{...here,...inward}]:[here]){
   const w=body(party(from.floor,from.x,from.y,out));
   w.go(out,2.2,dt,sprint);
   assert.equal(w.s.floor,there.floor,label+': over');
   assert.equal(w.s.floor===there.floor&&seamPassage(w.s.floors,w.s.floor,w.x*3,w.y*3),null,label+': does not bounce');
   if(beyond)assert.ok((w.x-there.x-.5)*ox+(w.y-there.y-.5)*oy>.6,label+': on into the other map');
   w.go(back,3,dt,sprint);
   assert.equal(w.s.floor,here.floor,label+': and back');
   if(room)assert.ok((w.x-here.x-.5)*ox+(w.y-here.y-.5)*oy<-.5,label+': on into the first map');
  }
 }
});

test('Seams: walking along a border the party is not tossed from map to map',()=>{
 const c=SEAMS[0],cells=connectorCells(c);
 for(const {here,out} of [sides(c)[0],sides(c)[1]]){
  const w=body(party(here.floor,here.x,here.y,2));
  // a little towards the other map, short of going over
  w.set(here.x+.5+STEP[out][0]*.12,here.y+.5);
  w.go(2,cells.length-1,1/30);
  assert.equal(w.s.floor,here.floor);
  assert.ok(w.y>here.y+cells.length-2,`walked the whole bank: ${w.y}`);
 }
});

test('Seams: on the grid one steps over from the shared square, and only outwards',()=>{
 for(const c of SEAMS)for(const {here,there,out} of sides(c)){
  const [ox,oy]=STEP[out],label=`${c.id} ${here.floor}:${here.x},${here.y}`;
  const step=(dir:Direction)=>moveParty(party(here.floor,here.x,here.y,dir),'forward',()=>20,undefined,true);
  const over=step(out);
  if(over.moved)assert.deepEqual([over.state.floor,over.state.x,over.state.y],[there.floor,there.x+ox,there.y+oy],label);
  else assert.ok(!isPartyTileWalkable(party(there.floor,there.x,there.y,out),there.x+ox,there.y+oy),label+': only what stands there stops it');
  const back=step(((out+2)%4) as Direction);
  assert.equal(back.state.floor,here.floor,label+': stepping back stays');
 }
});

test('Seams: a saved game with the old hedge along the bank is opened, chalk crosses stay',()=>{
 const old=structuredClone(made),[c]=SEAMS;
 for(const {here} of sides(c)){
  const row=old.floors[here.floor]!.tiles[here.y];
  if(row[here.x].kind==='floor')row[here.x]={kind:'bush_wall',silva:{ground:'leaves',density:'dense',seed:1},...(here.y%10===5?{chalkMark:true}:{})};
 }
 const s=readExpedition(serializeExpedition(old));
 for(const {here} of sides(c)){
  const tile=s.floors[here.floor]!.tiles[here.y][here.x];
  assert.equal(tile.kind,made.floors[here.floor]!.tiles[here.y][here.x].kind,`${here.floor}:${here.x},${here.y}`);
  if(here.floor===7&&here.y%10===5&&made.floors[7]!.tiles[here.y][here.x].kind==='floor')assert.ok(tile.chalkMark,'chalk');
 }
});

test('Seams: across an open border the ground is drawn once, without a gap',()=>{
 assert.deepEqual(landBeyond(7,f=>f===9?3:4).map(b=>[b.neighbour,b.here.x0,b.here.x1]),[[9,1-LAND_DEPTH,1]]);
 assert.deepEqual(landBeyond(9,f=>f===9?3:4).map(b=>[b.neighbour,b.here.x0,b.here.x1]),[[7,51,51+LAND_DEPTH]]);
 assert.ok(openBorder(7,9)&&openBorder(9,7));assert.ok(!openBorder(8,10)&&!openBorder(null,7));
 for(const floor of [7,9]){
  const root=new THREE.Group();buildLand(root,floor,made.floors);root.updateMatrixWorld(true);
  const count=new Map<string,number>(),p=new THREE.Vector3();
  root.traverse(o=>{
   if(!(o instanceof THREE.Mesh)||!/ terrain$|ground and riverbed/.test(o.name))return;
   const a=o.geometry.getAttribute('position');
   for(let i=0;i<a.count;i+=3){
    let x=0,z=0;for(let k=0;k<3;k++){p.fromBufferAttribute(a,i+k).applyMatrix4(o.matrixWorld);x+=p.x/3;z+=p.z/3;}
    const key=Math.floor(x)+','+Math.floor(z);count.set(key,(count.get(key)??0)+1);
   }
  });
  for(const [key,n] of count)assert.equal(n,2,`floor ${floor}, metre ${key}: drawn ${n/2} times`);
  // every metre around the shared column, from deep in the neighbour to deep in this map
  const x=floor===7?0:50,rows=floor===7?[1,41]:[9,49];
  for(let mz=rows[0]*3;mz<rows[1]*3;mz++)for(let mx=(x-LAND_DEPTH+1)*3;mx<(x+LAND_DEPTH)*3;mx++)assert.ok(count.has(mx+','+mz),`floor ${floor}: gap at ${mx},${mz}`);
 }
});
