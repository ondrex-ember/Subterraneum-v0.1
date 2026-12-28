/** Ash, ectoplasm and the dust a falling body raises. Small procedural pieces; no
 * lights, so nothing recompiles when one appears. Times are seconds since the blow. */
import * as THREE from 'three';
import {makeMatte} from './matteMaterial';
import {hash32} from './world/coords';

export type RemainsFx={root:THREE.Group;update(s:number,time:number):void;dispose():void};

const ramp=(t:number,a:number,b:number)=>{const q=Math.max(0,Math.min(1,(t-a)/(b-a)));return q*q*(3-2*q);};
const dice=(seed:number)=>{let n=0;return()=>hash32(seed,++n)/4294967296;};
const seedOf=(id:string)=>[...id].reduce((h,c)=>hash32(h,c.charCodeAt(0)),11);

/** A low ragged heap: rings of points with their own height and shade. A wet one
 * has a rounded outline, a pale middle and a rim that thins away. */
function heap(radius:number,height:number,shades:THREE.Color[],random:()=>number,wet=false){
 const rings=6,spokes=26,position:number[]=[],colour:number[]=[],index:number[]=[];
 let edge=Array.from({length:spokes},()=>.72+random()*.5);
 if(wet)for(let pass=0;pass<2;pass++)edge=edge.map((v,j)=>(v*2+edge[(j+1)%spokes]+edge[(j+spokes-1)%spokes])/4);
 const push=(x:number,y:number,z:number,c:THREE.Color,part=0)=>{position.push(x,y,z);colour.push(c.r,c.g,c.b);if(wet)colour.push(1-.92*ramp(part,.45,1));};
 push(0,height,0,shades[0]);
 for(let i=1;i<=rings;i++)for(let j=0;j<spokes;j++){
  const part=i/rings,a=j/spokes*Math.PI*2+(wet?0:random()*.12),r=radius*part*(1+(edge[j]-1)*part);
  const y=i===rings?.004:Math.max(.008,height*(1-part*part)*(.65+random()*.7));
  // wet: the shade follows the depth, from the pale middle to the dark rim
  push(Math.cos(a)*r,y,Math.sin(a)*r,shades[wet?Math.min(shades.length-1,Math.floor(part*shades.length+random()*.7)):Math.floor(random()*shades.length)],part);
 }
 for(let j=0;j<spokes;j++)index.push(0,1+(j+1)%spokes,1+j);
 for(let i=0;i<rings-1;i++)for(let j=0;j<spokes;j++){
  const a=1+i*spokes+j,b=1+i*spokes+(j+1)%spokes,c=a+spokes,d=b+spokes;
  index.push(a,b,c,b,d,c);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colour,wet?4:3));
 geo.setIndex(index);
 // Faceted, so the grain reads in torchlight.
 const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();return flat;
}
/** A soft round spot, white in the middle and gone at the rim. */
function spot(){
 const size=32,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const d=Math.hypot(x+.5-size/2,y+.5-size/2)/(size/2),a=Math.max(0,1-d);
  data.set([255,255,255,Math.round(255*a*a)],(y*size+x)*4);
 }
 const tex=new THREE.DataTexture(data,size,size);tex.needsUpdate=true;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;return tex;
}
function owner(root:THREE.Group){
 const things:{dispose():void}[]=[];
 return{
  keep:<T extends {dispose():void}>(t:T)=>{things.push(t);return t;},
  dispose:()=>{things.forEach(t=>t.dispose());root.removeFromParent();},
 };
}

