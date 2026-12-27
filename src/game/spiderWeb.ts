/** Matched pixel dungeon dressing: translucent dirty silk, radial webs,
 * broken filaments and wrapped egg sacs. All decorative, never collidable. */
import * as THREE from 'three';
import type {DungeonTile,SpiderBrood} from './types';
import {hash32,VECTORS} from './world/coords';
import {makeMatte} from './matteMaterial';
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
export function createSpiderWeb(b:SpiderBrood,tile:(x:number,y:number)=>DungeonTile|undefined,ox=0,oz=0){
 const group=new THREE.Group();group.name='Aranea/cocoon 8x8';group.userData={nest:b.id,size:8};
 const p:number[]=[],colors:number[]=[],co=new THREE.Color();
 const unit=(x:number,y:number,k:number)=>hash32(12680,x,y,k)/0xffffffff;
 const thread=(a:THREE.Vector3,e:THREE.Vector3,width:number,tint:number)=>{
  const d=e.clone().sub(a);if(d.lengthSq()<1e-7)return;
  // silk strands have two perpendicular ribbons (visible from any direction)
  const n=d.clone().cross(v(0,1,0)).normalize().multiplyScalar(width);
  if(n.lengthSq()<1e-8)n.set(width,0,0);
  const m=d.clone().cross(n).normalize().multiplyScalar(width);
  co.setHex(tint);
  for(const s of [n,m]){for(const r of [a.clone().sub(s),a.clone().add(s),e.clone().add(s),a.clone().sub(s),e.clone().add(s),e.clone().sub(s)]){p.push(r.x,r.y,r.z);colors.push(co.r,co.g,co.b);}}
 };
 const web=(center:THREE.Vector3,u:THREE.Vector3,w:THREE.Vector3,rx:number,ry:number,seed:number,dense=false)=>{
  const n=7+seed%4,rays:THREE.Vector3[]=[];
  for(let k=0;k<n;k++){const a=k/n*2*Math.PI+(seed%17)*.025,rad=.77+.23*unit(seed,k,1);const q=center.clone().addScaledVector(u,Math.cos(a)*rx*rad).addScaledVector(w,Math.sin(a)*ry*rad);rays.push(q);thread(center,q,.012,0x918679);}
  for(let ring=1;ring<=(dense?6:4);ring++){
   const r=ring/(dense?6:4);
   for(let k=0;k<n;k++){if(!dense&&unit(seed,k,ring)<.13)continue;const a=center.clone().lerp(rays[k],r),e=center.clone().lerp(rays[(k+1)%n],r*(.94+.10*unit(seed,k,ring+10)));
    const mid=a.clone().lerp(e,.5).lerp(center,.09);thread(a,mid,.007,0x746e64);thread(mid,e,.007,0x8c8276);}
  }
 };
 const dry=(x:number,y:number)=>['floor','alcove','door_open','secret_open','inscription'].includes(tile(x,y)?.kind??'');
 let count=0;
 for(let y=b.y0;y<b.y0+8;y++)for(let x=b.x0;x<b.x0+8;x++){
  if(!dry(x,y))continue;
  const X=(x+.5)*3-ox,Z=(y+.5)*3-oz;
  const near=Math.abs(x-b.homeX)+Math.abs(y-b.homeY),h=hash32(993,x,y);
  const walls=VECTORS.filter(([dx,dy])=>tile(x+dx,y+dy)?.kind==='wall');
  // Broad 8x8 territory, strands only on open tile floor/wall edges.
  if(near<=2||h%3===0){
   const jitter=(k:number)=>(unit(x,y,k)-.5)*.48;
   const shift=near<=1?0:.24;const tilt=jitter(11);
   const u=v(Math.cos(tilt),0,Math.sin(tilt)),w=v(-Math.sin(tilt),0,Math.cos(tilt));
   web(v(X+jitter(10)*shift,.045,Z+jitter(13)*shift),u,w,.92+(h%7)*.09,.61+(h%5)*.15,h,near<=1);count++;
   // Torn cables bind neighboring sheets instead of repeated isolated circles.
   for(const [dx,dz] of [[1,0],[0,1]])if(dry(x+dx,y+dz)&&x+dx<b.x0+8&&y+dz<b.y0+8&&(h%4===0||near<=2)){
    const a=v(X+dx*.7+jitter(3),.038,Z+dz*.7+jitter(4)),e=v(X+dx*2.35+jitter(5),.041,Z+dz*2.35+jitter(6));
    const m=a.clone().lerp(e,.55).add(v(jitter(7),.018,jitter(8)));thread(a,m,.008,0x756b60);thread(m,e,.008,0x8c8173);
   }
  }
  if(walls.length&&(near<=3||h%2===0)){
   const [dx,dz]=walls[0];const c=v(X+dx*1.10,1.30,Z+dz*1.10),u=v(-dz,0,dx);
   web(c.clone().addScaledVector(u,(unit(x,y,2)-.5)*.36),u,v(0,1,0),1.1+(h%3)*.10,.83+(h%5)*.06,h,true);
   const upper=c.clone().add(v(0,1.04,0)),lower=v(X-dx*.58,.07,Z-dz*.58);thread(upper,lower,.016,0x998e7c);
   thread(c.clone().addScaledVector(u,-1.23).add(v(0,.64,0)),lower,.012,0x777166);
  }
 }
 // Cocoon cluster just back from the mother, against the nearest wall.
 const homeX=(b.homeX+.5)*3-ox,homeZ=(b.homeY+.5)*3-oz;
 const wall=VECTORS.find(([dx,dy])=>tile(b.homeX+dx,b.homeY+dy)?.kind==='wall')??[0,-1];
 const base=v(homeX+wall[0]*.91,.29,homeZ+wall[1]*.91);
 const axis=v(-wall[1],0,wall[0]),out=v(-wall[0],0,-wall[1]);
 // A dense sagging silk canopy joins the egg sacs to the rock above.
 for(let i=0;i<32;i++){
  const r=(i%8)/7-.5,top=base.clone().add(v(0,1.20+unit(b.homeX,b.homeY,i)*.65,0)).addScaledVector(axis,r*2.05).addScaledVector(out,-.43);
  const a=base.clone().addScaledVector(axis,(unit(b.homeX,b.homeY,i+32)-.5)*1.6).addScaledVector(out,.18+unit(b.homeX,b.homeY,i+64)*.62).add(v(0,.12,0));
  const mid=top.clone().lerp(a,.53).addScaledVector(out,.21+unit(b.homeX,b.homeY,i+96)*.15);mid.y-=.13;
  thread(top,mid,.007+i%3*.002,0x857867);thread(mid,a,.008,0x938575);
  if(i%3===0)thread(mid,mid.clone().addScaledVector(axis,.23).add(v(0,.10,0)),.006,0x766c61);
 }
 const silk=makeMatte(new THREE.MeshStandardMaterial({color:0x95816b,roughness:1,flatShading:true,emissive:0x3e3228,emissiveIntensity:.13}));
 const sacGeo=new THREE.SphereGeometry(1,10,7);const sacks=10;
 for(let i=0;i<sacks;i++){
  const a=i*2.399963,rad=i===0?0:.26+.15*unit(b.homeX,b.homeY,i),c=base.clone().add(v(Math.cos(a)*rad,.07*(i%3),Math.sin(a)*rad));
  const egg=new THREE.Mesh(sacGeo,silk);egg.position.copy(c);const sz=i===0?.37:.16+.12*unit(b.homeX,b.homeY,10+i);egg.scale.set(sz,sz*1.24,sz*.83);egg.rotation.z=(i%3-.9)*.26;group.add(egg);
  for(let r=0;r<4;r++){const from=r/4*Math.PI,rr=sz*Math.sin(from+.28),yy=c.y+sz*1.15*Math.cos(from+.28);
   for(let k=0;k<11;k++){const a=k/11*Math.PI*2,e=(k+1)/11*Math.PI*2;thread(v(c.x+rr*Math.cos(a),yy,c.z+rr*.84*Math.sin(a)),v(c.x+rr*Math.cos(e),yy,c.z+rr*.84*Math.sin(e)),.010,0xc0ad95);}
  }
 }
 group.userData.webPatches=count;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 const mat=makeMatte(new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.70,side:THREE.DoubleSide,depthWrite:false,roughness:1,emissive:0x32271f,emissiveIntensity:.09}));const mesh=new THREE.Mesh(g,mat);mesh.renderOrder=3;group.add(mesh);
 return {group,dispose(){g.dispose();mat.dispose();sacGeo.dispose();silk.dispose();group.removeFromParent();}};
}
