import * as THREE from 'three';
import {CELL_SIZE} from './gothicVaultGeo';
import {NORTH_GATE,PLAN,PRECINCT_H,PRECINCT_W,SITES,WOODS,type Site} from './precinctData';
import {buildSilvaForest} from './silvaRenderer';
import type {FloorMap} from './types';

/** The abbey grounds in 3D: finished houses, building sites, walls, gardens and trodden ways. Everything stands still, so
 * it is poured into one mesh per material and part of the map. */
export interface PrecinctArt {
 wall:THREE.MeshStandardMaterial;trim:THREE.MeshStandardMaterial;base:THREE.MeshStandardMaterial;wood:THREE.MeshStandardMaterial;iron:THREE.Material;roof:THREE.Material;
 /** Bare tree for winter; without it, or in summer, `leafy`. */
 bareTree?:{map:THREE.Texture;width:number;height:number};leafy?:{map:THREE.Texture|null;aspect:number;bottomRatio:number}|null;
 /** Drawn herbs for the beds. */
 herbs?:readonly {map:THREE.Texture;width:number;height:number}[];
 flame:()=>THREE.Sprite|null;
}
export interface PrecinctLight {x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce'|'shrine'}
export interface PrecinctVisual {lights:PrecinctLight[];update:(time:number,x:number,z:number,wet:boolean,inside:boolean)=>void;dispose:()=>void}
const C=CELL_SIZE,wx=(x:number)=>(x-PLAN.x0)*C,wz=(y:number)=>(y-PLAN.y0)*C;
const hash=(x:number,y:number,s=0)=>{let n=Math.imul(x+211,374761393)^Math.imul(y+619,668265263)^Math.imul(s+17,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};

/** One picture of the whole ground: grass, trodden earth, dug-over beds and builders' dirt, with ragged borders. Kept
 * between visits; it depends on nothing but the season. */
const grounds:Partial<Record<'snow'|'green',THREE.DataTexture>>={};
function groundTexture(map:FloorMap,snow:boolean):THREE.DataTexture{
 const key=snow?'snow':'green',old=grounds[key];if(old)return old;
 const N=30,W=map.width*N,H=map.height*N,buf=new Uint8Array(W*H*4);
 const pal={grass:[[86,92,62],[96,101,68],[75,82,57],[106,107,74]],path:[[128,109,84],[141,121,93],[114,96,73],[152,133,104]],bed:[[74,58,44],[84,66,50],[64,50,38],[94,75,56]],site:[[112,98,78],[124,109,87],[100,87,69],[134,120,98]]} as const;
 type Kind=keyof typeof pal;
 const kind=(x:number,y:number):Kind=>{const t=map.tiles[y]?.[x];return !t?'grass':t.yard==='path'?'path':t.yard==='bed'?'bed':t.site?(['zahradaOsetrovny','zelna'].includes(t.site)?'bed':['sad','hrbitov'].includes(t.site)?'grass':'site'):'grass';};
 const lattice=(x:number,y:number,s:number)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy);return (hash(ix,iy,s)*(1-a)+hash(ix+1,iy,s)*a)*(1-b)+(hash(ix,iy+1,s)*(1-a)+hash(ix+1,iy+1,s)*a)*b;};
 for(let py=0;py<H;py+=2)for(let px=0;px<W;px+=2){
  // Look the square up from a slightly displaced place: no border runs straight
  const u=px/N,v=py/N,wob=(lattice(u*2.3,v*2.3,1)-.5)*.62+(lattice(u*7,v*7,2)-.5)*.24,wob2=(lattice(u*2.3,v*2.3,3)-.5)*.62+(lattice(u*7,v*7,4)-.5)*.24;
  const k=kind(Math.floor(u+wob),Math.floor(v+wob2)),grain=hash(px,py,5),p=pal[k][grain<.5?0:grain<.72?1:grain<.92?2:3];
  const broad=.90+.2*lattice(u*.9,v*.9,6);let r=p[0]*broad,g=p[1]*broad,b=p[2]*broad;
  if(k==='path'&&grain>.965){r=g=b=150;}
  if(snow){
   const cover=lattice(u*1.1,v*1.1,7)*.62+lattice(u*4.2,v*4.2,8)*.38+(k==='path'?-.20:k==='grass'?.10:k==='bed'?.04:-.03);
   if(cover>.50){const q=Math.min(.94,.52+(cover-.50)*3.4),tone=grain<.6?0:-9;r+=(200+tone-r)*q;g+=(210+tone-g)*q;b+=(226+tone-b)*q;}
  }
  for(const [ox,oy] of [[0,0],[1,0],[0,1],[1,1]]){const i=((py+oy)*W+px+ox)*4;buf[i]=r;buf[i+1]=g;buf[i+2]=b;buf[i+3]=255;}
 }
 const t=new THREE.DataTexture(buf,W,H);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return grounds[key]=t;
}
/** Names on the boards, one row each. */
function boardTexture(names:string[]):THREE.Texture|null{
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=224;c.height=names.length*32;const q=c.getContext('2d');if(!q)return null;
 names.forEach((name,i)=>{
  q.fillStyle='#8a6b47';q.fillRect(0,i*32,224,32);q.fillStyle='#7b5e3d';for(let k=0;k<9;k++)q.fillRect((k*53+i*17)%200,i*32+3+(k*11)%27,20+(k*7)%30,1);
  q.fillStyle='#4d3823';q.fillRect(0,i*32,224,2);q.fillRect(0,i*32+30,224,2);
  let size=20;q.textAlign='center';q.textBaseline='middle';do{q.font=`700 ${size}px Georgia, serif`;size--;}while(q.measureText(name).width>208&&size>9);
  q.fillStyle='#2a1a0d';q.fillText(name,112,i*32+17);
 });
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;return t;
}
class Pour{
 private readonly parts=new Map<string,{mat:THREE.Material;p:number[];n:number[];u:number[]}>();
 private readonly m=new THREE.Matrix4();private readonly r=new THREE.Matrix3();private readonly e=new THREE.Euler();private readonly q=new THREE.Quaternion();
 private readonly at=new THREE.Vector3();private readonly one=new THREE.Vector3(1,1,1);private readonly v=new THREE.Vector3();
 add(g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,rx=0,ry=0,rz=0):void{
  const key=mat.uuid+'|'+Math.floor(x/30)+'|'+Math.floor(z/30);let b=this.parts.get(key);if(!b)this.parts.set(key,b={mat,p:[],n:[],u:[]});
  this.m.compose(this.at.set(x,y,z),this.q.setFromEuler(this.e.set(rx,ry,rz,'YXZ')),this.one);this.r.setFromMatrix4(this.m);
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index,count=ix?.count??p.count;
  for(let i=0;i<count;i++){
   const j=ix?ix.getX(i):i;
   this.v.fromBufferAttribute(p,j).applyMatrix4(this.m);b.p.push(this.v.x,this.v.y,this.v.z);
   this.v.fromBufferAttribute(n,j).applyMatrix3(this.r);b.n.push(this.v.x,this.v.y,this.v.z);b.u.push(u.getX(j),u.getY(j));
  }
  g.dispose();
 }
 /** Texture density stays the same whatever the size of the block. */
 box(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,ry=0,rx=0,rz=0,unit=2.7):void{
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]],o=hash(Math.round(x*7),Math.round(z*7),Math.round(y*5));
  for(let i=0;i<uv.count;i++){const [a,b]=dim[Math.floor(i/4)];uv.setXY(i,uv.getX(i)*a/unit+o,uv.getY(i)*b/unit+o*3);}
  this.add(g,mat,x,y,z,rx,ry,rz);
 }
 into(root:THREE.Group):void{
  for(const {mat,p,n,u} of this.parts.values()){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
   if((mat as THREE.MeshStandardMaterial).vertexColors)g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(1),3));
   root.add(new THREE.Mesh(g,mat));
  }
 }
}
export function buildPrecinct(root:THREE.Group,map:FloorMap,art:PrecinctArt,snow:boolean):PrecinctVisual{
 const extra:THREE.Material[]=[],textures:THREE.Texture[]=[],lights:PrecinctLight[]=[],pour=new Pour();
 const own=<M extends THREE.Material>(m:M):M=>{extra.push(m);return m;};
 const flat=(color:number)=>own(new THREE.MeshLambertMaterial({color}));
 const {wall,trim,base,wood,iron,roof}=art;
 const pale=own(wood.clone());pale.color.multiplyScalar(1.5);
 const white=flat(0xc6d2e0),straw=flat(0x9d8550),green=flat(0x5d6b45),leafy=flat(0x76825a),rope=flat(0x8b7650),dark=own(new THREE.MeshBasicMaterial({color:0x191a20})),lit=own(new THREE.MeshBasicMaterial({color:0xc99a55,toneMapped:false})),dim=own(new THREE.MeshBasicMaterial({color:0x3b4a57,toneMapped:false})),earth=flat(0x5c4a39);
 const top=snow?white:base;
 const box=pour.box.bind(pour);
 const cyl=(mat:THREE.Material,a:number,b:number,h:number,x:number,y:number,z:number,n=8,rx=0,ry=0,rz=0)=>pour.add(new THREE.CylinderGeometry(a,b,h,n),mat,x,y,z,rx,ry,rz);
 const cone=(mat:THREE.Material,r:number,h:number,x:number,y:number,z:number,n=8,ry=0)=>pour.add(new THREE.ConeGeometry(r,h,n),mat,x,y,z,0,ry);
 const stick=(mat:THREE.Material,a:readonly [number,number,number],b:readonly [number,number,number],r=.05)=>{
  const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length(),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),'YXZ');
  pour.add(new THREE.CylinderGeometry(r,r,len,5),mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,e.x,e.y,e.z);
 };
 const quad=(mat:THREE.Material,p:readonly (readonly [number,number,number])[],unit=2)=>{
  const g=new THREE.BufferGeometry(),d=(a:number,b:number)=>Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1],p[a][2]-p[b][2])/unit;
  g.setAttribute('position',new THREE.Float32BufferAttribute([...p[0],...p[1],...p[2],...p[p.length-1]],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d(0,1),0,d(0,1),d(1,2),0,d(1,2)],2));g.setIndex(p.length>3?[0,1,2,0,2,3]:[0,1,2]);g.computeVertexNormals();pour.add(g,mat,0,0,0);
 };
 const lamp=(x:number,y:number,z:number,strong=6)=>{
  box(iron,.10,.10,.42,x,y+.28,z);box(iron,.24,.05,.24,x,y+.20,z);box(iron,.22,.05,.22,x,y-.18,z);box(lit,.16,.30,.16,x,y,z);
  lights.push({x,y,z,color:0xffbd78,baseIntensity:strong,distance:9,phase:x+z,kind:'sconce'});
 };
 // Ground, and the land beyond the walls
 const ground=own(new THREE.MeshLambertMaterial({map:groundTexture(map,snow)}));
 const floor=new THREE.PlaneGeometry(PRECINCT_W*C,PRECINCT_H*C);floor.rotateX(-Math.PI/2);{const uv=floor.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));}
 const field=new THREE.Mesh(floor,ground);field.position.set(PRECINCT_W*C/2,0,PRECINCT_H*C/2);root.add(field);
 // The forest brings its own ground, which starts at zero; the painted one goes under it
 field.position.y=-.03;
 const land=new THREE.PlaneGeometry(420,420);land.rotateX(-Math.PI/2);const beyond=new THREE.Mesh(land,snow?flat(0x9fabbb):flat(0x4b5440));beyond.position.set(PRECINCT_W*C/2,-.12,PRECINCT_H*C/2);root.add(beyond);
 // Trees are two crossed sheets
 const bare=snow&&art.bareTree,leaf=art.leafy;
 const treeMat=own(new THREE.MeshLambertMaterial({map:bare?art.bareTree!.map:leaf?.map??null,color:bare?0xb4bdca:leaf?.map?0xc3cdd0:0x3c5143,alphaTest:.46,side:THREE.DoubleSide}));
 const tree=(x:number,z:number,h:number)=>{
  if(!treeMat.map){cone(treeMat,h*.33,h,x,h/2,z,7);return;}
  const w=h*(bare?art.bareTree!.width/art.bareTree!.height:leaf!.aspect),y=h*(.5-(bare?0:leaf!.bottomRatio)),a=hash(Math.round(x),Math.round(z),9)*Math.PI;
  for(const k of [0,1])pour.add(new THREE.PlaneGeometry(w,h),treeMat,x,y,z,0,a+k*Math.PI/2);
 };
 const herbMats=(art.herbs??[]).map(a=>own(new THREE.MeshLambertMaterial({map:a.map,color:snow?0xd9dcc8:0xf0f1dd,emissive:0x2a2f22,alphaTest:.5,side:THREE.DoubleSide})));
 const herb=(x:number,z:number,h:number,seed:number,y=0)=>{
  if(!herbMats.length){cone(green,h*.3,h,x,y+h/2,z,5);return;}
  const k=Math.floor(hash(seed,3)*herbMats.length),a=art.herbs![k],w=h*a.width/a.height,t=hash(seed,4)*3;for(const o of [0,1])pour.add(new THREE.PlaneGeometry(w,h),herbMats[k],x,y+h/2,z,0,t+o*Math.PI/2);
 };
 /** A flat uneven pillow of snow. */
 const drift=(x:number,z:number,r:number,y:number,seed:number)=>{const g=new THREE.SphereGeometry(r,7,3,0,Math.PI*2,0,Math.PI/2);g.scale(1,.38,.7+hash(seed,6)*.5);pour.add(g,white,x,y,z,0,hash(seed,7)*3);};
 for(let i=0;i<92;i++){
  const side=i%4,t=(Math.floor(i/4)+hash(i,1))/23,off=5+hash(i,2)*19,W=PRECINCT_W*C,H=PRECINCT_H*C;
  tree(side===0?t*W:side===1?t*W:side===2?-off:W+off,side===0?-off:side===1?H+off:t*H,5.5+hash(i,3)*4.5);
 }
 // Abbey wall
 const W=PRECINCT_W*C,H=PRECINCT_H*C,high=3.3;
 const length=(x0:number,z0:number,x1:number,z1:number)=>{
  const along=x1>x0,len=along?x1-x0:z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,w=along?len:.9,d=along?.9:len;
  box(wall,w,high,d,x,high/2,z);box(base,w+(along?0:.22),.42,d+(along?.22:0),x,.21,z);box(top,w+(along?0:.34),.20,d+(along?.34:0),x,high+.08,z);
  for(let i=4;i<len-1;i+=9){const px=along?x0+i:x,pz=along?z:z0+i;box(wall,along?.8:1.7,2.5,along?1.7:.8,px,1.25,pz);box(top,along?.92:1.85,.14,along?1.85:.92,px,2.55,pz);}
 };
 const gate=wx(NORTH_GATE.x),inN=wz(PLAN.y0)+2.3,inS=H-2.3,inW=2.3,inE=W-2.3,westGate=wz(21);
 length(inW,inN,gate+.35,inN);length(gate+2.65,inN,inE,inN);length(inW,inS,inE,inS);length(inE,inN,inE,inS);length(inW,inN,inW,westGate+.2);length(inW,westGate+2.8,inW,inS);
 for(const s of [0,1]){const x=gate+(s?2.75:.25);box(trim,.62,3.9,1.2,x,1.95,inN);box(top,.8,.18,1.4,x,3.98,inN);}
 box(wall,3.1,.8,1.0,gate+1.5,3.55,inN);box(top,3.5,.16,1.25,gate+1.5,4.02,inN);box(wood,.12,2.7,1.15,gate+.62,1.4,inN+.95);box(iron,.05,.09,1.0,gate+.70,.9,inN+.95);box(iron,.05,.09,1.0,gate+.70,2.1,inN+.95);
 lamp(gate+3.1,2.35,inN+.85,5);
 box(wood,.22,3.1,2.7,inW+.1,1.55,westGate+1.5);for(let i=0;i<7;i++)box(pale,.10,3.0,.30,inW+.25,1.5,westGate+.36+i*.38);for(const y of [.8,2.3])box(iron,.08,.12,2.5,inW+.34,y,westGate+1.5);

 // Pointed windows and doors on finished walls; `yaw` looks out of the wall
 const point=(w:number,h:number)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(-w/2,h*.62);s.quadraticCurveTo(-w*.42,h*.85,0,h);s.quadraticCurveTo(w*.42,h*.85,w/2,h*.62);s.lineTo(w/2,0);s.closePath();return s;};
 const open=(x:number,y:number,z:number,yaw:number,w:number,h:number,fill:THREE.Material)=>{
  const o=(d:number)=>[x+Math.sin(yaw)*d,z+Math.cos(yaw)*d] as const,put=(mat:THREE.Material,s:THREE.Shape,d:number,yy=y)=>{const [a,b]=o(d);pour.add(new THREE.ShapeGeometry(s,8),mat,a,yy,b,0,yaw);};
  put(trim,point(w+.42,h+.32),.02,y-.12);put(dark,point(w+.10,h+.06),.04);put(fill,point(w-.06,h-.04),.06);
  const [a,b]=o(.09);box(trim,.07,h*.86,.05,a,y+h*.43,b,yaw);box(trim,w+.55,.14,.34,a,y-.10,b,yaw);if(snow)box(white,w+.5,.05,.30,a,y,b,yaw);
 };
 const door=(x:number,z:number,yaw:number)=>{
  const o=(d:number,s=0)=>[x+Math.sin(yaw)*d+Math.cos(yaw)*s,z+Math.cos(yaw)*d-Math.sin(yaw)*s] as const;
  const put=(mat:THREE.Material,s:THREE.Shape,d:number)=>{const [a,b]=o(d);pour.add(new THREE.ShapeGeometry(s,10),mat,a,.05,b,0,yaw);};
  put(trim,point(2.3,3.25),.06);put(dark,point(1.86,2.92),.10);put(wood,point(1.76,2.84),.13);
  for(let i=-2;i<=2;i++){const [a,b]=o(.17,i*.34);box(wood,.30,2.05-Math.abs(i)*.02,.05,a,1.08,b,yaw);}
  for(const y of [.6,1.75]){const [a,b]=o(.21);box(iron,1.55,.09,.04,a,y,b,yaw);}
  const [sx,sz]=o(.42);box(base,2.5,.12,.7,sx,.06,sz,yaw);const [lx,lz]=o(.38,1.62);lamp(lx,2.35,lz,7);
 };
 // Foculus and kitchen under one ridge, the refectory across it, the Winter Garden leaning on the kitchen
 const gable=(x0:number,x1:number,z0:number,z1:number,eave:number,ridge:number,alongX:boolean)=>{
  const o=.5,xm=(x0+x1)/2,zm=(z0+z1)/2;box(wall,x1-x0,eave,z1-z0,xm,eave/2,zm);box(base,x1-x0+.22,.6,z1-z0+.22,xm,.3,zm);box(trim,x1-x0+.2,.18,z1-z0+.2,xm,eave-.12,zm);
  const cover=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(cover as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  if(alongX){
   quad(cover,[[x0-o,eave-.2,z1+o],[x1+o,eave-.2,z1+o],[x1+o,ridge,zm],[x0-o,ridge,zm]]);quad(cover,[[x1+o,eave-.2,z0-o],[x0-o,eave-.2,z0-o],[x0-o,ridge,zm],[x1+o,ridge,zm]]);
   quad(wall,[[x0,eave,z0],[x0,eave,z1],[x0,ridge-.15,zm]],2.7);quad(wall,[[x1,eave,z1],[x1,eave,z0],[x1,ridge-.15,zm]],2.7);box(top,x1-x0+1.1,.2,.32,xm,ridge+.03,zm);
  }else{
   quad(cover,[[x1+o,eave-.2,z1+o],[x1+o,eave-.2,z0-o],[xm,ridge,z0-o],[xm,ridge,z1+o]]);quad(cover,[[x0-o,eave-.2,z0-o],[x0-o,eave-.2,z1+o],[xm,ridge,z1+o],[xm,ridge,z0-o]]);
   quad(wall,[[x0,eave,z1],[x1,eave,z1],[xm,ridge-.15,z1]],2.7);quad(wall,[[x1,eave,z0],[x0,eave,z0],[xm,ridge-.15,z0]],2.7);box(top,.32,.2,z1-z0+1.1,xm,ridge+.03,zm);
  }
 };
 const S=0,E=Math.PI/2,N=Math.PI,WW=-Math.PI/2;
 const bx=(x:number)=>wx(x)+.35;
 gable(bx(0),wx(13)-.35,bz(0),bz(7)-.7,6.0,10.6,true);
 function bz(y:number){return wz(y)+.35;}
 door(wx(3)+1.5,bz(7)-.7,S);
 open(wx(5)+1.5,1.5,bz(7)-.7,S,1.1,1.9,lit);open(wx(1)+1.5,1.7,bz(7)-.7,S,1.0,1.8,dim);open(wx(2)+1.5,4.1,bz(7)-.7,S,.8,1.2,dim);open(wx(5)+.4,4.1,bz(7)-.7,S,.8,1.2,lit);
 for(const x of [2.5,8,10.5])open(wx(x),1.8,bz(0),N,1.0,2.0,x===8?lit:dim);
 open(bx(0),1.8,wz(2),WW,1.0,1.9,dim);open(bx(0),1.8,wz(5),WW,1.0,1.9,lit);open(bx(0),7.0,wz(3)+1.5,WW,.8,1.3,dim);
 for(const [x,z] of [[4.4,.62],[8,.40]] as const){const cx=wx(x),cz=wz(3+z);box(wall,1.1,3.2,1.1,cx,10.6,cz);box(top,1.35,.2,1.35,cx,12.25,cz);}
 {
  const x0=wx(6)+.35,x1=wx(13),z0=bz(7)-.8,z1=wz(10)-.35,e=4.95;box(wall,x1-x0,e,z1-z0,(x0+x1)/2,e/2,(z0+z1)/2);box(base,x1-x0+.2,.6,z1-z0+.2,(x0+x1)/2,.3,(z0+z1)/2);
  const cover=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(cover as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  quad(cover,[[x0-.4,e-.1,z1+.5],[x1,e-.1,z1+.5],[x1,6.3,z0],[x0-.4,6.3,z0]]);quad(wall,[[x0,e,z0],[x0,e,z1],[x0,6.25,z0]],2.7);
  for(let i=7;i<=11;i++){open(wx(i)+1.5,1.0,z1,S,1.75,3.3,lit);if(i<11)box(wall,.5,4.1,.7,wx(i+1),2.05,z1+.25);}
  door(x0,wz(8)+1.5,WW);
 }
 gable(wx(12)+1.6,wx(18)-.35,bz(0)-.1,wz(10)-.35,6.4,11.6,false);
 for(let y=1;y<=8;y++)if(y!==3)open(wx(18)-.35,1.95,wz(y)+1.5,E,1.3,2.5,y%3===0?dim:lit);
 for(let x=13;x<=16;x++)open(wx(x)+1.5,1.95,wz(10)-.35,S,1.3,2.5,x===14?lit:dim);open(wx(15),7.4,wz(10)-.35,S,1.1,1.8,dim);
 for(let y=1;y<=9;y+=2)box(wall,.8,4.7,.55,wx(18)-.05,2.35,wz(y));

 // Building sites
 const boards:{s:Site;x:number;z:number;yaw:number}[]=[];
 const tileAt=(x:number,y:number)=>map.tiles[y-PLAN.y0]?.[x-PLAN.x0];
 const rubble=(x:number,z:number,n:number,seed:number,r=1)=>{for(let i=0;i<n;i++){const a=hash(i,seed,1)*7,d=Math.sqrt(hash(i,seed,2))*r,s=.22+hash(i,seed,3)*.34,h=Math.max(0,(1-d/r)*.55);box(i%4?wall:base,s*1.3,s*.8,s,x+Math.cos(a)*d,s*.35+h,z+Math.sin(a)*d,a,hash(i,seed,4)*.5-.25);}if(snow)box(white,r*.7,.05,r*.6,x,.92*r,z,seed);};
 const timber=(x:number,z:number,yaw:number,len=2.6)=>{for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){const o=(i-(3-j)/2)*.27;cyl(j%2?pale:wood,.12,.12,len,x+Math.cos(yaw)*o,.13+j*.22,z-Math.sin(yaw)*o,7,Math.PI/2,yaw);}if(snow)box(white,.5,.04,len*.9,x,.75,z,yaw);};
 /** A course of wall along a line, some stretches higher than others, with gaps where stones are still missing. */
 const course=(x0:number,z0:number,x1:number,z1:number,seed:number,low:number,more:number,gap=-1)=>{
  const len=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.round(len/1.05)),yaw=-Math.atan2(z1-z0,x1-x0);
  for(let i=0;i<n;i++){
   if(i===gap||i===gap+1&&gap>=0)continue;
   const t=(i+.5)/n,k=Math.floor(i/3),h=Math.max(.25,low+more*(hash(k,seed,1)*.7+hash(i,seed,2)*.3)-(hash(i,seed,3)>.86?low*.5:0));
   box(wall,len/n-.02,h,.72,x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,yaw);if(h>.75||snow)box(top,len/n-.06,.09,.62,x0+(x1-x0)*t,h+.04,z0+(z1-z0)*t,yaw);
  }
  box(base,len+.5,.18,1.05,(x0+x1)/2,.09,(z0+z1)/2,yaw);
 };
 const scaffold=(x:number,z:number,yaw:number,len:number,h=3.4)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw),p=(a:number,b:number,y:number)=>[x+a*c+b*s,y,z-a*s+b*c] as const,n=Math.max(1,Math.round(len/2.2));
  for(let i=0;i<=n;i++)for(const b of [0,1.05])stick(pale,p(i/n*len-len/2,b,0),p(i/n*len-len/2+(hash(i,7)-.5)*.1,b,h+.55),.065);
  for(const y of [h*.5,h]){for(const b of [0,1.05])stick(pale,p(-len/2-.3,b,y),p(len/2+.3,b,y),.05);const [a,,b]=p(0,.52,0);box(pale,len+.3,.07,.95,a,y+.09,b,yaw);if(snow)box(white,len*.7,.04,.7,a,y+.14,b,yaw);}
  stick(pale,p(-len/2,1.05,0),p(len/2,1.05,h),.04);
  for(const b of [-.22,.22])stick(wood,p(len*.2+b,1.75,0),p(len*.2+b,1.12,h+.5),.04);for(let i=1;i<10;i++){const f=i/10;stick(wood,p(len*.2-.22,1.75-.63*f,(h+.5)*f),p(len*.2+.22,1.75-.63*f,(h+.5)*f),.03);}
 };
 const fence=(x0:number,z0:number,x1:number,z1:number)=>{
  const len=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.round(len/1.5)),yaw=-Math.atan2(z1-z0,x1-x0);
  for(let i=0;i<=n;i++){const t=i/n,h=1.05+hash(i,Math.round(x0+z0),5)*.2;cyl(wood,.055,.07,h,x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,6);}
  for(const y of [.32,.55,.78])box(y===.55?wood:pale,len,.16,.055,(x0+x1)/2,y,(z0+z1)/2,yaw);if(snow)box(white,len,.05,.10,(x0+x1)/2,.89,(z0+z1)/2,yaw);
 };
 const around=(s:Site,inset:number,f:(x0:number,z0:number,x1:number,z1:number,i:number)=>void)=>{const x0=wx(s.x)+inset,z0=wz(s.y)+inset,x1=wx(s.x+s.w)-inset,z1=wz(s.y+s.h)-inset;f(x0,z0,x1,z0,0);f(x1,z0,x1,z1,1);f(x0,z1,x1,z1,2);f(x0,z0,x0,z1,3);};
 const hut=(x:number,z:number,w:number,d:number,yaw:number,h=2.1)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw),q=(a:number,y:number,b:number)=>[x+a*c+b*s,y,z-a*s+b*c] as const;
  box(wood,w,h,d,x,h/2,z,yaw);{const [a,,b]=q(0,0,d/2+.03);box(dark,1.0,1.65,.05,a,.85,b,yaw);}
  const cover=snow?white:straw;quad(cover,[q(-w/2-.3,h-.15,d/2+.4),q(w/2+.3,h-.15,d/2+.4),q(w/2+.3,h+1.3,0),q(-w/2-.3,h+1.3,0)]);quad(cover,[q(w/2+.3,h-.15,-d/2-.4),q(-w/2-.3,h-.15,-d/2-.4),q(-w/2-.3,h+1.3,0),q(w/2+.3,h+1.3,0)]);
  quad(wood,[q(-w/2,h,-d/2),q(-w/2,h,d/2),q(-w/2,h+1.2,0)]);quad(wood,[q(w/2,h,d/2),q(w/2,h,-d/2),q(w/2,h+1.2,0)]);
 };
 const pegs=(s:Site)=>{const x0=wx(s.x)+.3,z0=wz(s.y)+.3,x1=wx(s.x+s.w)-.3,z1=wz(s.y+s.h)-.3,c=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];c.forEach(([x,z],i)=>{cyl(pale,.05,.05,.8,x,.4,z,5);const [a,b]=c[(i+1)%4];stick(rope,[x,.68,z],[a,.68,b],.016);});};
 SITES.forEach((s,n)=>{
  const cx=wx(s.x)+s.w*C/2,cz=wz(s.y)+s.h*C/2,ww=s.w*C,hh=s.h*C;
  if(s.style==='found'){
   const some=hash(n,1),low=.35+some*.55;pegs(s);
   around(s,.85,(a,b,c,d,i)=>course(a,b,c,d,n*7+i,low,1.0+hash(n,2)*.9,i===2?Math.floor(ww/2.4):-1));
   if(ww*hh>90){if(ww>hh)course(cx,wz(s.y)+1.2,cx,wz(s.y+s.h)-1.2,n+90,.3,.5);else course(wx(s.x)+1.2,cz,wx(s.x+s.w)-1.2,cz,n+90,.3,.5);}
   if(ww>8&&hh>8){const west=hash(n,4)>.5;scaffold(west?wx(s.x)+2.6:wx(s.x+s.w)-2.6,cz-hh*.12,west?-Math.PI/2:Math.PI/2,Math.min(5,hh*.4));}
   rubble(cx-ww*.18,cz+hh*.16,13,n,Math.min(1.4,hh*.18));timber(cx+ww*.17,cz-hh*.10,hash(n,5)*3);
  }else if(s.style==='yard'){
   around(s,.5,(a,b,c,d)=>fence(a,b,c,d));hut(cx-11,cz-13,8,5,0);hut(cx+9,cz-12.5,7,4.6,0,2.4);hut(cx-12,cz+4,6,4.4,Math.PI/2);
   course(cx+3,cz+6,cx+15,cz+6,71,.4,.8);course(cx+15,cz+6,cx+15,cz+16,72,.4,.8);course(cx+3,cz+6,cx+3,cz+16,73,.4,.6);scaffold(cx+9,cz+7.4,0,5);
   for(const [x,z,r] of [[-3,-4,2.1],[-9,13,1.7],[1,-14,1.5]])cone(straw,r,r*1.5,cx+x,r*.75,cz+z,9);timber(cx+2,cz-3,1.1,3.4);rubble(cx+8,cz+12,18,n,1.6);
   box(wood,2.6,.5,.8,cx-6,.35,cz-6.5);box(dim,2.4,.03,.6,cx-6,.58,cz-6.5);
   // Dovecote on a pole
   cyl(wood,.13,.16,3.6,cx+14,1.8,cz-3,7);box(pale,1.3,1.0,1.3,cx+14,4.0,cz-3);cone(snow?white:roof,1.25,.9,cx+14,4.95,cz-3,4,Math.PI/4);for(const k of [-.3,.3])box(dark,.2,.24,.04,cx+14+k,4.05,cz-2.34);
  }else if(s.style==='well'){
   cyl(wall,1.25,1.35,.95,cx,.47,cz,12);cyl(dark,1.0,1.0,.03,cx,.96,cz,12);cyl(top,1.34,1.34,.10,cx,.94,cz,12);cyl(dark,.98,.98,.04,cx,1.0,cz,12);
   for(const k of [-1,1])box(wood,.18,2.7,.18,cx+k*1.35,1.35,cz);cyl(pale,.12,.12,2.8,cx,2.05,cz,8,0,0,Math.PI/2);cyl(rope,.17,.17,.5,cx,2.05,cz,8,0,0,Math.PI/2);stick(rope,[cx,2.0,cz+.14],[cx,1.25,cz+.14],.02);cyl(wood,.17,.13,.3,cx,1.15,cz+.14,8);
   const r=snow?white:roof;quad(r,[[cx-1.9,2.6,cz+1.25],[cx+1.9,2.6,cz+1.25],[cx+1.9,3.6,cz],[cx-1.9,3.6,cz]]);quad(r,[[cx+1.9,2.6,cz-1.25],[cx-1.9,2.6,cz-1.25],[cx-1.9,3.6,cz],[cx+1.9,3.6,cz]]);
   box(base,5.2,.10,5.2,cx,.02,cz);
  }else if(s.style==='gate'){
   for(const y of [20,22]){const z=wz(y)+1.5,x=wx(-19)+1.2;box(wall,4.6,7.2,2.9,x,3.6,z);box(base,4.9,.7,3.2,x,.35,z);box(trim,4.9,.2,3.2,x,5.0,z);box(top,5.0,.2,3.3,x,7.25,z);cone(snow?white:roof,3.4,3.2,x,8.9,z,4,Math.PI/4);open(x+2.3,5.4,z,E,.5,1.1,y===20?lit:dark);}
   box(wall,2.2,1.9,3.1,wx(-19)+.4,5.0,wz(21)+1.5);box(top,2.4,.18,3.2,wx(-19)+.4,6.0,wz(21)+1.5);lamp(wx(-19)+3.8,2.5,wz(20)+2.7,6);
  }else if(s.style==='ruin'){
   around(s,.7,(a,b,c,d,i)=>course(a,b,c,d,300+i,1.3,3.2,i===2?6:-1));
   const x=wx(s.x+s.w)-.9;box(wall,.9,6.4,2.0,x,3.2,cz-3.2);box(wall,.9,5.4,1.8,x,2.7,cz+3.1);box(wall,.9,1.6,8.2,x,.8,cz);open(x-.46,1.7,cz,WW,2.6,4.2,dim);
   rubble(cx-4,cz+.5,22,41,2.0);rubble(cx+3,cz-1.5,14,42,1.4);tree(cx-1,cz-1,4.6);
  }else if(s.style==='cloister'){
   // Outer wall of the walk and the plinths of the arcade, some arches already closed on the north side
   around(s,.8,(a,b,c,d,i)=>course(a,b,c,d,500+i,.8,1.6,i===0?Math.round((c-a)/1.05/2)-1:-1));
   const x0=wx(2)-.4,x1=wx(11)+.4,z0=wz(16)-.4,z1=wz(25)+.4;
   const arcade=(ax:number,az:number,bx2:number,bz2:number,side:number)=>{
    const len=Math.hypot(bx2-ax,bz2-az),k=9,yaw=-Math.atan2(bz2-az,bx2-ax);
    for(let i=0;i<=k;i++){
     if(side===0&&(i===4||i===5)&&false)continue;
     const x=ax+(bx2-ax)*i/k,z=az+(bz2-az)*i/k,h=side===0?2.5:side===3?[2.5,2.5,1.7,.9,.5,.5,1.1,.5,.4,.4][i]:.35+hash(i,side,8)*.8;
     box(base,.72,.26,.72,x,.13,z);cyl(trim,.17,.19,h,x,.26+h/2,z,8);if(h>2.4)box(trim,.55,.22,.55,x,2.86,z);
     if(side===0&&i<k&&i!==4){ // pointed arch of two stones per side
      const m=len/k;for(const q of [0,1])for(const t of [0,1]){const f=(u:number)=>[u*m,2.95+1.15*(1-Math.abs(2*u-1))**.62] as const,u0=q?1-t*.25:t*.25,u1=q?1-(t+1)*.25:(t+1)*.25,[p0,y0]=f(u0),[p1,y1]=f(u1),L=Math.hypot(p1-p0,y1-y0),d=(p0+p1)/2/len;box(trim,L+.05,.28,.40,x+(bx2-ax)*d,(y0+y1)/2,z+(bz2-az)*d,yaw,0,Math.atan2((y1-y0),(p1-p0)));}
     }
    }
    if(side!==0)box(wall,Math.abs(bx2-ax)+.4,.34,Math.abs(bz2-az)+.4,(ax+bx2)/2,.17,(az+bz2)/2);
   };
   arcade(x0,z0,x1,z0,0);arcade(x0,z1,x1,z1,2);arcade(x0,z0,x0,z1,3);arcade(x1,z0,x1,z1,1);scaffold(wx(9),wz(15)+.9,0,5,3.0);
   for(let i=0;i<7;i++){const x=wx(3)+2+i%4*5.4,z=wz(18)+1.5+Math.floor(i/4)*8.5;box(pale,.09,1.0,.09,x,.5,z);box(pale,.5,.09,.09,x,.75,z);box(earth,.8,.18,1.9,x,.06,z+1.1);}
   cyl(wall,1.1,1.25,.7,wx(6)+1.5,.35,wz(20)+1.5,8);cyl(snow?white:dim,.92,.92,.04,wx(6)+1.5,.70,wz(20)+1.5,8);
   lamp(wx(6)+.1,2.2,wz(15)+.3,5);
  }else if(s.style==='church'){
   around(s,.9,(a,b,c,d,i)=>i===1?undefined:course(a,b,c,d,700+i,1.5,1.9,i===3?8:-1));
   for(let i=0;i<9;i++){const a0=-Math.PI/2+i*Math.PI/9,a1=a0+Math.PI/9,ox=wx(14)+.5,r=6.6,p=(a:number)=>[ox+Math.max(0,Math.cos(a))*8.0,cz+Math.sin(a)*r] as const,[ax,az]=p(a0),[ex,ez]=p(a1);course(ax,az,ex,ez,720+i,1.1,1.5);}
   for(const z of [-3,3])for(let i=0;i<6;i++){const x=wx(-4)+7.2+i*8.1,h=[3.2,2.4,3.6,1.2,.6,.6][i]*(z<0?1:.75);box(base,1.5,.35,1.5,x,.17,cz+z);cyl(trim,.52,.62,.35,x,.5,cz+z,8);cyl(trim,.42,.45,h,x,.65+h/2,cz+z,8);if(snow)cyl(white,.4,.4,.06,x,.68+h,cz+z,8);}
   // West portal, scaffolding and the crane
   const px=wx(-4)+.9;for(const k of [-1,1])box(trim,1.0,4.2,.8,px,2.1,cz+k*1.75);box(trim,1.0,.5,4.4,px,4.35,cz);
   scaffold(cx-8,wz(s.y)+2.3,0,9,4.2);scaffold(cx+14,wz(s.y+s.h)-3.4,0,7,3.6);
   const kx=cx+2,kz=cz;box(wood,3.4,.3,.3,kx,.15,kz-.9);box(wood,3.4,.3,.3,kx,.15,kz+.9);box(wood,.32,7.6,.32,kx,3.9,kz);for(const a of [-1.5,1.5])stick(wood,[kx+a,.2,kz],[kx,4.6,kz],.09);
   stick(wood,[kx-2.2,6.3,kz],[kx+4.8,8.9,kz],.13);stick(wood,[kx,4.6,kz],[kx+2.2,7.9,kz],.08);stick(rope,[kx+4.7,8.8,kz],[kx+4.7,2.1,kz],.025);box(wall,.9,.6,.7,kx+4.7,1.8,kz);
   pour.add(new THREE.TorusGeometry(1.25,.09,5,14),pale,kx-1.2,1.55,kz+.35);for(let i=0;i<4;i++)box(pale,2.4,.08,.08,kx-1.2,1.55,kz+.35,0,0,i*Math.PI/4);
   rubble(cx-15,cz-1,26,701,2.2);rubble(cx+13,cz+1,20,702,1.8);timber(cx-4,cz+5.4,1.4,4);
  }else if(s.style==='graves'){
   around(s,.4,(a,b,c,d)=>fence(a,b,c,d));
   for(let i=0;i<26;i++){const x=wx(s.x)+2.4+(i%13)*3.45+(hash(i,1)-.5),z=wz(s.y)+2.2+Math.floor(i/13)*4.1,lean=(hash(i,2)-.5)*.22,h=.9+hash(i,3)*.35;box(i%5?wood:pale,.10,h,.09,x,h/2,z,0,0,lean);box(i%5?wood:pale,.55,.10,.09,x-lean*h*.7,h*.74,z,0,0,lean);box(earth,.85,.20,1.9,x,.05,z+1.15);if(snow)box(white,.7,.05,1.6,x,.16,z+1.15);}
  }else if(s.style==='beds'){
   around(s,.35,(a,b,c,d)=>fence(a,b,c,d));const herbs=s.id!=='zelna';
   for(let r=0;r<s.h-1;r++){const z=wz(s.y)+2.6+r*((hh-4.4)/(s.h-2));box(earth,ww-3,.24,1.35,cx,.10,z);
    for(let i=0;i<(herbs?16:14);i++){const x=wx(s.x)+2.1+i*((ww-4.2)/(herbs?15:13)),k=.17+hash(i,r,n)*.12;if(hash(i,r,n+3)>.88)continue;
     if(snow&&hash(i,r,n+5)>.5)drift(x,z,k*2.2,.20,i*31+r);else if(herbs)herb(x,z,.24+k*1.1,i*31+r+n,.2);else{const g=new THREE.IcosahedronGeometry(k*1.15,0);g.scale(1,.8,1);pour.add(g,green,x,.30,z,0,i);for(let q=0;q<4;q++)box(leafy,k*1.5,.025,k*1.1,x+Math.cos(q*1.57+i)*k*.9,.27,z+Math.sin(q*1.57+i)*k*.9,-q*1.57-i,0,.45);}}}
   cyl(pale,.04,.04,1.9,wx(s.x)+3,.95,wz(s.y)+1.5,5);box(straw,.75,.55,.3,wx(s.x)+3,1.35,wz(s.y)+1.5);box(pale,1.3,.06,.06,wx(s.x)+3,1.5,wz(s.y)+1.5);
  }else if(s.style==='orchard'){
   around(s,.4,(a,b,c,d)=>fence(a,b,c,d));
   for(let r=0;r<6;r++)for(let i=0;i<4;i++)tree(wx(s.x)+3.2+i*5.8+(hash(i,r,1)-.5),wz(s.y)+3.2+r*5.3+(hash(i,r,2)-.5),3.6+hash(i,r,3)*1.5);
   for(let i=0;i<6;i++){const x=wx(s.x)+3+i*3.4,z=wz(s.y+s.h)-2.1;box(wood,1.0,.35,.8,x,.18,z);cyl(straw,.30,.40,.62,x,.66,z,9);cone(snow?white:straw,.36,.36,x,1.14,z,9);box(dark,.14,.08,.04,x,.46,z-.40);}
  }
  if(s.sign===false)return;
  // The board stands where most people pass
  const sides=[{yaw:N,n:s.w,at:(i:number)=>[s.x+i,s.y-1],p:(i:number)=>[wx(s.x+i)+1.5,wz(s.y)+.12]},{yaw:S,n:s.w,at:(i:number)=>[s.x+i,s.y+s.h],p:(i:number)=>[wx(s.x+i)+1.5,wz(s.y+s.h)-.12]},{yaw:WW,n:s.h,at:(i:number)=>[s.x-1,s.y+i],p:(i:number)=>[wx(s.x)+.12,wz(s.y+i)+1.5]},{yaw:E,n:s.h,at:(i:number)=>[s.x+s.w,s.y+i],p:(i:number)=>[wx(s.x+s.w)-.12,wz(s.y+i)+1.5]}];
  let best:{score:number;x:number;z:number;yaw:number}|null=null;
  for(const side of sides)for(let i=0;i<side.n;i++){const [a,b]=side.at(i),t=tileAt(a,b),own=tileAt(...([[s.x+i,s.y],[s.x+i,s.y+s.h-1],[s.x,s.y+i],[s.x+s.w-1,s.y+i]] as const)[sides.indexOf(side)]);if(t?.kind!=='floor'||own?.site!==s.id)continue;const score=(t.yard==='path'?10:1)-Math.abs(i-(side.n-1)/2)*.5;if(!best||score>best.score){const [x,z]=side.p(i);best={score,x,z,yaw:side.yaw};}}
  if(best)boards.push({s,...best});
 });
 const names=boardTexture(boards.map(b=>b.s.name));if(names)textures.push(names);
 const written=own(new THREE.MeshLambertMaterial(names?{map:names}:{color:0x8a6b47}));
 boards.forEach(({x,z,yaw},i)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);for(const k of [-.86,.86])box(wood,.10,1.75,.10,x+k*c,.87,z-k*s,yaw);
  box(wood,2.05,.50,.07,x,1.45,z,yaw);if(snow)box(white,2.05,.05,.14,x,1.73,z,yaw);
  const g=new THREE.PlaneGeometry(1.96,.44),uv=g.attributes.uv;for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1-uv.getY(j))/boards.length);
  pour.add(g,written,x+s*.045,1.45,z+c*.045,0,yaw);
 });
 // Cloister garden: four raised beds, herbs, a low hedge with two openings
 for(const [bx0,by0] of [[-2,8],[1,8],[-2,11],[1,11]]){
  const x=wx(bx0)+3,z=wz(by0)+3;box(earth,5.0,.34,5.0,x,.15,z);for(const k of [-1,1]){box(base,5.4,.42,.26,x,.21,z+k*2.56);box(base,.26,.42,5.4,x+k*2.56,.21,z);}
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){const k=.15+hash(i,j,bx0+by0)*.14,px=x-1.9+i*.95,pz=z-1.9+j*.95;if(snow&&hash(i,j,by0+3)>.62)drift(px,pz,k*2.6,.31,i*17+j);else herb(px,pz,.26+k*1.1,i*17+j*5+bx0+by0*3+40,.3);}
 }
 for(const x of [-2,-1,1,2]){const cx=wx(x)+1.5,cz=wz(13)+1.5;box(green,3.02,.72,.80,cx,.36,cz);for(let i=0;i<46;i++){const k=.16+hash(i,x,2)*.17;box(i%3?green:leafy,k,k,k,cx-1.4+hash(i,x,3)*2.8,.14+hash(i,x,4)*.72,cz+(i%2?1:-1)*(.38+hash(i,x,5)*.08),hash(i,x,6)*2);}if(snow)for(let i=0;i<5;i++)drift(cx-1.2+i*.6,cz+(hash(i,x,7)-.5)*.3,.42,.70,i+x*9);}
 cyl(base,.5,.62,.9,wx(0)+1.5,.45,wz(10)+1.5,8);box(trim,.7,.08,.7,wx(0)+1.5,.94,wz(10)+1.5);box(iron,.03,.26,.36,wx(0)+1.5,1.08,wz(10)+1.5,.7);
 pour.into(root);
 // Forest and arboretum keep their own trees, rocks and trails
 const {x0,y0,x1,y1}=WOODS,part=new THREE.Group();part.position.set(wx(x0),0,wz(y0));root.add(part);
 const cut:FloorMap={...map,width:x1-x0+1,height:y1-y0+1,tiles:map.tiles.slice(y0-PLAN.y0,y1-PLAN.y0+1).map(r=>r.slice(x0-PLAN.x0,x1-PLAN.x0+1)),explored:[]};
 const woods=buildSilvaForest(part,cut,{within:true,snow});
 return {lights,update:(time,x,z,wet,inside)=>woods?.update(time,x-part.position.x,z-part.position.z,wet&&!snow,inside),dispose:()=>{textures.forEach(t=>t.dispose());extra.forEach(m=>m.dispose());}};
}
