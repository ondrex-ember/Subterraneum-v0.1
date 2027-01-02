import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty,toggleChalkMark} from './engine';
import {SILVA_WEST,SILVA_CAVE,SILVA_PLAN,SILVA_CAVE_PLAN,SILVA_BANK,SILVA_ENTRY,SILVA_MARSH,SILVA_MARSH_TWIN,SILVA_MOUTH,SILVA_CAVE_ENTRY,SILVA_SHAFT_SEAM,SILVA_CAVE_SEAM,SILVA_BANK_PORTAL,SILVA_RETURN_PORTAL,BROOK_POINTS,brookAt,brookLevel,silvaBedMesh,silvaGround,silvaCaveGround,silvaBridgeDeck} from './silvaOccidentalisData';
import {seamShift} from './seams';
import {PALUS,PALUS_TUNNEL,PALUS_PLAN,TUNNEL_PLAN,PALUS_WATER,palusBedMesh,tunnelGround} from './palusData';
import {PLAN} from './precinctData';
import {installSilva,restoreSilvaAccess} from './silvaOccidentalis';
import {installPalus} from './palus';
import {twinSquare} from './connectors';
import {readExpedition,serializeExpedition} from './saveState';
import {deepAt,swimming} from './swim';
import {waterSource} from './water';
import {terrainHeight} from './ground';
import {isPartyTileWalkable} from './freeLook';
import {areaOf} from './edition';
import {buildSilvaOccidentalis,buildSilvaCave} from './silvaOccidentalisView';
import type {Direction,FloorMap,GameState} from './types';
const fresh=()=>{const s=createInitialGameState(1465,true);s.enemies=[];return s;};
const pos=(s:GameState,floor:number,x:number,y:number,dir:Direction=0)=>{Object.assign(s,{floor,x,y,dir,activeEnemyId:null});return s;};
const enter=()=>interactDungeon(pos(fresh(),SILVA_BANK.floor,SILVA_BANK.x,SILVA_BANK.y)).state;
const step=(s:GameState,dir:Direction,free=false)=>{s.dir=dir;const n=moveParty(s,'forward',()=>20,undefined,free,false,free);assert.ok(n.moved,`blocked ${s.floor}:${s.x},${s.y}, dir ${dir}: ${n.bumpReason}`);return n.state;};
const VEC=[[0,-1],[1,0],[0,1],[-1,0]] as const;
function route(m:FloorMap,x:number,y:number,tx:number,ty:number,shallow=true){
 const seen=new Set<string>([x+','+y]),q=[{x,y,path:[] as Direction[]}];
 for(let i=0;i<q.length;i++){const p=q[i];if(p.x===tx&&p.y===ty)return p.path;for(const [d,[dx,dy]] of VEC.entries()){const xx=p.x+dx,yy=p.y+dy,k=xx+','+yy,t=m.tiles[yy]?.[xx];if(!seen.has(k)&&(t?.kind==='floor'||shallow&&t?.kind==='water')){seen.add(k);q.push({x:xx,y:yy,path:[...p.path,d as Direction]});}}}
 throw Error(`No dry / shallow route ${m.id} ${x},${y} → ${tx},${ty}`);
}
const world=(p:{x:number;y:number},o:{x:number;y:number})=>[p.x+o.x,p.y+o.y];
const close=(a:number,b:number,msg='')=>assert.ok(Math.abs(a-b)<1e-6,`${msg}: ${a} != ${b}`);

