/** Turns the delivered bestiary files (<art>_v0.3.glb) into the game's ones:
 * fewer triangles and hairs, smaller textures, the paws freed from the head,
 * bones named as `src/game/creatureSkin.ts` expects and everything in game size.
 *
 *   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node scripts/adapt-creature-models.mjs <folder with the delivered files> [src/assets/subterraneum/models]
 */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplifyPrimitive,textureCompress,resample,quantize,prune,dedup,joinPrimitives} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {statSync} from 'node:fs';
import {join} from 'node:path';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, from,to='src/assets/subterraneum/models']=process.argv;
if(!from){console.error('Give the folder with the *_v0.3.glb files.');process.exit(1);}
for(const art of ['giant_rat','giant_toad','cave_dog','wolf','giant_snake','spider_mother','spiderling'])
 await adapt(join(from,art+'_v0.3.glb'),join(to,art+'.glb'),art);

async function adapt(inPath,outPath,art){
const doc=await io.read(inPath);await MeshoptSimplifier.ready;
const mesh=doc.getRoot().listMeshes()[0],prims=mesh.listPrimitives();
const arr=a=>a.getArray();
/** Connected parts of a primitive (vertices welded by position). */
function parts(prim){
 const pos=prim.getAttribute('POSITION'),idx=arr(prim.getIndices()),n=pos.getCount(),key=new Map(),w=new Int32Array(n),v=[0,0,0];
 for(let i=0;i<n;i++){pos.getElement(i,v);const k=v.map(x=>Math.round(x*2000)).join();if(!key.has(k))key.set(k,key.size);w[i]=key.get(k);}
 const par=Array.from({length:key.size},(_,i)=>i),f=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a];}return a;};
 for(let t=0;t<idx.length;t+=3){const a=f(w[idx[t]]),b=f(w[idx[t+1]]),c=f(w[idx[t+2]]);par[b]=a;par[f(c)]=a;}
 const out=new Map();for(let t=0;t<idx.length;t+=3){const r=f(w[idx[t]]);(out.get(r)??out.set(r,[]).get(r)).push(t);}
 return [...out.values()];
}
/** Scale a part across its own longest axis. */
function widen(prim,tris,factor){
 const pos=prim.getAttribute('POSITION'),idx=arr(prim.getIndices()),ids=[...new Set(tris.flatMap(t=>[idx[t],idx[t+1],idx[t+2]]))];
 const ps=ids.map(i=>pos.getElement(i,[]).slice()),c=[0,1,2].map(k=>ps.reduce((s,p)=>s+p[k],0)/ps.length);
 let axis=[0,1,0],far=0;for(const a of ps)for(const b of ps){const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);if(d>far){far=d;axis=[(a[0]-b[0])/d,(a[1]-b[1])/d,(a[2]-b[2])/d];}if(ps.length>80)break;}
 ids.forEach((i,j)=>{const t=ps[j].reduce((s,x,k)=>s+(x-c[k])*axis[k],0);pos.setElement(i,ps[j].map((x,k)=>c[k]+axis[k]*t+(x-c[k]-axis[k]*t)*factor));});
}
const keep=(prim,tris)=>{const idx=arr(prim.getIndices()),out=new Uint32Array(tris.length*3);tris.forEach((t,i)=>out.set([idx[t],idx[t+1],idx[t+2]],i*3));prim.getIndices().setArray(out);};
const named=n=>prims.filter(p=>p.getMaterial().getName().includes(n));
// Thousands of loose hairs are smaller than a pixel here and only speckle the
// figure, so they go; the painted skin carries the coat. Whiskers stay, halved.
for(const prim of named('fur')){
 const kept=[];let whisker=0;
 for(const tris of parts(prim)){
  if(tris.length<=4)continue;
  if(art==='giant_rat'&&(tris.length===44||tris.length===45)){if(whisker++%2===0){kept.push(...tris);widen(prim,tris,1.7);}continue;}
  kept.push(...tris);
 }
 keep(prim,kept);
}
// The wolf's and the dog's eyes are lit in the game; a size up, or they vanish.
if(art==='wolf'||art==='cave_dog')for(const prim of named('eye')){
 const pos=prim.getAttribute('POSITION'),idx=arr(prim.getIndices()),done=new Set();
 for(const tris of parts(prim)){
  const ids=[...new Set(tris.flatMap(t=>[idx[t],idx[t+1],idx[t+2]]))].filter(i=>!done.has(i)),ps=ids.map(i=>pos.getElement(i,[]).slice());
  const c=[0,1,2].map(k=>ps.reduce((s,p)=>s+p[k],0)/ps.length);
  ids.forEach((i,j)=>{done.add(i);pos.setElement(i,ps[j].map((x,k)=>c[k]+(x-c[k])*1.45));});
 }
}
// The automatic skinning tied the front toes to the head, so they stretched
// into spikes whenever the head moved. Walk over the skin from the toe tips and
// hand everything within reach back to its own leg.
const PAW={giant_rat:{x:.22,y:.07,z:[.6,1.35],r:.42},giant_toad:{x:.62,y:.08,z:[.4,1.1],r:.36},cave_dog:{x:.14,y:.07,z:[.5,1.3],r:.5},wolf:{x:.16,y:.07,z:[.5,1.3],r:.5}}[art];
if(PAW){
 const bones=doc.getRoot().listSkins()[0].listJoints().map(n=>n.getName());
 const headish=new Set(['head','jaw','neck','tongue']),seen=new Set();
 const skinPrim=named('skin')[0],P=skinPrim.getAttribute('POSITION'),I=arr(skinPrim.getIndices());
 const key=new Map(),pts=[],w0=[];
 for(let i=0;i<P.getCount();i++){const p=P.getElement(i,[]).slice(),k=p.map(v=>Math.round(v*2000)).join();if(!key.has(k)){key.set(k,pts.length);pts.push(p);}w0.push(key.get(k));}
 const adj=pts.map(()=>[]);
 for(let t=0;t<I.length;t+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){const u=w0[I[t+a]],v=w0[I[t+b]],d=Math.hypot(...pts[u].map((x,k)=>x-pts[v][k]));adj[u].push([v,d]);adj[v].push([u,d]);}
 const dist=pts.map(p=>Math.abs(p[0])>PAW.x&&p[1]<PAW.y&&p[2]>PAW.z[0]&&p[2]<PAW.z[1]?0:Infinity),queue=dist.map((d,i)=>d===0?i:-1).filter(i=>i>=0);
 while(queue.length){const u=queue.shift();for(const [v,d] of adj[u])if(dist[u]+d<dist[v]&&dist[u]+d<PAW.r){dist[v]=dist[u]+d;queue.push(v);}}
 const cell=p=>p.map(v=>Math.floor(v/.1)),near=new Map();
 pts.forEach((p,i)=>{if(dist[i]<PAW.r){const k=cell(p).join();(near.get(k)??near.set(k,[]).get(k)).push(p);}});
 const onPaw=p=>{const c=cell(p);for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)for(const q of near.get([c[0]+x,c[1]+y,c[2]+z].join())??[])if(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])<.07)return true;return false;};
 for(const prim of prims){
  const pos=prim.getAttribute('POSITION'),J=prim.getAttribute('JOINTS_0'),W=prim.getAttribute('WEIGHTS_0');if(seen.has(pos))continue;seen.add(pos);
  const p=[0,0,0],j=[0,0,0,0],w=[0,0,0,0];
  for(let i=0;i<pos.getCount();i++){
   pos.getElement(i,p);J.getElement(i,j);W.getElement(i,w);
   if(!j.some((b,k)=>w[k]>0&&headish.has(bones[b]))||!onPaw(p))continue;
   let left=0;for(let k=0;k<4;k++){if(headish.has(bones[j[k]]))w[k]=0;else left+=w[k];}
   const paw=bones.indexOf(p[0]<0?'fore_paw.L':'fore_paw.R');
   if(left<.05){j.fill(0);w.fill(0);j[0]=paw;w[0]=1;}else for(let k=0;k<4;k++)w[k]/=left;
   J.setElement(i,j);W.setElement(i,w);
  }
 }
}
// Three materials: painted skin, matte coat (vertex colours) and glossy eyes.
const skin=named('skin')[0].getMaterial().setName('skin'),coat=named('keratin')[0].getMaterial().setName('coat'),eyes=named('eye')[0].getMaterial().setName('eye');
for(const p of named('oral'))p.setMaterial(skin);
for(const p of [...named('fur'),...named('mouth')])p.setMaterial(coat);
await doc.transform(weld());
const groups=[skin,coat,eyes].map(m=>[m,mesh.listPrimitives().filter(p=>p.getMaterial()===m)]);
const before=mesh.listPrimitives().reduce((s,p)=>s+p.getIndices().getCount()/3,0);
const RATIO={skin:.45,coat:.6,eye:.35};
for(const [mat,list] of groups){
 for(const p of list)simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:RATIO[mat.getName()],error:.006,lockBorder:false});
 if(list.length>1){const joined=joinPrimitives(list);mesh.addPrimitive(joined);list.forEach(p=>{mesh.removePrimitive(p);p.dispose();});}
}
// Animation: drop channels that only repeat the rest pose.
for(const anim of doc.getRoot().listAnimations())for(const ch of anim.listChannels()){
 const node=ch.getTargetNode(),path=ch.getTargetPath(),out=ch.getSampler().getOutput(),rest=path==='translation'?node.getTranslation():path==='scale'?node.getScale():node.getRotation();
 const a=out.getArray(),n=rest.length;let same=true;for(let i=0;i<a.length&&same;i++)same=Math.abs(a[i]-rest[i%n])<1e-4;
 if(same){const s=ch.getSampler();ch.dispose();s.dispose();}
}
// ---- The game's own contract: bone names, figure size, tips of spider legs.
const skinned=doc.getRoot().listSkins()[0],joints=skinned.listJoints();
for(const n of joints){
 const name=n.getName();let m;
 if(name==='root')n.setName('body');
 else if(m=name.match(/^(fore|hind)_(upper|lower|paw)\.([LR])$/))n.setName((m[2]==='paw'?'foot':m[2])+'_'+(m[1]==='fore'?'F':'B')+m[3]);
 else if(m=name.match(/^tail_(\d\d)$/))n.setName('tail'+(Number(m[1])+1));
 else if(m=name.match(/^leg(\d)_(femur|tibia|tarsus)\.([LR])$/))n.setName({femur:'upper',tibia:'lower',tarsus:'foot'}[m[2]]+'_'+m[1]+m[3]);
 else if(art.startsWith('spider')&&(m=name.match(/^(chelicera|fang|palp)\.([LR])$/)))n.setName({chelicera:'fang',fang:'hook',palp:'palp'}[m[1]]+m[2]);
 else if(art==='giant_snake'&&name==='coil_13')n.setName('neck');
 else n.setName(name.replace('.',''));
}
if(art.startsWith('spider'))for(const [index,bone] of joints.entries()){
 const m=bone.getName().match(/^foot_(\d[LR])$/);if(!m)continue;
 let low=null;for(const prim of mesh.listPrimitives()){const pos=prim.getAttribute('POSITION'),J=prim.getAttribute('JOINTS_0'),W=prim.getAttribute('WEIGHTS_0'),p=[0,0,0],j=[0,0,0,0],w=[0,0,0,0];
  for(let i=0;i<pos.getCount();i++){J.getElement(i,j);W.getElement(i,w);const own=j.reduce((s,b,k)=>s+(b===index?w[k]:0),0);if(own<.5)continue;pos.getElement(i,p);if(!low||p[1]<low[1])low=p.slice();}}
 const M=bone.getWorldMatrix(),d=[low[0]-M[12],low[1]-M[13],low[2]-M[14]];
 // inverse of the bone's rotation (its world matrix has no scale)
 bone.addChild(doc.createNode('tip_'+m[1]).setTranslation([0,1,2].map(c=>M[c*4]*d[0]+M[c*4+1]*d[1]+M[c*4+2]*d[2])));
}
const SIZE={giant_rat:.6,giant_toad:.66,cave_dog:.58,wolf:.58,giant_snake:.65,spider_mother:.74,spiderling:.55}[art];
{
 const done=new Set(),scaleOf=(acc,fn)=>{if(done.has(acc))return;done.add(acc);const e=[];for(let i=0;i<acc.getCount();i++){acc.getElement(i,e);fn(e);acc.setElement(i,e);}};
 for(const prim of mesh.listPrimitives())scaleOf(prim.getAttribute('POSITION'),e=>{for(let k=0;k<3;k++)e[k]*=SIZE;});
 for(const n of doc.getRoot().listNodes())n.setTranslation(n.getTranslation().map(v=>v*SIZE));
 scaleOf(skinned.getInverseBindMatrices(),e=>{e[12]*=SIZE;e[13]*=SIZE;e[14]*=SIZE;});
 for(const anim of doc.getRoot().listAnimations())for(const ch of anim.listChannels())if(ch.getTargetPath()==='translation')scaleOf(ch.getSampler().getOutput(),e=>{for(let k=0;k<3;k++)e[k]*=SIZE;});
}
await doc.transform(
 resample({tolerance:1e-4}),
 textureCompress({encoder:sharp,targetFormat:'jpeg',resize:[512,512],quality:88}),
 dedup(),prune({keepLeaves:true}),
 quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12,quantizeColor:8,quantizeWeight:8}),
);
await io.write(outPath,doc);
const after=mesh.listPrimitives().reduce((s,p)=>s+p.getIndices().getCount()/3,0);
console.log(art,'triangles',before,'→',after,'bytes',statSync(outPath).size);
}
