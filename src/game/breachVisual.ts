import * as THREE from 'three';
import {CELL_SIZE,WALL_HEIGHT} from './gothicVaultGeo';
import {BREACH} from './world/caveData';
import {makeMatte} from './matteMaterial';
import type {ViewportAnimState} from './viewportAnimState';

/** A cosmetic wall on the real north-facing boundary of the breakable tile.
 * Deterministic masonry, falling fragments and dust; no simulation/RNG/loot. */
export const BREACH_COLLAPSE_SECONDS=1.35;
export const BREACH_HIT_SECONDS=.42;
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
 root.position.set((BREACH.x+.5)*CELL_SIZE,0,BREACH.y*CELL_SIZE);
 root.rotation.y=Math.PI; // local +Z faces the crypt, not the cave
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
 }else{
  edgeMat.dispose();
  // A short, view-only rocky throat beyond the last static tile. The real
  // level transition remains on the original gate; the view now opens into dark.
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.26,2.35),new THREE.MeshBasicMaterial({color:0x080d12}));
  shadow.position.set(0,1.12,-5.15);root.add(shadow);
  for(const sign of [-1,1]){
   const side=new THREE.Mesh(new THREE.BoxGeometry(.53,2.65,2.55),blockMat);
   side.position.set(sign*1.14,1.28,-4.13);side.rotation.y=sign*.15;root.add(side);
  }
  const top=new THREE.Mesh(new THREE.BoxGeometry(2.78,.53,2.50),blockMat);top.position.set(0,2.52,-4.11);top.rotation.x=.12;root.add(top);
  const bottom=new THREE.Mesh(new THREE.BoxGeometry(2.8,.14,2.45),blockMat);bottom.position.set(0,-.061,-4.08);root.add(bottom);
 }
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
 const update=(fx?:ViewportAnimState['breach'])=>{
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
 update();return {root,update};
}