/** A guardian's ash: grey heap, charred splinters and embers that keep glowing. */
export function createAsh(id:string):RemainsFx{
 const root=new THREE.Group();root.name='guardian ash';const own=owner(root),random=dice(seedOf(id));
 const grey=[0x3b3d44,0x5b5e68,0x7b7f8a,0x9da1ab,0x292a30].map(c=>new THREE.Color(c));
 const ashMat=own.keep(makeMatte(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide})));
 const pile=new THREE.Mesh(own.keep(heap(.66,.17,grey,random)),ashMat);pile.position.y=.004;root.add(pile);
 const char=own.keep(makeMatte(new THREE.MeshStandardMaterial({color:0x1b1412}))),stick=own.keep(new THREE.BoxGeometry(.26,.035,.045));
 const pale=own.keep(makeMatte(new THREE.MeshStandardMaterial({color:0xc3c7d0}))),flake=own.keep(new THREE.TetrahedronGeometry(1));
 for(let i=0;i<46;i++){
  const m=new THREE.Mesh(flake,pale),a=random()*Math.PI*2,r=Math.sqrt(random())*.68,size=.012+random()*.022;
  m.position.set(Math.cos(a)*r,Math.max(.006,.17*(1-(r/.66)**2))+.006,Math.sin(a)*r);m.scale.set(size,size*.35,size);m.rotation.y=random()*6;root.add(m);
 }
 for(let i=0;i<5;i++){
  const m=new THREE.Mesh(stick,char),a=random()*Math.PI*2,r=.2+random()*.34;
  m.position.set(Math.cos(a)*r,.07,Math.sin(a)*r);m.rotation.set((random()-.5)*.4,random()*Math.PI,(random()-.5)*.5);root.add(m);
 }
 const embers=[0,1,2].map(()=>own.keep(makeMatte(new THREE.MeshStandardMaterial({color:0x7a2408,emissive:0xff6a16,emissiveIntensity:1}))));
 const coal=own.keep(new THREE.IcosahedronGeometry(1,0));
 for(let i=0;i<22;i++){
  const m=new THREE.Mesh(coal,embers[i%3]),a=random()*Math.PI*2,r=Math.sqrt(random())*.52,size=.014+random()*.03;
  m.position.set(Math.cos(a)*r,.16*(1-(r/.66)**2)+.012,Math.sin(a)*r);m.scale.set(size,size*.7,size);m.rotation.y=random()*3;root.add(m);
 }
 root.visible=false;
 return{root,dispose:own.dispose,update(s,time){
  const grow=ramp(s,.45,1.35);root.visible=grow>0;root.scale.set(.35+.65*grow,grow,.35+.65*grow);
  // Fierce as the figure breaks up, then a slow breathing glow.
  const fresh=1-ramp(s,1.4,5);
  embers.forEach((m,i)=>{m.emissiveIntensity=.55+.25*Math.sin(time*(1.6+i*.7)+i*2)+.8*fresh;});
 }};
}