test('Silva is lazy, on the real plan, with a reciprocal bank portal and untouched world generation',()=>{
 const s=pos(fresh(),SILVA_BANK.floor,SILVA_BANK.x,SILVA_BANK.y);
 assert.equal(s.floors[SILVA_WEST],undefined);assert.equal(s.floors[SILVA_CAVE],undefined);
 assert.deepEqual(s.floors[-2].tiles[3][10].portal,SILVA_BANK_PORTAL);
 assert.match(getContextualInteractLabel(s)??'',/západního lesa/);
 const n=interactDungeon(s).state;assert.deepEqual([n.floor,n.x,n.y],[9,34,49]);
 assert.deepEqual(n.floors[9].tiles[49][34].portal,SILVA_RETURN_PORTAL);assert.deepEqual(n.world,s.world);
 assert.deepEqual(world(SILVA_BANK,{x:PLAN.x0,y:PLAN.y0}),world(SILVA_ENTRY,SILVA_PLAN));
 assert.deepEqual(world(SILVA_MARSH,PALUS_PLAN),world(SILVA_MARSH_TWIN,SILVA_PLAN));
 assert.deepEqual(world(SILVA_MOUTH,SILVA_PLAN),world(SILVA_CAVE_ENTRY,SILVA_CAVE_PLAN));
 assert.deepEqual(world(SILVA_SHAFT_SEAM,TUNNEL_PLAN),world(SILVA_CAVE_SEAM,SILVA_CAVE_PLAN));
 assert.equal(areaOf(9),'surface');assert.equal(areaOf(10),'underground');
 const back=interactDungeon(n).state;assert.deepEqual([back.floor,back.x,back.y],[-2,10,3]);
 // The authored map contains neither a forced maze nor painted path tiles.
 const m=n.floors[9];let blockers=0;for(let y=1;y<38;y++)for(let x=1;x<50;x++){const t=m.tiles[y][x];if(t.kind==='bush_wall')blockers++;assert.notEqual(t.silva?.ground,'path');}
 assert.equal(blockers,232);assert.ok(route(m,34,49,42,17).length>20);assert.ok(route(m,34,49,50,26).length>20);
});

test('Silva is connected to Palus and the old shaft on foot, in both movement modes',()=>{
 for(const free of [false,true]){
  let s=enter();
  // Walk the new uninterrupted forest to the cave entrance.
  for(const d of route(s.floors[9],s.x,s.y,SILVA_MOUTH.x,SILVA_MOUTH.y))s=step(s,d,free);
  assert.deepEqual([s.floor,s.x,s.y],[9,42,17]);s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[10,3,3]);
  assert.deepEqual([interactDungeon(s).state.floor,interactDungeon(s).state.x,interactDungeon(s).state.y],[9,42,17]);
  // Walk down into the existing P8, without moving the procedural dungeon.
  const way=route(s.floors[10],s.x,s.y,18,16);assert.ok(way.length>20);
  for(const d of way)s=step(s,d,free);
  assert.deepEqual([s.floor,s.x,s.y],[10,18,16]);
  s=step(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[8,1,3]);
  s=step(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[8,0,3]);
  s=step(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[10,17,16]);
  assert.deepEqual(seamShift(10,8),{x:-18,y:-13});assert.deepEqual(seamShift(8,10),{x:18,y:13});
  // The other seam works in both directions and does not bounce on the shared square.
  pos(s,9,49,26,1);s=step(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[9,50,26]);
  s=step(s,1,free);assert.deepEqual([s.floor,s.x,s.y],[7,1,18]);
  s=step(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[7,0,18]);
  s=step(s,3,free);assert.deepEqual([s.floor,s.x,s.y],[9,49,26]);
  assert.deepEqual(seamShift(9,7),{x:-50,y:-8});assert.deepEqual(seamShift(7,9),{x:50,y:8});
 }
});

