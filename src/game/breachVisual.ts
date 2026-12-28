import * as THREE from 'three';
import {CELL_SIZE,WALL_HEIGHT} from './gothicVaultGeo';
import {BREACH} from './world/caveData';
import {makeMatte} from './matteMaterial';
import type {ViewportAnimState} from './viewportAnimState';

/** A cosmetic wall on the west face of the breakable square, the side it is struck from.
 * Deterministic masonry, falling fragments and dust; while it stands, blue light and smoke seep
 * through a crack in it. No simulation/RNG/loot. */
export const BREACH_COLLAPSE_SECONDS=1.35;
export const BREACH_HIT_SECONDS=.42;
const SLIT_LIGHT=3.4;
type Block={x:number;y:number;w:number;h:number;d:number;loose:boolean;index:number;z:number};
const rand=(i:number)=>{const a=Math.sin(i*91.73+37.1)*43758.5453;return a-Math.floor(a);};
export function breachBlocks():Block[]{
 const blocks:Block[]=[];let index=0;
 const rh=WALL_HEIGHT/6;
 for(let row=0;row<6;row++){
  // Irregular broken jambs, the large infill stones are what fall away.
  const left=.49+rand(row+3)*.14,right=.43+rand(row+21)*.17;
  const inner=CELL_SIZE-left-right;
  const f=row%2?.56:.41;
  const widths=[left,inner*f,inner*(1-f),right];
  let x=-CELL_SIZE/2;
  for(let col=0;col<4;col++){
   const w=widths[col];
   blocks.push({x:x+w/2,y:(row+.5)*rh,w:w-.027,h:rh-.029,d:.30+rand(index+44)*.12,loose:row<5&&col>0&&col<3,index,z:-.035+(rand(index+87)-.5)*.045});
   x+=w;index++;
  }
 }
 return blocks;
}
export function fracturePose(b:Block,phase:number){
 const r=rand(b.index+61),delay=.025+(b.y/WALL_HEIGHT)*.12+rand(b.index+89)*.055;
 const t=Math.max(0,(phase-delay)/(1-delay)),air=Math.min(1,t*1.65);
 // The blocks tumble down/out, hit the ground, then settle into low rubble.
 const h=b.y;
 const fall=Math.min(1,air*air*1.46);
 const restY=Math.min(b.y,.18+b.h*.18,.24);
 const y=Math.max(restY,h-(h-restY)*fall)+(t>.62&&t<.84?Math.sin((t-.62)/.22*Math.PI)*.075:0);
 const spread=(b.x<0?-1:1)*(.18+r*.46);
 return {x:b.x+spread*t,z:b.z+(.40+r*.42)*(1-Math.exp(-4*t)),y,
  rx:t*(.8+r*1.6),ry:(r-.5)*t*2.7,rz:(rand(b.index+133)-.5)*t*2.6};
}
export function createBreachVisual(opened:boolean,stone:THREE.Material,dustMap:THREE.Texture|null){
 const root=new THREE.Group();root.name=opened?'Průlom — rozvalená stěna':'Průlom — rozpukané zdivo';
 root.position.set(BREACH.x*CELL_SIZE,0,(BREACH.y+.5)*CELL_SIZE);
 root.rotation.y=-Math.PI/2; // local +Z faces the passage
 const blocks=breachBlocks(),fixed=blocks.filter(b=>!b.loose),loose=blocks.filter(b=>b.loose);
 const geo=new THREE.BoxGeometry(1,1,1);
 // Sample one patch of the shared masonry rather than miniature repeated walls.
 const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.12+uv.getX(i)*.27,.09+uv.getY(i)*.22);
 // The crypt wall has vertex AO; these independent stones have their own
 // instance tint instead. Do not feed an absent vertex-color array to the AO shader.
 const blockMat=stone instanceof THREE.MeshStandardMaterial?makeMatte(stone.clone()):stone;
 if(blockMat instanceof THREE.MeshStandardMaterial){blockMat.vertexColors=false;blockMat.color.setHex(0xdccfbd);blockMat.normalScale.set(.23,.23);}
 const edgeMat=new THREE.MeshBasicMaterial({color:0x25231f});
 if(!opened){
  // Mortar/split behind the blocks, not a featureless flat plane in front of them.
  const back=new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE,WALL_HEIGHT,.16),edgeMat);
  back.position.set(0,WALL_HEIGHT/2,-.25);root.add(back);
  // A forked uneven fissure across the faces, in addition to the real mortar gaps.
  const path=[[-.12,2.36],[-.31,2.04],[-.11,1.76],[-.42,1.38],[-.20,1.10],[-.33,.75],[.02,.37],[.15,.06]];
  const coords:number[]=[];
  for(let i=0;i<path.length-1;i++){
   const [ax,ay]=path[i],[bx,by]=path[i+1],sw=.017+rand(i+8)*.020;
   coords.push(ax-sw,ay,.213,ax+sw,ay,.213,bx+sw,by,.213,ax-sw,ay,.213,bx+sw,by,.213,bx-sw,by,.213);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));g.computeVertexNormals();
  const fracture=new THREE.Mesh(g,edgeMat);fracture.name='Rozvětvená puklina';root.add(fracture);
 }else edgeMat.dispose();
 // What shows through while the wall stands: a lit crack, thin gaps in the mortar, a haze and a little smoke
 const lights:{x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'moon'}[]=[];
 let halo:THREE.Sprite|null=null;
 const smoke:THREE.Sprite[]=[];
 if(!opened){
  // A crack, not a painted line: a ragged core that swells and pinches, a dark broken lip and a faint spill
  const core:number[]=[],spill:number[]=[],lip:number[]=[];
  const quad=(out:number[],ax:number,ay:number,bx:number,by:number,w0:number,w1:number,z:number)=>{
   const len=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/len,ny=(bx-ax)/len;
   out.push(ax-nx*w0,ay-ny*w0,z,bx-nx*w1,by-ny*w1,z,bx+nx*w1,by+ny*w1,z,ax-nx*w0,ay-ny*w0,z,bx+nx*w1,by+ny*w1,z,ax+nx*w0,ay+ny*w0,z);
  };
  let n=500;
  const crack=(ax:number,ay:number,bx:number,by:number,w:number,steps:number)=>{
   const len=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/len,ny=(bx-ax)/len;
   let px=ax,py=ay,pw=w*.25;
   for(let i=1;i<=steps;i++){
    n+=3;
    const t=i/steps,jag=i===steps?0:(rand(n)-.5)*.075;
    const x=ax+(bx-ax)*t+nx*jag,y=ay+(by-ay)*t+ny*jag,width=i===steps?w*.2:w*(.3+rand(n+1)*1.05);
    quad(lip,px,py,x,y,pw*2.1+.006,width*2.1+.006,.214);
    quad(spill,px,py,x,y,pw*3.6,width*3.6,.2165);
    quad(core,px,py,x,y,pw,width,.218);
    px=x;py=y;pw=width;
   }
  };
  crack(-.31,2.04,-.11,1.76,.006,5);crack(-.11,1.76,-.42,1.38,.012,7);crack(-.42,1.38,-.20,1.10,.011,5);crack(-.20,1.10,-.33,.75,.007,5);
  crack(-.30,1.56,-.12,1.50,.004,3);crack(-.28,1.19,-.50,1.04,.004,3);
  // light in the open joints between the stones
  crack(.20,1.325,.66,1.325,.004,5);crack(-.66,.884,-.40,.884,.003,3);crack(.30,1.767,.48,1.767,.003,2);
  const layer=(name:string,coords:number[],material:THREE.Material)=>{
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));g.computeVertexNormals();
   const mesh=new THREE.Mesh(g,material);mesh.name=name;root.add(mesh);
  };
  layer('Lom kolem spáry',lip,new THREE.MeshBasicMaterial({color:0x0b0d12}));
  layer('Přesvit spáry',spill,new THREE.MeshBasicMaterial({color:0x2b6fd0,transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending}));
  layer('Svit ve spáře',core,new THREE.MeshBasicMaterial({color:0x9fd2ff}));
  if(dustMap){
   const sprite=(color:number,opacity:number,add:boolean)=>new THREE.Sprite(new THREE.SpriteMaterial({map:dustMap,color,transparent:true,opacity,depthWrite:false,...(add&&{blending:THREE.AdditiveBlending})}));
   halo=sprite(0x3d8dff,.5,true);halo.position.set(-.24,1.4,.30);halo.scale.set(1.1,1.7,1);root.add(halo);
   for(let i=0;i<7;i++){const sp=sprite(0xb4cbe0,0,false);sp.name='Kouř ze spáry';smoke.push(sp);root.add(sp);}
  }
  lights.push({x:BREACH.x*CELL_SIZE-.42,y:1.35,z:(BREACH.y+.5)*CELL_SIZE,color:0x4f9dff,baseIntensity:SLIT_LIGHT,distance:4.6,phase:0,kind:'moon'});
 }
 const breathe=(time:number)=>{
  if(opened)return;
  const b=.86+Math.sin(time*1.1)*.11+Math.sin(time*3.7)*.04;
  lights[0].baseIntensity=SLIT_LIGHT*b;
  if(halo)halo.material.opacity=.5*b;
  smoke.forEach((sp,i)=>{
   const t=(time/7.5+i/smoke.length+rand(i+200)*.09)%1,r=rand(i+301);
   sp.position.set(-.26+(r-.5)*.35+Math.sin(time*.6+i)*.07*t,1.18+rand(i+411)*.45+t*.55,.24+t*(.9+r*.5));
   sp.material.opacity=Math.sin(Math.PI*t)*.20;
   const size=.22+t*(.65+r*.35);sp.scale.set(size*1.35,size,1);
  });
 };
 const frame=new THREE.InstancedMesh(geo,blockMat,fixed.length),moving=new THREE.InstancedMesh(geo,blockMat,loose.length);
 frame.name='Pevné kamenné ostění';moving.name='Padající a usazené kameny';
 frame.frustumCulled=false;moving.frustumCulled=false;
 const dummy=new THREE.Object3D(),col=new THREE.Color();
 const set=(mesh:THREE.InstancedMesh,b:Block,i:number,x:number,y:number,z:number,rx=0,ry=0,rz=0,shrink=1)=>{
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);
  dummy.scale.set(b.w*shrink,b.h*shrink,b.d*shrink);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 };
 fixed.forEach((b,i)=>{set(frame,b,i,b.x,b.y,b.z);col.setScalar(.78+rand(i+8)*.21);frame.setColorAt(i,col);});
 frame.instanceMatrix.needsUpdate=true;
 loose.forEach((b,i)=>{col.setScalar(.73+rand(i+117)*.27);moving.setColorAt(i,col);});
 root.add(frame,moving);
 const dust=new THREE.Group();dust.name='Vápencový prach';root.add(dust);
 const cloud:THREE.Sprite[]=[];
 if(dustMap)for(let i=0;i<11;i++){
  const m=new THREE.SpriteMaterial({map:dustMap,color:i%3===0?0xc1aa86:0x9b8c76,transparent:true,opacity:0,depthWrite:false});
  const sp=new THREE.Sprite(m);sp.visible=false;dust.add(sp);cloud.push(sp);
 }
 let prevKey='';
 const update=(fx?:ViewportAnimState['breach'],time=0)=>{
  breathe(time);
  const collapse=opened&&fx?.kind==='collapse',strike=!opened&&fx?.kind==='impact';
  const p=collapse?Math.min(1,Math.max(0,1-fx!.life/BREACH_COLLAPSE_SECONDS)):opened?1:0;
  const q=strike?Math.min(1,Math.max(0,1-fx!.life/BREACH_HIT_SECONDS)):0;
  const key=String(p)+':'+q;if(key===prevKey)return;prevKey=key;
  loose.forEach((b,i)=>{
   if(opened){const a=fracturePose(b,p);set(moving,b,i,a.x,a.y,a.z,a.rx,a.ry,a.rz,1-p*.31);}
   else{const pulse=strike?Math.sin(q*Math.PI*3)*(1-q):0;set(moving,b,i,b.x,b.y,b.z+pulse*.035,0,0,pulse*.014);}
  });
  moving.instanceMatrix.needsUpdate=true;
  cloud.forEach((sp,i)=>{
   const t=collapse?p:strike?q:1;
   sp.visible=(collapse||strike)&&t>0&&t<1;
   if(!sp.visible)return;
   const r=rand(i+81),a=rand(i+44),opacity=Math.sin(Math.PI*t)*(.32+.28*r)*(collapse?1:.42);
   sp.material.opacity=opacity;
   sp.position.set((a-.5)*(collapse?2.45:.82)*(0.35+t),.19+r*(collapse?1.75:.75)*(1-t*.58)+t*.19,.16+(collapse ? .95 : .3)*t);
   const scale=(.3+t*.9)*(.66+r*.65)*(collapse?1:.65);
   sp.scale.set(scale*1.45,scale,1);
  });
 };
 update();return {root,update,lights};
}