/** A wraith's residue: a wet glowing patch with bubbles in it and motes still rising. */
export function createEctoplasm(id:string):RemainsFx{
 const root=new THREE.Group();root.name='ectoplasm';const own=owner(root),random=dice(seedOf(id));
 const teal=[0xa9fbec,0x55d8c2,0x2fa89c,0x17706e,0x0d4a55].map(c=>new THREE.Color(c));
 const slime=own.keep(makeMatte(new THREE.MeshStandardMaterial({vertexColors:true,emissive:0x1f9e90,emissiveIntensity:.55,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide})));
 const pool=new THREE.Mesh(own.keep(heap(.55,.09,teal,random,true)),slime);pool.position.y=.008;root.add(pool);
 const drop=own.keep(heap(.11,.045,teal.slice(1),random,true));
 const drops=Array.from({length:6},()=>{
  const m=new THREE.Mesh(drop,slime),a=random()*Math.PI*2,r=.56+random()*.28,size=.45+random()*.8;
  m.position.set(Math.cos(a)*r,.008,Math.sin(a)*r);m.scale.setScalar(size);root.add(m);return m;
 });
 const skin=own.keep(new THREE.MeshBasicMaterial({color:0xc8fff4,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));
 const ball=own.keep(new THREE.IcosahedronGeometry(1,1));
 const bubbles=Array.from({length:8},()=>{
  const mesh=new THREE.Mesh(ball,skin),a=random()*Math.PI*2,r=Math.sqrt(random())*.34;
  mesh.position.set(Math.cos(a)*r,.09*(1-(r/.55)**2),Math.sin(a)*r);root.add(mesh);
  return{mesh,at:random(),speed:.14+random()*.18,size:.018+random()*.034};
 });
 const soft=own.keep(spot());
 const glow=(width:number,color:number,y:number)=>{
  const material=own.keep(new THREE.MeshBasicMaterial({map:soft,color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  const mesh=new THREE.Mesh(own.keep(new THREE.PlaneGeometry(width,width).rotateX(-Math.PI/2)),material);mesh.position.y=y;root.add(mesh);return material;
 };
 const halo=glow(1.9,0x2fd6bd,.03),heart=glow(.8,0x8affe8,.1);
 const motes=Array.from({length:11},()=>{
  const material=own.keep(new THREE.SpriteMaterial({map:soft,color:0xa8fff0,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  const sprite=new THREE.Sprite(material),a=random()*Math.PI*2,r=Math.sqrt(random())*.34;
  sprite.position.set(Math.cos(a)*r,0,Math.sin(a)*r);root.add(sprite);
  return{sprite,material,at:random(),speed:.16+random()*.2,size:.05+random()*.07};
 });
 root.visible=false;
 return{root,dispose:own.dispose,update(s,time){
  const spread=ramp(s,.35,1.45);root.visible=spread>0;
  pool.scale.set(.25+.75*spread,Math.max(.05,spread),.25+.75*spread);
  drops.forEach(d=>{d.visible=spread>.7;});
  slime.emissiveIntensity=.42+.14*Math.sin(time*1.9)+.5*(1-ramp(s,1.2,3.5));
  halo.opacity=spread*(.26+.07*Math.sin(time*1.3));heart.opacity=spread*(.34+.12*Math.sin(time*2.1+1));
  // each bubble swells, bursts and comes up again
  for(const b of bubbles){
   const p=(time*b.speed+b.at)%1;
   b.mesh.visible=spread>.6&&p<.86;b.mesh.scale.setScalar(b.size*(.35+.65*Math.min(1,p/.8)));
  }
  for(const m of motes){
   const p=(time*m.speed+m.at)%1;
   m.sprite.position.y=.05+p*(.75+.4*(1-ramp(s,1.5,4)));m.sprite.scale.setScalar(m.size*(1-.5*p));
   m.material.opacity=spread*.85*Math.sin(p*Math.PI);
  }
 }};
}

/** The puff as the body meets the floor; `s` counts from that moment. */
export function createDust(id:string,reach=.8):RemainsFx{
 const root=new THREE.Group();root.name='fall dust';const own=owner(root),random=dice(seedOf(id)+5),soft=own.keep(spot());
 const puffs=Array.from({length:14},(_,i)=>{
  const material=own.keep(new THREE.SpriteMaterial({map:soft,color:i%3?0x8d7d68:0xa8957b,transparent:true,opacity:0,depthWrite:false}));
  const sprite=new THREE.Sprite(material),a=i/14*Math.PI*2+random()*.4;root.add(sprite);
  return{sprite,material,x:Math.cos(a),z:Math.sin(a),far:reach*(.55+random()*.6),high:.1+random()*.24,size:.22+random()*.26};
 });
 root.visible=false;
 return{root,dispose:own.dispose,update(s){
  const p=s/.85;root.visible=p>0&&p<1;if(!root.visible)return;
  const out=1-(1-p)**3;
  for(const d of puffs){
   d.sprite.position.set(d.x*d.far*(.35+.65*out),.06+d.high*out,d.z*d.far*(.35+.65*out));
   d.sprite.scale.setScalar(d.size*(.7+1.1*out));d.material.opacity=.62*(1-p)*Math.min(1,p*9);
  }
 }};
}
