/** Cella's late-medieval oak bookcases. Shared PBR materials, deterministic contents.
 * Back against north wall at z=0; face toward +z. No gameplay or station changes. */
import * as THREE from 'three';
type Maps = readonly [string,string,string];
const urls:Record<'oak'|'leather'|'pages'|'spines',Maps>={
 oak:[
  new URL('../assets/subterraneum/monastery/cella-books/oak_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/oak_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/oak_normal.png',import.meta.url).href,
 ],
 leather:[
  new URL('../assets/subterraneum/monastery/cella-books/leather_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/leather_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/leather_normal.png',import.meta.url).href,
 ],
 pages:[
  new URL('../assets/subterraneum/monastery/cella-books/pages_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/pages_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/pages_normal.png',import.meta.url).href,
 ],
 spines:[
  new URL('../assets/subterraneum/monastery/cella-books/spines_base.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/spines_rough.png',import.meta.url).href,
  new URL('../assets/subterraneum/monastery/cella-books/spines_normal.png',import.meta.url).href,
 ],
};
const coverTints=[0xc28b6b,0x927c5d,0x7d8960,0xa76b65,0xac9d83,0x807064];
export function createCellaBookcaseMaterials(materials:THREE.Material[], textures:THREE.Texture[]){
 const loader=typeof document==='undefined'?null:new THREE.TextureLoader();
 type Shared={ready:(THREE.Texture|undefined)[];users:{mat:THREE.MeshStandardMaterial;tint:number}[]};
 const maps=new Map<Maps,Shared>();
 const apply=(mat:THREE.MeshStandardMaterial,tint:number,index:number,t:THREE.Texture)=>{
  if(index===0){mat.map=t;mat.color.setHex(tint);}
  else if(index===1){mat.roughnessMap=t;mat.roughness=1;}
  else mat.normalMap=t;
  mat.needsUpdate=true;
 };
 const make=(name:string, fallback:number,tint:number,source?:Maps,metalness=0,roughness=.86)=>{
  const mat=new THREE.MeshStandardMaterial({name:'cella-bookcase-'+name,color:fallback,roughness,metalness});
  materials.push(mat);
  if(loader&&source){
   let shared=maps.get(source);
   if(!shared){
    const entry:Shared={ready:[],users:[]};shared=entry;maps.set(source,entry);
    source.forEach((url,i)=>{
     const t=loader.load(url,loaded=>{
      entry.ready[i]=loaded;
      for(const user of entry.users)apply(user.mat,user.tint,i,loaded);
     },undefined,()=>{});
     t.colorSpace=i===0?THREE.SRGBColorSpace:THREE.NoColorSpace;
     t.wrapS=t.wrapT=source===urls.spines?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
     t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
     t.anisotropy=4;textures.push(t);
    });
   }
   shared.users.push({mat,tint});
   shared.ready.forEach((t,i)=>{if(t)apply(mat,tint,i,t);});
   mat.normalScale.set(.42,.42);
  }
  return mat;
 };
 return {
  oak:make('oak',0x6d4d33,0xffffff,urls.oak),
  edge:make('moulding',0x765437,0xe9d2b6,urls.oak),
  back:make('backboard',0x493423,0xb0a294,urls.oak),
  spine:make('spines',0x755137,0xffffff,urls.spines),
  cover:coverTints.map((t,i)=>make('cover-'+i,[0x79553b,0x5c4832,0x50563c,0x693b37,0x847356,0x4f4539][i],t,urls.leather)),
  pages:make('pages',0xbda477,0xffffff,urls.pages),
  cord:make('cord',0x806447,0xffffff),
  hole:make('scroll-core',0x392d20,0xffffff),
  clasp:make('clasp',0x947144,0xffffff,undefined,.40,.65),
 };
}
type Mats=ReturnType<typeof createCellaBookcaseMaterials>;
type Axis=0|1|2;
const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0)=>{
 const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;
};
const box=(p:THREE.Object3D,m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>
 mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
// Map the grain to the length of the plank, not to the random orientation of BoxGeometry's six sides.
function grain(g:THREE.BufferGeometry,long:Axis,phase=0){
 const pos=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv');
 for(let i=0;i<pos.count;i++){
  const p=[pos.getX(i),pos.getY(i),pos.getZ(i)];
  const n=[Math.abs(normal.getX(i)),Math.abs(normal.getY(i)),Math.abs(normal.getZ(i))];
  const across=([0,1,2] as Axis[]).filter(k=>k!==long).sort((a,b)=>n[a]-n[b])[0];
  const other=([0,1,2] as Axis[]).filter(k=>k!==long&&k!==across)[0];
  uv.setXY(i,p[across]/.32+phase,(n[long]>.7?p[other]:p[long])/1.45+phase*.47);
 }
 return g;
}
function plank(p:THREE.Object3D,m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,long:Axis,phase=0){
 return mesh(p,grain(new THREE.BoxGeometry(w,h,d),long,phase),m,x,y,z);
}
function atlasSpine(w:number,h:number,d:number,tile:number){
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 const nx=6,ny=32;const ribs=tile%4===0?[.19,.47,.77]:tile%3===0?[.23,.76]:[.16,.40,.65,.85];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const s=i/nx,t=j/ny;
  const raised=ribs.reduce((a,f)=>a+.006*Math.exp(-(((1-t-f)*256/4.5)**2)),0);
  pos.push((s-.5)*w,t*h,d/2+.001+.012*Math.sin(s*Math.PI)+raised);
  // 3px inset keeps adjacent atlas tiles away from the border.
  uv.push((tile%4+(3+s*122)/128)/4,1-(Math.floor(tile/4)+(3+(1-t)*250)/256)/4);
  if(i<nx&&j<ny){const a=j*(nx+1)+i,b=a+1,c=a+nx+1;idx.push(a,b,c,b,c+1,c);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function codex(parent:THREE.Object3D,m:Mats,w:number,h:number,d:number,tile:number){
 const b=new THREE.Group();b.name='codex';parent.add(b);
 const binding=m.cover[tile%m.cover.length], cover=.013;
 // Distinct page block, wooden boards in leather, rounded spine with sewn ribs.
 const page=box(b,m.pages,w-2*cover,h-.026,d-.025,0,h/2,-.003);
 const uv=page.geometry.getAttribute('uv'),p=page.geometry.getAttribute('position'),n=page.geometry.getAttribute('normal');
 for(let i=0;i<uv.count;i++){
  const u=Math.abs(n.getX(i))>.7?p.getY(i)/.16:p.getX(i)/.07;
  uv.setXY(i,u,(Math.abs(n.getY(i))>.7?p.getZ(i):p.getY(i))/.33);
 }
 for(const side of [-1,1])box(b,binding,cover,h,d,side*(w-cover)/2,h/2,0);
 mesh(b,atlasSpine(w,h,d,tile),m.spine);
 // A few restrained metal clasps at the fore-edge; not exposed uniformly on every spine.
 if(tile%5===1)for(const y of [h*.27,h*.72])box(b,m.clasp,w*.66,.016,.018,0,y,-d/2-.003);
 return b;
}
function scroll(parent:THREE.Object3D,m:Mats,r:number,length:number,x:number,y:number,z:number){
 const s=new THREE.Group();s.name='parchment-roll';s.position.set(x,y,z);parent.add(s);
 const tube=mesh(s,new THREE.CylinderGeometry(r,r,length,14),m.pages);tube.rotation.x=Math.PI/2;
 const tie=mesh(s,new THREE.CylinderGeometry(r+.002,r+.002,.022,14),m.cord);tie.rotation.x=Math.PI/2;
 const end=mesh(s,new THREE.CircleGeometry(r*.39,14),m.hole,0,0,length/2+.001);
 const curl=mesh(s,new THREE.TorusGeometry(r*.62,.004,5,14),m.pages,0,0,length/2+.001);
 end.name='rolled-parchment-centre';curl.name='rolled-parchment-edge';
}
export function createCellaBookcase(m:Mats,variant:number){
 const p=new THREE.Group();p.name='cella-bookcase-model-'+variant;
 // Preserve 1.90 x 2.57 x .58 m original footprint/envelope and floor height.
 for(const side of [-1,1]){
  const x=side*.86;
  plank(p,m.oak,.105,2.44,.48,x,1.22,.25,1,variant*.81+side*.37);
  plank(p,m.edge,.125,2.35,.055,x,1.245,.505,1,.22+side*.3);
  plank(p,m.oak,.17,.13,.51,x,.065,.25,2,.19);
  plank(p,m.edge,.145,.08,.54,x,2.39,.26,2,.75);
  for(const z of [.055,.445])plank(p,m.back,.028,2.31,.026,side*.796,1.22,z,1,side*.41);
 }
 // Independent vertical rear boards: narrow recess seams between oak planks.
 for(let i=0;i<8;i++)plank(p,m.back,.211,2.36,.055,-.752+i*.215,1.22,.04,1,i*.39+variant*.63);
 for(const [row,y] of [.18,.86,1.54].entries()){
  plank(p,m.oak,1.76,.075,.50,0,y,.25,0,.31*row+variant*.57);
  plank(p,m.edge,1.64,.045,.045,0,y-.014,.514,0,.18*row);
 }
 plank(p,m.oak,1.74,.12,.52,0,.085,.26,0,.32);
 plank(p,m.edge,1.86,.075,.56,0,.045,.27,0,.8);
 plank(p,m.oak,1.86,.10,.55,0,2.43,.26,0,.2);
 plank(p,m.edge,1.90,.075,.58,0,2.5325,.26,0,.54);
 plank(p,m.edge,1.83,.035,.555,0,2.477,.26,0,.17);
 // Restrained Gothic pointed arch; shallow carved moulding in front of top rail.
 // The crown and end posts keep the same overall width and height.
 const archY=(x:number)=>2.085+.315*(1-Math.abs(x)/.78)**.74;
 // Solid spandrel above the arched opening: the original upper board is now the crown.
 const panel=new THREE.Shape();panel.moveTo(-.80,2.43);panel.lineTo(-.80,archY(-.78));
 for(let i=0;i<=36;i++){const x=-.78+1.56*i/36;panel.lineTo(x,archY(x));}
 panel.lineTo(.80,archY(.78));panel.lineTo(.80,2.43);panel.closePath();
 mesh(p,grain(new THREE.ExtrudeGeometry(panel,{depth:.027,bevelEnabled:false}),0,variant*.31),m.oak,0,0,.49);
 for(const side of [-1,1]){
  const shape=new THREE.Shape(), N=16;
  for(let i=0;i<=N;i++){const x=side*(.78-.78*i/N),y=archY(x);i?shape.lineTo(x,y):shape.moveTo(x,y);}
  for(let i=N;i>=0;i--){const x=side*(.78-.78*i/N);shape.lineTo(x,archY(x)+.041);}
  shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.024,bevelEnabled:false,curveSegments:2});
  mesh(p,grain(g,0,variant*.31),m.edge,0,0,.516);
  // A small carved lozenge in each spandrel.
  const X=side*.62,Y=2.335;
  for(const [dx,dy,rz] of [[-.034,.034,-Math.PI/4],[.034,.034,Math.PI/4],[-.034,-.034,Math.PI/4],[.034,-.034,-Math.PI/4]]){
   const bead=plank(p,m.back,.012,.096,.008,X+dx,Y+dy,.521,1,variant*.23);
   bead.rotation.z=rz;
  }
 }
 for(const side of [-1,1])for(const y of [.19,2.39]){
  const peg=mesh(p,new THREE.CylinderGeometry(.017,.017,.007,8),m.back,side*.86,y,.536);peg.rotation.x=Math.PI/2;
 }
 const standing=(row:number,y:number,start:number,limit:number)=>{
  for(let i=0,x=start;x<limit-.071;i++){
   const w=Math.min(limit-x,.091+((i*7+row*3+variant*2)%5)*.021),h=.31+((i*3+row*2+variant)%6)*.041,d=.29+((i+row)%3)*.035;
   const tile=(i*5+row*7+variant*3)%16;
   const book=codex(p,m,w,h,d,tile);
   book.position.set(x+w/2,y,.482-d/2-((i+row)%3)*.012);
   x+=w+.009+((i+row)%4===1?.014:0);
  }
 };
 const stack=(x:number,y:number,count:number,seed:number)=>{
  for(let i=0;i<count;i++){
   const w=.065+((seed+i*3)%4)*.014,h=.37+((seed+i)%3)*.034,d=.30+((seed+i)%2)*.036;
   const b=codex(p,m,w,h,d,(seed*3+i*5+variant*2)%16);
   b.rotation.z=-Math.PI/2;b.rotation.y=(i%2?.045:-.035);
   b.position.set(x-h/2+(i%3-1)*.025,y+w/2,.47-d/2);
   y+=w+.007;
  }
 };
 const rolls=(x:number,y:number,count:number)=>{
  for(let i=0;i<count;i++){
   const r=.046+(i%3)*.006,length=.26+(i%2)*.04;
   scroll(p,m,r,length,x+(i%3)*.128,y+r+Math.floor(i/3)*.113,.46-length/2);
  }
 };
 if(variant===0){
  standing(0,.222,-.78,.72);standing(1,.902,-.78,.17);rolls(.32,.902,5);
  standing(2,1.582,-.78,.20); // preserve the existing herbs on the right, and jug on the crown
 }else if(variant===1){
  standing(0,.222,-.78,.18);stack(.49,.222,4,0);
  stack(-.48,.902,3,2);standing(1,.902,-.17,.77);
  standing(2,1.582,-.78,.28);rolls(.37,1.582,4);
 }else{
  stack(-.49,.222,3,1);standing(0,.222,-.19,.77);
  rolls(-.69,.902,6);stack(.37,.902,3,4);
  standing(2,1.582,-.78,.77);
 }
 return p;
}