test('Silva migration preserves edited IDs, old Palus saves, chalk and new save roundtrip',()=>{
 const old=fresh();installPalus(old);delete old.floors[-2].tiles[3][10].portal;
 old.floors[7].tiles[18][0]={kind:'bush_wall'};old.floors[8].tiles[3][0]={kind:'wall'};old.floors[8].tiles[3][1]={kind:'wall'};
 const restored=readExpedition(serializeExpedition(old));assert.equal(restored.floors[9],undefined);assert.equal(restored.floors[10],undefined);
 assert.deepEqual(restored.floors[-2].tiles[3][10].portal,SILVA_BANK_PORTAL);assert.equal(restored.floors[7].tiles[18][0].kind,'floor');assert.equal(restored.floors[8].tiles[3][1].kind,'floor');
 let s=interactDungeon(pos(restored,-2,10,3)).state;assert.deepEqual(twinSquare(s.floors,-2,10,3),{floor:9,x:34,y:49});
 s=toggleChalkMark(pos(s,9,50,26));assert.ok(s.floors[7].tiles[18][0].chalkMark);
 s=readExpedition(serializeExpedition(s));assert.deepEqual([s.floor,s.x,s.y],[9,50,26]);assert.ok(s.floors[9].tiles[26][50].chalkMark);assert.ok(s.floors[7].tiles[18][0].chalkMark);
 const custom=fresh();custom.floors[9]={...custom.floors[1],id:9};assert.equal(installSilva(custom),false);assert.equal(custom.floors[10],undefined);
 const customBank=fresh();customBank.floors[-2].tiles[3][10]={kind:'floor'};restoreSilvaAccess(customBank);assert.equal(customBank.floors[-2].tiles[3][10].portal,undefined);
 const edited=fresh();installPalus(edited);edited.floors[8].tiles[3][0]={kind:'wall',note:{title:'Vlastní úprava',body:'Zůstat'}};restoreSilvaAccess(edited);assert.equal(edited.floors[8].tiles[3][0].note?.title,'Vlastní úprava');
});

test('Forest water, bridge and cave terrain follow the rendered metre datums',()=>{
 const s=enter(),m=s.floors[9];
 let prev=Infinity;for(const [x,z] of BROOK_POINTS){const b=brookAt(x,z);assert.ok(b.level<=prev+1e-9);prev=b.level;}
 close(brookLevel(1),PALUS_WATER);close(silvaBedMesh(150,79.5),palusBedMesh(0,55.5),'surface seam');
 close(silvaCaveGround(55.5,49.5),tunnelGround(10.5),'underground seam');
 assert.ok(silvaBedMesh(100.5,125)<PALUS_WATER-1);assert.ok(silvaBridgeDeck(125)>PALUS_WATER);
 close(terrainHeight(s,103.5,125),silvaGround(103.5,125,m));
 const river={x:33,y:42};assert.ok(deepAt(s,river.x,river.y));assert.ok(isPartyTileWalkable(s,river.x,river.y));pos(s,9,river.x,river.y);assert.ok(swimming(s));assert.equal(waterSource(s),'pool');
 pos(s,9,9,5);assert.equal(waterSource(s),'pool');assert.equal(swimming(s),false);
 pos(s,10,3,3);close(terrainHeight(s,10.5,10.5),silvaCaveGround(10.5,10.5));
});

test('Full forest and cave geometry build with finite positions, a continuous brook and real deck',()=>{
 const s=enter(),root=new THREE.Group(),v=buildSilvaOccidentalis(root,s.floors[9]);const cave=buildSilvaCave(root,s.floors[10]);
 assert.ok(v.silva&&v.silva.triangles>10000);assert.ok(v.silva.triangles<2_000_000,'mobile-scale geometry budget');assert.ok(v.silva.instances>200);assert.ok(v.silva.uniqueTriangles<v.silva.triangles*.72,'shared tree geometry');
 const river=root.getObjectByName('Silva · Morava water')!;assert.equal(river.position.y,PALUS_WATER);assert.ok(root.getObjectByName('Silva · Morava timber crossing'));assert.ok(root.getObjectByName('Silva · natural cave mouth'));assert.ok(cave.getObjectByName('Silva cave · sloping rock floor'));
 const brook=root.getObjectByName('Silva · downhill brook') as THREE.Mesh;const a=brook.geometry.getAttribute('position');for(let i=0;i<a.count;i++){assert.ok(Number.isFinite(a.getX(i)+a.getY(i)+a.getZ(i)));}close(a.getY(a.count-2),PALUS_WATER,'brook endpoint');
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const mat of Array.isArray(o.material)?o.material:[o.material])mat.dispose();}for(const t of o.userData.silvaTextures??[])t.dispose();});
});
