import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {karstForms,basinAt} from './caveKarst';
import {karstTriangles,karstPropTriangles} from './caveKarstMesh';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {generateChunk} from './generateChunk';
import {getTile,patchTile} from './worldStore';
import {createInitialGameState} from '../engine';
import {makeRoofSampler} from './caveAppearance';
import {worldLayout,isRoom} from './worldLayout';
import {caveChunk,CHUNK} from './coords';
import {CAVE_PIT,CAVE_POOL} from './caveRelief';
import {forageAnchors} from './caveForage';
import {isPartyTileWalkable,FREE_PLAYER_RADIUS} from '../freeLook';
import {TILE_METERS} from './coords';
const stateAt=(x:number,y:number,seed=1465)=>{const s=createInitialGameState(seed,true);s.floor=3;s.world.generatorVersion=2;s.world.breached=true;s.x=x;s.y=y;return s;};
const pure=(seed:number,cx:number,cy:number)=>{
 const s=stateAt(cx*CHUNK+7,cy*CHUNK+7,seed),get=(x:number,y:number)=>getTile(s,x,y),roof=makeRoofSampler(seed,(x,y)=>!['wall','fixture'].includes(get(x,y)?.kind??'wall'),2);
 return karstForms(seed,2,cx,cy,get,roof);
};
test('fixed halls have separate environment stories; the shaft greenery does not spread into dark pools or other fixed chunks',()=>{
 const garden=pure(1465,0,1),pool=pure(1465,0,0);
 assert.equal(garden.filter(f=>f.kind==='garden').length,6);assert.equal(garden.filter(f=>f.kind==='root').length,4);
 assert.ok(garden.some(f=>f.y<-9));assert.ok(garden.filter(f=>f.kind==='garden').every(f=>Math.hypot(f.x-24.95,f.z-64.05)<4.0));
 assert.ok(garden.filter(f=>f.kind==='root').every(f=>f.y-f.h>=3.0));
 assert.equal(pool.filter(f=>f.kind==='rimstone').length,3);assert.ok(pool.some(f=>f.kind==='curtain'));assert.ok(pool.every(f=>f.kind!=='garden'&&f.kind!=='root'));
 assert.ok(pool.filter(f=>f.kind==='rimstone').every(f=>f.z+f.rz<CAVE_POOL.cz-2.7&&f.h<=.46));
 assert.equal(pure(1465,1,1).length,0);assert.equal(pure(1465,1,0).length,0);
});
test('V2 side chunk composition is deterministic, varied, away from portals, rooms, loot and central passage',()=>{
 const kinds=new Set<string>();let nonempty=0;const layouts=new Set<string>();
 for(const seed of [1465,69421,0xffffffff])for(let cx=-3;cx<=3;cx++)for(let cy=-3;cy<=3;cy++){
  if(caveChunk(cx,cy))continue;
  const forms=pure(seed,cx,cy),again=pure(seed,cx,cy),layout=worldLayout(seed,cx,cy),base=generateChunk(seed,2,cx,cy);
  assert.deepEqual(forms,again);assert.ok(forms.length<=11);
  if(isRoom(layout)){assert.equal(forms.length,0);continue;}
  if(forms.length){nonempty++;layouts.add(layout);}
  for(const f of forms){kinds.add(f.kind);const lx=f.tx-cx*CHUNK,ly=f.ty-cy*CHUNK;
   assert.ok(lx>=2&&lx<14&&ly>=2&&ly<14);const cell=base.tiles[lx+ly*CHUNK];assert.equal(cell.kind,'floor');assert.equal(cell.loot,undefined);assert.equal(cell.note,undefined);
   assert.ok(f.h>0&&Number.isFinite(f.y));if(f.kind==='curtain'||f.kind==='stalactite')assert.ok(f.y-f.h>=2.55);
  }
 }
 assert.ok(nonempty>90);assert.equal(layouts.size,4);for(const k of ['basin','column','slab','curtain','talus','rimstone'])assert.ok(kinds.has(k),k);
 assert.notDeepEqual(pure(1465,2,0),pure(69421,2,0));
});
test('every form produces finite, nondegenerate triangles; basins have real below-grade bottom, mineral roots are volumetric',()=>{
 const forms=[...pure(1465,0,0),...pure(1465,0,1),...pure(1465,2,0)];
 for(const f of forms){const ts=karstTriangles(f);assert.ok(ts.length>7,f.kind);
  for(const t of ts){assert.ok([...t.a,...t.b,...t.c,...t.uv,...t.tint,t.shade].every(Number.isFinite));const a=new THREE.Vector3(...t.a),b=new THREE.Vector3(...t.b),c=new THREE.Vector3(...t.c);assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-16);}
  if(f.kind==='basin'){assert.ok(basinAt(forms,f.x-.75,f.z-.75)===f);const ys=ts.flatMap(t=>[t.a[1],t.b[1],t.c[1]]);assert.ok(Math.min(...ys)<-.16);assert.ok(ts.filter(t=>t.surface==='water').every(t=>t.a[1]===-.055&&t.b[1]===-.055&&t.c[1]===-.055));}
  if(f.kind==='rimstone')assert.ok(ts.some(t=>t.surface==='water'&&t.a[1]>0));
 }
});
test('actual merged streamed geometry contains a garden and cutout; marking a tile leaves seed layout fixed and releasing nodes reclaims flora',()=>{
 const s=stateAt(8,22),before=JSON.stringify(s),r=new CaveChunkRenderer();for(let i=0;i<9;i++)r.update(s);r.root.updateMatrixWorld(true);
 const node=r.root.getObjectByName('Cave 0,1')!;const flora=node.getObjectByName('CARSUS skylight growth') as THREE.Mesh;
 assert.ok(flora?.geometry.getAttribute('position').count>1000);assert.equal(JSON.stringify(s),before);
 let freed=false;flora.geometry.addEventListener('dispose',()=>freed=true);
 s.x=41;s.y=11;for(let i=0;i<9;i++)r.update(s);assert.ok(freed);r.root.updateMatrixWorld(true);
 const wet=r.root.getObjectByName('Cave 2,0')!,forms=wet.userData.karst as ReturnType<typeof pure>,basin=forms.find(f=>f.kind==='basin')!;
 assert.ok(basin);const m=wet.getObjectByName('merged cave rock') as THREE.Mesh;
 const ray=(y:number)=>new THREE.Raycaster(new THREE.Vector3(basin.x,y,basin.z),new THREE.Vector3(0,-1,0)).intersectObject(m,false)[0];
 assert.ok(Math.abs(ray(.7).point.y+.055)<.001);assert.ok(ray(-.10).point.y<-.17); // no original floor triangles remain
 const baseline=JSON.stringify(forms);patchTile(s,Math.floor(basin.x/3),Math.floor(basin.z/3),{chalkMark:true});for(let i=0;i<9;i++)r.update(s);
 assert.equal(JSON.stringify(r.root.getObjectByName('Cave 2,0')!.userData.karst),baseline);
 r.dispose();
});

