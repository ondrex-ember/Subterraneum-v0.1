/** Cella only. Real hanging clothing, with open necks/cuffs, shaped sleeves and
 * shared cloth materials. Back towards the wall (local z=0), face towards +z. */
import * as THREE from 'three';
type Maps=readonly [string,string,string];
const urls:Record<'wool'|'quilt'|'leather',Maps>={
 wool:[
  new URL('../assets/subterraneum/monastery/cella-clothes/wool_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/wool_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/wool_normal.png',import.meta.url).href,
 ],
 quilt:[
  new URL('../assets/subterraneum/monastery/cella-clothes/quilt_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/quilt_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/quilt_normal.png',import.meta.url).href,
 ],
 leather:[
  new URL('../assets/subterraneum/monastery/cella-clothes/leather_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/leather_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-clothes/leather_normal.png',import.meta.url).href,
 ],
};
export function createCellaClothesMaterials(materials:THREE.Material[],textures:THREE.Texture[]){
 const loader=typeof document==='undefined'?null:new THREE.TextureLoader();
 type Entry={ready:(THREE.Texture|undefined)[];users:{mat:THREE.MeshStandardMaterial;tint:number}[]};
 const cache=new Map<Maps,Entry>();
 const apply=(mat:THREE.MeshStandardMaterial,tint:number,i:number,t:THREE.Texture)=>{
  if(i===0){mat.map=t;mat.color.setHex(tint);}
  else if(i===1){mat.roughnessMap=t;mat.roughness=1;}
  else mat.normalMap=t;
  mat.needsUpdate=true;
 };
 const make=(name:string,fallback:number,tint:number,source?:Maps,metalness=0,roughness=.88)=>{
  const mat=new THREE.MeshStandardMaterial({name:'cella-clothes-'+name,color:fallback,metalness,roughness,side:THREE.DoubleSide});
  materials.push(mat);
  if(loader&&source){
   let entry=cache.get(source);
   if(!entry){
    const e:Entry={ready:[],users:[]};entry=e;cache.set(source,e);
    source.forEach((url,i)=>{
     const t=loader.load(url,ready=>{
      e.ready[i]=ready;
      for(const user of e.users)apply(user.mat,user.tint,i,ready);
     },undefined,()=>{});
     t.colorSpace=i===0?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
     t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;
     textures.push(t);
    });
   }
   entry.users.push({mat,tint});entry.ready.forEach((t,i)=>{if(t)apply(mat,tint,i,t);});
   mat.normalScale.set(.66,.66);
  }
  return mat;
 };
 return {
  wool:make('wool-green',0x53634a,0x789565,urls.wool),
  woolEdge:make('wool-binding',0x38412f,0x687c58,urls.wool),
  cap:make('cap',0x574036,0x8c6255,urls.wool),
  capEdge:make('cap-binding',0x412b22,0x6d4f42,urls.wool),
  quilt:make('quilt-linen',0xb7a182,0xffffff,urls.quilt),
  linenEdge:make('linen-binding',0x95815d,0xcabb9d,urls.wool),
  leather:make('leather',0x68472c,0xffffff,urls.leather),
  cord:make('cord',0xb99c65,0xffffff),
  inside:make('inside',0x302a23,0xffffff),
  brass:make('brass',0x947349,0xffffff,undefined,.60,.53),
 };
}
type Mats=ReturnType<typeof createCellaClothesMaterials>;
type Profile=readonly [number,number,number,number][]; // drop, half-width, half-depth, depth offset
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,name?:string)=>{
 const o=new THREE.Mesh(g,m);if(name)o.name=name;p.add(o);return o;
};
function tube(p:THREE.Object3D,m:THREE.Material,points:THREE.Vector3[],r:number,closed=false){
 if(points.length<2)return;
 const path=new THREE.CatmullRomCurve3(points,closed,'centripetal');
 return mesh(p,new THREE.TubeGeometry(path,Math.max(4,points.length*2),r,5,closed),m);
}
const box=(p:THREE.Object3D,m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{
 const o=mesh(p,new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o;
};
function interpolate(profile:Profile,drop:number){
 let i=0;while(i<profile.length-2&&drop>profile[i+1][0])i++;
 const a=profile[i],b=profile[i+1],f=THREE.MathUtils.clamp((drop-a[0])/(b[0]-a[0]),0,1);
 return [1,2,3].map(k=>a[k]+(b[k]-a[k])*f);
}
function surface(profile:Profile,d:number,theta:number,seed:number){
 const [w,h,z]=interpolate(profile,d),length=profile[profile.length-1][0],t=d/length;
 // Broad longitudinal drape plus smaller puckers. Stronger at the free skirt hem.
 const fold=(.040+.050*t)*Math.sin(theta*5+.9*t+seed)+.035*Math.sin(theta*9-1.6*t+seed*.5)+.013*Math.sin(theta*15+2*t);
 const x=Math.sin(theta)*w*(1+fold)+.016*Math.sin(t*2.7+seed)*Math.sin(t*Math.PI);
 const depth=z+Math.cos(theta)*h*(1+fold*.75)+(.009+.019*t)*Math.cos(theta)*Math.sin(theta*8+1.4*t+seed);
 const edge=.016*Math.sin(theta*4+seed)*Math.pow(t,6)+.006*Math.sin(theta*7)*Math.pow(t,6);
 return V(x,-d+edge,depth);
}
function bodyGeometry(profile:Profile,seed:number,quilt:boolean){
 const N=48,L=48,length=profile[profile.length-1][0],verts:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let j=0;j<=L;j++){
  const t=j/L,d=length*t;
  for(let i=0;i<=N;i++){
   const u=i/N,q=surface(profile,d,Math.PI+u*2*Math.PI,seed);
   verts.push(q.x,q.y,q.z);
   uv.push(u*(quilt?2:1.75),1-d*(quilt?1.35:2.0));
   if(i<N&&j<L){const a=j*(N+1)+i,b=a+1,c=a+N+1;indices.push(a,c,b,b,c,c+1);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function edgeRing(p:THREE.Object3D,m:THREE.Material,profile:Profile,d:number,seed:number,r:number){
 const points=Array.from({length:48},(_,i)=>surface(profile,d,Math.PI+i*2*Math.PI/48,seed));
 return tube(p,m,points,r,true);
}
function front(profile:Profile,d:number,x:number,seed:number,raise=.003){
 // Invert the deformed cross section rather than guessing x from an ellipse.
 // This keeps laces, straps and seams on the exterior even where the fabric folds.
 let lo=-Math.PI*.48,hi=Math.PI*.48;
 for(let i=0;i<16;i++){
  const t=(lo+hi)/2;
  if(surface(profile,d,t,seed).x<x)lo=t;else hi=t;
 }
 const q=surface(profile,d,(lo+hi)/2,seed);
 return V(q.x,q.y,q.z+raise);
}
// Thin strips laid on the draped front, following the actual curvature and folds.
function frontPatch(p:THREE.Object3D,m:THREE.Material,profile:Profile,seed:number,x0:number,x1:number,y0:number,y1:number,raise=.005){
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 const N=6,L=10;
 for(let j=0;j<=L;j++)for(let i=0;i<=N;i++){
  const u=i/N,v=j/L,pt=front(profile,y0+(y1-y0)*v,x0+(x1-x0)*u,seed,raise);
  pos.push(pt.x,pt.y,pt.z);uv.push(u,1-v);
  if(i<N&&j<L){const a=j*(N+1)+i,b=a+1,c=a+N+1;idx.push(a,c,b,b,c,c+1);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m);
}
type SleeveNode=readonly [number,number,number,number,number]; // x,drop,z,radius,depth
function sleeve(p:THREE.Object3D,m:THREE.Material,edge:THREE.Material,inside:THREE.Material,side:number,nodes:readonly SleeveNode[],seed:number,quilt:boolean){
 const pts=nodes.map(n=>V(side*n[0],-n[1],n[2])),curve=new THREE.CatmullRomCurve3(pts),N=32,L=32;
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 const ring=(t:number,a:number)=>{
  const center=curve.getPoint(t),tangent=curve.getTangent(t);
  const xdir=V(-tangent.y,tangent.x,0).normalize(),zdir=tangent.clone().cross(xdir).normalize();
  const f=t*(nodes.length-1),k=Math.min(nodes.length-2,Math.floor(f)),u=f-k;
  const r=nodes[k][3]*(1-u)+nodes[k+1][3]*u,h=nodes[k][4]*(1-u)+nodes[k+1][4]*u;
  const fold=1+.09*Math.sin(a*5+seed+t*2)+.04*Math.sin(a*9-t*3);
  return center.clone().addScaledVector(xdir,Math.sin(a)*r*fold).addScaledVector(zdir,Math.cos(a)*h*fold);
 };
 for(let j=0;j<=L;j++)for(let i=0;i<=N;i++){
  const f=j/L,u=i/N,q=ring(f,Math.PI+u*Math.PI*2);pos.push(q.x,q.y,q.z);uv.push(u*(quilt?1:1.4),1-f*(quilt?1.00:1.6));
  if(i<N&&j<L){const a=j*(N+1)+i,b=a+1,c=a+N+1;idx.push(a,c,b,b,c,c+1);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mesh(p,g,m,'sleeve');
 const cuff=Array.from({length:N},(_,i)=>ring(1,Math.PI+i*2*Math.PI/N));
 tube(p,edge,cuff,.008,true);
 // Recessed inner cuff (only a dark hollow opening, never a hand-shaped plug).
 const c=curve.getPoint(.965),inner=cuff.map(v=>c.clone().lerp(v,.77)),vtx=[c.x,c.y,c.z],uv2=[.5,.5],id2:number[]=[];
 for(let i=0;i<N;i++){const q=inner[i];vtx.push(q.x,q.y,q.z);uv2.push(.5+.5*Math.sin(i/N*2*Math.PI),.5+.5*Math.cos(i/N*2*Math.PI));id2.push(0,i+1,(i+1)%N+1);}
 const ig=new THREE.BufferGeometry();ig.setAttribute('position',new THREE.Float32BufferAttribute(vtx,3));ig.setAttribute('uv',new THREE.Float32BufferAttribute(uv2,2));ig.setIndex(id2);ig.computeVertexNormals();mesh(p,ig,inside,'cuff-interior');
}
const tunic:Profile=[
 [0,.070,.050,0],[.055,.130,.063,.010],[.130,.224,.080,.016],[.235,.209,.081,.013],
 [.380,.192,.069,.004],[.520,.200,.071,.004],[.700,.248,.085,.014],[.940,.275,.093,.017],[1.20,.313,.087,.013],[1.25,.321,.083,.012],
];
const jacket:Profile=[
 [0,.068,.054,0],[.052,.128,.066,.009],[.130,.201,.083,.019],[.260,.202,.085,.018],
 [.420,.186,.078,.012],[.560,.183,.076,.010],[.700,.209,.080,.016],[.870,.242,.086,.013],[.910,.250,.085,.013],
];
function hangTorso(parent:THREE.Object3D,m:Mats,spec:Profile,x:number,quilt:boolean){
 const p=new THREE.Group();p.name=quilt?'cella-quilted-jacket':'cella-wool-tunic';p.position.set(x,1.955,.218);parent.add(p);
 const seed=quilt?2.45:.66,cloth=quilt?m.quilt:m.wool,edge=quilt?m.linenEdge:m.woolEdge;
 mesh(p,bodyGeometry(spec,seed,quilt),cloth,'garment-body');
 const length=spec[spec.length-1][0];edgeRing(p,edge,spec,0,seed,.009);edgeRing(p,edge,spec,length,seed,.008);
 // Small raised band collar and neck opening; suspension loop hooks over the original peg.
 const collar:Profile=[[0,.067,.046,0],[.063,.100,.062,.007]];
 const neck=mesh(p,bodyGeometry(collar,seed,false),edge,'band-collar');neck.position.y=.034;
 tube(p,edge,[V(-.025,.012,-.025),V(-.026,.061,-.026),V(0,.084,.013),V(.026,.061,.039),V(.025,.008,.027)],.009);
 // Shaped hanging sleeves: asymmetry and natural outward/downward bend.
 sleeve(p,cloth,edge,m.inside,-1,quilt?
  [[.100,.118,.008,.062,.048],[.179,.172,.013,.087,.063],[.238,.243,.017,.089,.065],[.283,.424,.028,.072,.054],[.279,.624,.057,.061,.046],[.260,.736,.077,.057,.042]]:
  [[.112,.125,.007,.063,.048],[.187,.185,.012,.088,.065],[.250,.278,.011,.078,.059],[.280,.467,.026,.067,.048],[.307,.666,.047,.058,.040],[.302,.790,.057,.054,.038]],seed,quilt);
 sleeve(p,cloth,edge,m.inside,1,quilt?
  [[.100,.118,.009,.062,.048],[.179,.174,.015,.087,.063],[.244,.238,.024,.086,.063],[.284,.409,.045,.072,.054],[.285,.583,.071,.061,.045],[.274,.697,.079,.055,.041]]:
  [[.111,.125,.008,.064,.048],[.183,.185,.012,.088,.064],[.251,.275,.018,.080,.056],[.282,.460,.045,.067,.049],[.304,.626,.058,.058,.041],[.286,.750,.078,.052,.037]],seed+.8,quilt);
 if(quilt){
  // Overlapping placket and four leather fasteners, with actual small metal loops.
  frontPatch(p,m.linenEdge,spec,seed,-.020,.020,.10,.858,.010);
  for(const d of [.245,.405,.565,.716]){
   frontPatch(p,m.leather,spec,seed,-.086,.092,d-.016,d+.016,.016);
   const v=front(spec,d,.056,seed,.025);
   for(const yy of [-.018,.018])box(p,m.brass,.044,.008,.010,v.x,v.y+yy,v.z);
   for(const xx of [-.022,.022])box(p,m.brass,.008,.041,.010,v.x+xx,v.y,v.z);
   const hole=front(spec,d,-.063,seed,.024);box(p,m.brass,.012,.013,.012,hole.x,hole.y,hole.z);
  }
 }else{
  // Neck slit and crossed lace, with a pair of hanging cord ends.
  frontPatch(p,m.woolEdge,spec,seed,-.018,.018,.055,.325,.009);
  for(let k=0;k<4;k++){
   const d=.105+k*.052;
   for(const s of [-1,1]){
    let a=front(spec,d,s*.024,seed,.012),b=front(spec,d+.050,-s*.024,seed,.012);
    tube(p,m.cord,[a,a.clone().lerp(b,.5).add(V(0,0,.002)),b],.0055);
   }
  }
  for(const s of [-1,1])tube(p,m.cord,[front(spec,.298,s*.011,seed,.012),front(spec,.351,s*.027,seed,.015),front(spec,.401,s*.039,seed,.014)],.0045);
  // Long cut panels meet at the side seams; tiny raised dark stitching reads in torch light.
  for(const s of [-1,1]){
   const ps=Array.from({length:18},(_,i)=>{
    const d=.425+i*(length-.435)/17,w=interpolate(spec,d)[0];return front(spec,d,s*w*.68,seed,.005);
   });
   tube(p,m.woolEdge,ps,.0035);
  }
 }
 return p;
}
function softCap(parent:THREE.Object3D,m:Mats){
 const c=new THREE.Group();c.name='cella-soft-wool-cap';c.position.set(.05,1.947,.235);c.rotation.z=-.13;parent.add(c);
 // Squashed, pointed soft cap with sewn fold, rather than a solid conical hat.
 const spec:Profile=[[0,.016,.028,-.014],[.024,.071,.049,-.003],[.066,.130,.076,.006],[.120,.158,.092,.016],[.181,.144,.076,.025],[.225,.129,.057,.023]];
 mesh(c,bodyGeometry(spec,3.8,false),m.cap,'folded-cap-body');
 edgeRing(c,m.capEdge,spec,.216,3.8,.015);
 edgeRing(c,m.capEdge,spec,.193,3.8,.006);
 const fold=Array.from({length:16},(_,i)=>{const d=.024+i*.16/15;return front(spec,d,.016*Math.sin(d*17),3.8,.006);});
 tube(c,m.capEdge,fold,.006);
 tube(c,m.capEdge,[V(-.025,.010,-.014),V(-.012,.050,.001),V(.017,.041,.017),V(.022,.007,.020)],.008);
 return c;
}
export function createCellaHangingClothes(extra:THREE.Material[],textures:THREE.Texture[]){
 const root=new THREE.Group();root.name='cella-hanging-clothes';
 const m=createCellaClothesMaterials(extra,textures);
 hangTorso(root,m,tunic,-.40,false);hangTorso(root,m,jacket,.45,true);softCap(root,m);
 return root;
}
