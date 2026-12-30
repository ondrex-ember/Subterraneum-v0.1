import assert from 'node:assert/strict';
import test from 'node:test';
import info from '../assets/subterraneum/shelters/info.json';
import kit from '../assets/subterraneum/shelters/kit.json';
import {PLAN,createPrecinct,onMap} from './precinctData';
import {FENCE_EDGES,PENS,SHELTER_CANOPIES,SHELTER_EDGES,SHELTER_SOLIDS,edgeSquares,gateSquare,shelterBoard,shelterPlacements,type ShelterPiece} from './shelterData';
import {thatchGeometry} from './thatch';
import {DRY_PLACES} from './outdoorSky';
import {TILE_METERS as S} from './world/coords';

const at=shelterPlacements();
const metres=(x:number,y:number)=>({x:(x-PLAN.x0)*S,z:(y-PLAN.y0)*S});
/** The plan a solid piece covers. */
const cover=(piece:ShelterPiece,p:{x:number;z:number;yaw:number})=>{const [w,,d]=info[piece].size,turned=Math.abs(Math.sin(p.yaw))>.5,ex=turned?d:w,ez=turned?w:d;return {x0:p.x-ex/2,x1:p.x+ex/2,z0:p.z-ez/2,z1:p.z+ez/2};};
const cross=(a:ReturnType<typeof cover>,b:ReturnType<typeof cover>)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>.001&&Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)>.001;
const PIECES_OF_FURNITURE=['sloup','zlab','jesle','bidlo','kotec'] as const;

test('every piece of the set is used, and as many times as the plan says',()=>{
 assert.deepEqual(Object.keys(at).sort(),Object.keys(kit).sort());
 assert.deepEqual(Object.fromEntries(Object.entries(at).map(([k,v])=>[k,v.length])),
  {sloup:66,vaznice:50,ohradka:101,branka:9,branka_kridlo:18,zlab:6,jesle:10,bidlo:2,kotec:2,holubnik:1,slama:11});
});

test('each of the nine parcels is fenced all round but for one gate, and the gate opens onto free ground',()=>{
 const map=createPrecinct();
 assert.equal(PENS.length,9);
 for(const s of PENS){
  assert.ok(s.entry,s.id);
  const sides=2*(s.w+s.h);
  assert.equal(FENCE_EDGES.filter(e=>e.pen===s.id).length,sides-1,s.id);
  const [gx,gy]=gateSquare(s),[dx,dy]={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]}[s.entry!],out=onMap(gx+dx,gy+dy),inside=onMap(gx,gy);
  assert.equal(map.tiles[out.y][out.x].kind,'floor',s.id+' outside its gate');
  assert.ok(!SHELTER_EDGES.has(`${inside.x},${inside.y},${out.x},${out.y}`),s.id+' the gate is open');
  assert.ok(edgeSquares(s,s.entry!).some(([x,y])=>x===gx&&y===gy));
 }
 for(const key of SHELTER_EDGES){const [ax,ay,bx,by]=key.split(',');assert.ok(SHELTER_EDGES.has(`${bx},${by},${ax},${ay}`),key);}
});

test('the furniture stands inside its parcel, clear of the fences and of each other',()=>{
 const fences=FENCE_EDGES.map(e=>{const {x,z}=metres(e.x,e.y),h=info.ohradka.size[2]/2;
  return e.side==='N'?{x0:x,x1:x+S,z0:z-h,z1:z+h}:e.side==='S'?{x0:x,x1:x+S,z0:z+S-h,z1:z+S+h}:e.side==='W'?{x0:x-h,x1:x+h,z0:z,z1:z+S}:{x0:x+S-h,x1:x+S+h,z0:z,z1:z+S};});
 const all=PIECES_OF_FURNITURE.flatMap(k=>at[k].map(p=>({k,box:cover(k,p)})));
 all.forEach((a,i)=>{
  assert.ok(PENS.some(s=>{const n=metres(s.x,s.y),f=metres(s.x+s.w,s.y+s.h);return a.box.x0>n.x&&a.box.z0>n.z&&a.box.x1<f.x&&a.box.z1<f.z;}),a.k+' inside a parcel');
  assert.ok(!fences.some(f=>cross(a.box,f)),a.k+' through a fence');
  for(const b of all.slice(i+1))assert.ok(!cross(a.box,b.box),a.k+' in '+b.k);
 });
});

test('eight roofs of thatch keep their ground dry, the dovecote has none',()=>{
 assert.equal(SHELTER_CANOPIES.length,8);
 assert.ok(SHELTER_CANOPIES.length+2<=DRY_PLACES,'the church keeps two places dry too');
 for(const c of SHELTER_CANOPIES){assert.ok(c.high>c.low&&c.x1>c.x0&&c.z1>c.z0,c.pen);assert.notEqual(c.pen,'columbarium');}
 const g=thatchGeometry(SHELTER_CANOPIES),p=g.getAttribute('position'),n=g.getAttribute('normal');
 assert.ok(p.count>0);
 // Seen from above, the upper faces of the bundles look up, on every side a roof falls to
 let up=0,down=0;for(let i=0;i<p.count;i++){if(n.getY(i)>.9)up++;else if(n.getY(i)<-.9)down++;}
 assert.equal(up,down);
 for(const c of SHELTER_CANOPIES){
  const one=thatchGeometry([c]),q=one.getAttribute('position'),m=one.getAttribute('normal');
  // the outside of the roof is wound outwards: on average the higher faces look up
  let sum=0;for(let i=0;i<q.count;i+=3)if(m.getY(i)>.9)sum+=q.getY(i);else if(m.getY(i)<-.9)sum-=q.getY(i);
  assert.ok(sum>0,c.pen+' inside out');
 }
});

test('what stands in the way has true heights, and the boards stand outside the fences',()=>{
 assert.ok(SHELTER_SOLIDS.every(o=>o.x1>o.x0&&o.z1>o.z0&&o.top>(o.bottom??0)));
 for(const s of PENS){
  const b=shelterBoard(s.id),n=metres(s.x,s.y),f=metres(s.x+s.w,s.y+s.h);
  assert.ok(b.x<n.x||b.x>f.x||b.z<n.z||b.z>f.z,s.id);
 }
});