test('legacy rock instances now have genuine thickness across all three axes',()=>{
 for(const kind of ['dripstone','rubble'] as const){const ts=karstPropTriangles(kind),points=ts.flatMap(t=>[t.a,t.b,t.c]),extent=[0,1,2].map(i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i])));assert.ok(ts.length>=40&&ts.length<=60,kind+' '+ts.length);assert.ok(extent.every(n=>n>.55));}
});

test('in the fixed halls nothing taller than a step stands where the party walks (the stones have no collision)',()=>{
 const s=stateAt(7,7),open=(x:number,y:number)=>isPartyTileWalkable(s,x,y),near=FREE_PLAYER_RADIUS*TILE_METERS;
 // how far a point lies inside the area the middle of the party can reach, in metres
 const reach=(x:number,z:number)=>{const tx=Math.floor(x/3),ty=Math.floor(z/3);if(!open(tx,ty))return 0;
  let wall=9;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(open(tx+dx,ty+dy))continue;const X=(tx+dx)*3,Z=(ty+dy)*3;
   wall=Math.min(wall,Math.hypot(x-Math.max(X,Math.min(x,X+3)),z-Math.max(Z,Math.min(z,Z+3))));}return wall-near;};
 const solid=[...pure(1465,0,0),...pure(1465,0,1)].filter(f=>['boulder','slab','column','talus','rimstone'].includes(f.kind)&&f.y>=0);
 assert.equal(solid.length,16,'every stone of both halls is still there');
 for(const f of solid)for(const t of karstTriangles(f))for(const p of [t.a,t.b,t.c])
  if(p[1]>.35)assert.ok(reach(p[0],p[2])<=.3,`${f.kind} at ${f.x},${f.z} sticks ${reach(p[0],p[2]).toFixed(2)} m into the way`);
});
test('no formation buries moss, roots, stones or mushrooms that can be gathered',()=>{
 // highest rock over a point, from the triangles that cover it in plan
 const over=(ts:ReturnType<typeof karstTriangles>,x:number,z:number)=>{let top=-99;for(const {a,b,c} of ts){
  const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-9)continue;
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
  if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,u*a[1]+v*b[1]+(1-u-v)*c[1]);}return top;};
 let spots=0;
 for(const seed of [1465,69421,0xffffffff])for(let cx=-3;cx<=3;cx++)for(let cy=-3;cy<=3;cy++){
  if(caveChunk(cx,cy))continue;
  const forms=pure(seed,cx,cy),base=generateChunk(seed,2,cx,cy).tiles,floor=forms.filter(f=>!['curtain','stalactite'].includes(f.kind));
  const rock=floor.filter(f=>f.kind!=='basin').flatMap(f=>karstTriangles(f));
  for(const a of forageAnchors(seed,2,cx,cy,base)){
   spots++;const x=cx*CHUNK*3+a.x,z=cy*CHUNK*3+a.z;
   assert.ok(over(rock,x,z)<a.y+.1,`${a.kind} buried in chunk ${cx},${cy} of seed ${seed}`);
   assert.ok(!floor.some(f=>f.kind==='basin'&&Math.abs(x-f.x)<.75&&Math.abs(z-f.z)<.75),`${a.kind} over a basin`);
  }
 }
 assert.ok(spots>500);
});
