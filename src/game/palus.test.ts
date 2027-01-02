import {crackBetween} from './cracks';
import {VECTORS} from './world/coords';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty,toggleChalkMark} from './engine';
import {installPalus,restorePalusAccess} from './palus';
import {BANK,PALUS,PALUS_ENTRY,PALUS_PLAN,PALUS_TUNNEL,PALUS_WATER,SHAFT,SHAFT_BOTTOM,TUNNEL_PLAN,TUNNEL_SEAM,GALLERY_SEAM,bridgeAt,bridgeDeck,palusBedMesh,palusGround,tunnelGround} from './palusData';
import {seamShift} from './seams';
import {PLAN} from './precinctData';
import {GALLERY_PLAN,installGallery} from './galleryData';
import {buildPalus,buildPalusTunnel} from './palusView';
import {readExpedition,serializeExpedition} from './saveState';
import {deepAt,swimming} from './swim';
import {isPartyTileWalkable} from './freeLook';
import {terrainHeight} from './ground';
import {twinSquare} from './connectors';
import {areaOf} from './edition';
import type {GameState,Direction,FloorMap} from './types';
const fresh=()=>{const s=createInitialGameState(1465,true);s.enemies=[];return s;};
const roll=()=>20;
const pos=(s:GameState,floor:number,x:number,y:number,dir:Direction)=>{Object.assign(s,{floor,x,y,dir,activeEnemyId:null});return s;};
const enter=()=>interactDungeon(pos(fresh(),BANK.floor,BANK.x,BANK.y,0)).state;
const next=(s:GameState,dir:Direction,free=false)=>{
 s.dir=dir;
 const [dx,dy]=VECTORS[dir];const leap=!!crackBetween(s.floor,s,{x:s.x+dx,y:s.y+dy});
 const r=moveParty(s,'forward',roll,undefined,free,leap,free);assert.ok(r.moved,`step ${s.floor} ${s.x},${s.y} dir ${dir}: ${r.bumpReason} mode ${s.mode}`);return r.state;
};
function path(m:FloorMap,x:number,y:number,tx:number,ty:number){
 const seen=new Set<string>([x+','+y]),q=[{x,y,route:[] as Direction[]}];
 for(let i=0;i<q.length;i++){
  const p=q[i];if(p.x===tx&&p.y===ty)return p.route;
  for(const [d,[dx,dy]] of [[0,[0,-1]],[1,[1,0]],[2,[0,1]],[3,[-1,0]]] as const){
   const xx=p.x+dx,yy=p.y+dy,k=xx+','+yy;
   if(!seen.has(k)&&m.tiles[yy]?.[xx]?.kind==='floor'){seen.add(k);q.push({x:xx,y:yy,route:[...p.route,d]});}
  }
 }
 throw new Error('No dry route');
}
test('Palus uses fixed map numbers, same physical bank, shaft and gallery coordinates',()=>{
 const s=pos(fresh(),BANK.floor,BANK.x,BANK.y,0);
 assert.equal(s.floors[PALUS],undefined);assert.equal(s.floors[PALUS_TUNNEL],undefined);
 assert.match(getContextualInteractLabel(s)??'',/močálů/);
 assert.equal(areaOf(PALUS),'surface');assert.equal(areaOf(PALUS_TUNNEL),'underground');
 const n=interactDungeon(s).state;assert.deepEqual([n.floor,n.x,n.y],[7,20,41]);
 assert.deepEqual([BANK.x+PLAN.x0,BANK.y+PLAN.y0],[PALUS_ENTRY.x+PALUS_PLAN.x,PALUS_ENTRY.y+PALUS_PLAN.y]);
 assert.deepEqual([SHAFT.x+PALUS_PLAN.x,SHAFT.y+PALUS_PLAN.y],[SHAFT_BOTTOM.x+TUNNEL_PLAN.x,SHAFT_BOTTOM.y+TUNNEL_PLAN.y]);
 assert.deepEqual([GALLERY_SEAM.x+GALLERY_PLAN.dx,GALLERY_SEAM.y+GALLERY_PLAN.dy],[TUNNEL_SEAM.x+TUNNEL_PLAN.x,TUNNEL_SEAM.y+TUNNEL_PLAN.y]);
 assert.deepEqual([interactDungeon(n).state.floor,interactDungeon(n).state.x,interactDungeon(n).state.y],[BANK.floor,BANK.x,BANK.y]);
 assert.deepEqual(n.world,s.world);
});
test('Palus route: dry crossing, reciprocal shaft, long walked tunnel and existing gallery in grid and free modes',()=>{
 for(const free of [false,true]){
  let s=enter();
  for(const d of path(s.floors[PALUS],s.x,s.y,SHAFT.x,SHAFT.y))s=next(s,d,free);
  assert.deepEqual([s.x,s.y],[SHAFT.x,SHAFT.y]);
  s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[8,3,3]);
  const back=interactDungeon(s).state;assert.deepEqual([back.floor,back.x,back.y],[7,10,22]);
  const route=path(s.floors[8],s.x,s.y,8,63);assert.ok(route.length>=75);
  for(const d of route)s=next(s,d,free);
  // the shared square is reached on the map one came by; walking on goes over to the galleries
  assert.deepEqual([s.floor,s.x,s.y],[8,8,63]);
  s=next(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[4,1,13]);
  s.enemies=[];
  s=next(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[4,0,13]);
  s=next(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[8,7,63]);
  s=next(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[8,8,63]);
  s=next(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[4,1,13]);
  s=next(s,3,free);
  assert.deepEqual(seamShift(8,4),{x:-8,y:-50});assert.deepEqual(seamShift(4,8),{x:8,y:50});
  // Already-established passage under the church, not a second or shrunken crypt.
  for(const d of path(s.floors[4],0,13,8,21))s=next(s,d,free);
  assert.equal(s.floor,5);
 }
});
test('Palus lazy migration and shared chalk do not mutate a different expedition; custom ID is preserved',()=>{
 const a=fresh(),b=fresh();installPalus(a);
 let s=toggleChalkMark(pos(a,7,20,41,0));
 assert.ok(s.floors[-2].tiles[3][46].chalkMark);assert.equal(b.floors[-2].tiles[3][46].chalkMark,undefined);
 s=readExpedition(serializeExpedition(s));assert.ok(s.floors[7].tiles[41][20].chalkMark);
 installGallery(s);
 assert.deepEqual(twinSquare(s.floors,4,0,13),{floor:8,x:8,y:63});
 const own=fresh();own.floors[7]={...own.floors[1],id:7};assert.equal(installPalus(own),false);
 const old=fresh();installGallery(old);old.floors[4].tiles[13][0]={kind:'wall'};restorePalusAccess(old);assert.equal(old.floors[4].tiles[13][0].kind,'floor');
 assert.equal(old.floors[7],undefined);
});
test('Palus water, crossing and underground slope share rendered heights and real walk/swim tiles',()=>{
 const s=enter(),m=s.floors[7],t=s.floors[8];
 assert.ok(m.tiles.flat().some(t=>t.kind==='cave_pool'));
 assert.ok(m.tiles.flat().filter(t=>t.kind==='floor').length>600,'extensive dry and marsh land, not only a channel');
 assert.ok(palusBedMesh(31.5,67.5)>PALUS_WATER+2.5,'wellhead on raised ground');
 assert.ok(palusBedMesh(58.5,110.5)<PALUS_WATER-1);assert.ok(bridgeDeck(110)>PALUS_WATER);
 assert.equal(bridgeAt(20,36,m),true);assert.equal(terrainHeight(s,61.5,110),palusGround(61.5,110,m));
 assert.ok(deepAt(s,19,36));assert.ok(isPartyTileWalkable(s,19,36));
 pos(s,7,19,36,0);assert.ok(swimming(s));
 assert.ok(tunnelGround(48)<-7);assert.equal(tunnelGround(190),0);
 const root=new THREE.Group(),v=buildPalus(root,m),tun=buildPalusTunnel(root,t);
 assert.ok(v.water);const water=root.getObjectByName('Morava · connected water surface')!;assert.equal(water.position.y,PALUS_WATER);
 assert.ok(root.getObjectByName('Palus · ground and riverbed'));assert.ok(tun.getObjectByName('Palus tunnel · graded floor'));
});
