/** Upper floor: original grid/camera, true 3D Gothic nave bays, source-derived furniture. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {gothicFloorAO,gothicWallAO,gothicVaultAO} from './gothicPolish';
import { CELL_SIZE,createGothicGroinVaultGeometry,createSoftMistTexture,createContactShadowTexture } from './gothicVaultGeo';
import type { FloorMap } from './types';
import {lightning,windowFactor,type Facing,type Sky} from './sky';
import {REFECTORY_X,WING,CELLA,CELLA_ROSE,CELLA_WINDOW,CELLA_DESK,CELLA_DESK_ALONG_OFFSET,CELLA_BOOKSHELVES,inCella,type MonasteryState} from './monasteryData';
import {refectoryBrothers,type Brothers} from './monasteryFigures';
import {DAIS,PULPIT,SIDE_CHAIR_X} from './monasterySolids';
import {TROUGH_COUNT,TROUGH_FIRST_X,TROUGH_Y,gardenTime,troughStage} from './winterGarden';
import type { MonasteryArt,ObjectArt,Surface } from './monasteryArt';
import {createStandingAxe,createToolCabinet,createWeaponCabinet,STANDING_AXE} from './cellaCabinets';
import {axeByStove,freeShown,propShown,wallShown} from './cellaFeatures';
import {createCellaStove,createCellaFirewoodBasket,flickerStoveFire,CELLA_STOVE_TILE,CELLA_STOVE_Z_OFFSET,CELLA_FIREWOOD} from './cellaStove';
import {stoveLit} from './stove';
import {createBreadBasket,createCheeseWheels,createCrumbs} from './foodModels';
import {CELLA_TRAY} from './cellaTray';
import {createWeaponMaterial} from './voxelWeapons';
import {createCellaBookcase,createCellaBookcaseMaterials} from './cellaBookcase';
import {createCellaHangingClothes} from './cellaClothes';
import {createGothicFurniture,createGothicMats,type GothicMats} from './gothicFurniture';
import {GOTHIC_FURNITURE,isGothicFurniture} from './gothicFurnitureData';
import {CELLA_ORIGIN,CELLA_PROP,cellaAnchor,cellaFreePose,cellaPoint,cellaWallYaw,type CellaWallId} from './cellaLayout';
import {FOCULUS_HEARTH,createFoculusHearth,createHearthToolFallback} from './foculusHearth';
import {abbeyKey,buildAbbeyModel,type AbbeyModel,type AbbeyState} from './abbeyModel';
import {abbeyTable,type AbbeyTable} from './abbeyTable';
import {churchSmall} from './churchView';
export interface HomeLight {x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'moon'|'sconce'|'shrine';
 /** A window says which way it looks; the sky decides what comes through it. */
 facing?:Facing;
 /** What it gives when somebody is in its part of the house. */
 full?:number}
export interface HomeVisual {lights:HomeLight[];update:(state:MonasteryState,time:number,viewerY?:number,viewerX?:number,sky?:Sky,eye?:{x:number;z:number},abbey?:AbbeyState)=>void;dispose:()=>void}
const H=3.12,R=2.15;
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const elevation=(u:number,w:number)=>{
 const a=Math.max(0,1-Math.abs(u))**.62,b=Math.max(0,1-Math.abs(w))**.62;
 return H+R*Math.min(1.06,Math.min(a,b)*.55+Math.max(a,b)*.45+.32*Math.max(a,b)*Math.abs(a-b)+Math.max(0,1-Math.hypot(u,w)*.82)*.18);
};
export function buildMonasteryLevel(root:THREE.Group,map:FloorMap,art:MonasteryArt|null,createFlame:()=>THREE.Sprite|null,snow=false):HomeVisual{
 const stat=new THREE.Group(),dyn=new THREE.Group();stat.name='monastery-static';root.add(stat,dyn);
 const extra:THREE.Material[]=[];const textures:THREE.Texture[]=[];
 const color=(hex:number,metalness=0,emit=0)=>{const m=new THREE.MeshStandardMaterial({color:hex,metalness,roughness:.87,emissive:emit,emissiveIntensity:emit?1:0});extra.push(m);return m;};
 const fallback:Record<Surface,number>={wall:0x50443a,floor:0x5d5148,vault:0x403730,carved:0x9c7951,trim:0x765a39,oak:0x65432b,iron:0x343032,copper:0x9b622f,linen:0xbca47c};
 const m=(n:Surface)=>art?.surfaces[n]??color(fallback[n]);
 const wall=m('wall'),floor=m('floor'),vault=m('vault'),carved=m('carved'),trim=m('trim'),oak=m('oak'),iron=m('iron'),copper=m('copper'),linen=m('linen');
 for(const a of [wall,floor,vault]){a.vertexColors=true;a.needsUpdate=true;}
 const black=color(0x0b0a0c),soot=color(0x1d1b19),coal=color(0x39211b),ember=color(0xd05d21,0,0xd54712),wax=color(0xcdba88),pot=color(0x6a4830,.04),darkWood=color(0x35231b),leaf=color(0x535e35);
 const lights:HomeLight[]=[];
 const shadowTex=createContactShadowTexture();if(shadowTex)textures.push(shadowTex);
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,color:0x160e0a,transparent:true,opacity:.65,depthWrite:false});extra.push(shadowMat);
 const sootedWall=wall.clone();sootedWall.color.setHex(0x63554a);extra.push(sootedWall);
 const coalBark=oak.clone();coalBark.color.setHex(0x44332b);extra.push(coalBark);
 const relief=carved.clone();relief.color.setHex(0xc5b39a);extra.push(relief);
 const group=(parent:THREE.Object3D,x=0,y=0,z=0,yaw=0)=>{const q=new THREE.Group();q.position.set(x,y,z);q.rotation.y=yaw;parent.add(q);return q;};
 const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);p.add(o);return o;};
 const box=(p:THREE.Object3D,mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>mesh(p,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 const cyl=(p:THREE.Object3D,mat:THREE.Material,rt:number,rb:number,h:number,x:number,y:number,z:number,n=10)=>mesh(p,new THREE.CylinderGeometry(rt,rb,h,n),mat,x,y,z);
 const line=(p:THREE.Object3D,mat:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,r=.035,n=6)=>{const d=b.clone().sub(a);const o=cyl(p,mat,r,r,d.length(),(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,n);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;};
 const plane=(p:THREE.Object3D,mat:THREE.Material,w:number,h:number,x:number,y:number,z:number,rx=0,ry=0)=>{const o=mesh(p,new THREE.PlaneGeometry(w,h),mat,x,y,z);o.rotation.set(rx,ry,0);return o;};
 const light=(x:number,y:number,z:number,colorHex:number,baseIntensity:number,distance:number,kind:HomeLight['kind']='sconce',facing?:Facing)=>{const a:HomeLight={x,y,z,color:colorHex,baseIntensity,distance,phase:x*.7+z*.5,kind,facing};lights.push(a);return a;};
 const sprite=(p:THREE.Object3D,kind:ObjectArt,x:number,y:number,z:number,h:number)=>{
  const o=art?.objects[kind];if(!o){cyl(p,pot,h*.22,h*.3,h,x,y+h*.5,z,8);return;}
  const sp=new THREE.Sprite(o.material);sp.center.set(.5,0);sp.position.set(x,y,z);sp.scale.set(h*o.aspect,h,1);p.add(sp);
 };
 const flame=(p:THREE.Object3D,x:number,y:number,z:number,w:number,h:number)=>{
  const s=createFlame();if(s){s.position.set(x,y,z);s.scale.set(w,h,1);p.add(s);}else{const o=mesh(p,new THREE.ConeGeometry(w*.28,h*.7,6),ember,x,y+h*.32,z);o.rotation.z=.12;}
 };
 const ring=(p:THREE.Object3D,mat:THREE.Material,r:number,t:number,x:number,y:number,z:number)=>mesh(p,new THREE.TorusGeometry(r,t,5,12),mat,x,y,z);
 const path=(p:THREE.Object3D,mat:THREE.Material,pts:THREE.Vector3[],r:number)=>{for(let i=1;i<pts.length;i++)line(p,mat,pts[i-1],pts[i],r);};
 // Shared pointed profiles drive BOTH the physical aperture and its joinery.
 type Profile={x:number;half:number;sill:number;spring:number;top:number};
 const north:Profile[]=[-.47,.47].map(x=>({x,half:.40,sill:.95,spring:2.56,top:3.22}));
 const south:Profile[]=[{x:0,half:.57,sill:.99,spring:2.05,top:2.57}];
 const tall:Profile={x:0,half:1.10,sill:.98,spring:2.95,top:4.42};
 // Above the panelling and the heads of those who sit under it.
 const high:Profile={x:0,half:.86,sill:1.95,spring:3.15,top:4.42};
 const outline=(p:Profile):THREE.Vector2[]=>{
  const pts=[new THREE.Vector2(p.x-p.half,p.sill),new THREE.Vector2(p.x+p.half,p.sill)];
  for(let i=0;i<=24;i++){let t=1-i/12;pts.push(new THREE.Vector2(p.x+t*p.half,p.spring+(p.top-p.spring)*(1-Math.abs(t))**.61));}
  return pts;
 };
 const shapeOf=(pts:THREE.Vector2[])=>new THREE.Shape(pts);
 const glass=new THREE.MeshBasicMaterial({color:0xb0c3cc,transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});extra.push(glass);
 const snowMat=new THREE.MeshBasicMaterial({color:0xcfdbe8,toneMapped:false});extra.push(snowMat);
 const glow=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,toneMapped:false,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});extra.push(glow);
 const revealMat=wall.clone();revealMat.side=THREE.DoubleSide;revealMat.color.setHex(0xbab9ad);extra.push(revealMat);
 const windowWall=(p:THREE.Group,profiles:Profile[],others:THREE.Vector2[][]=[])=>{
  const outer=new THREE.Shape([new THREE.Vector2(-1.5,0),new THREE.Vector2(1.5,0),new THREE.Vector2(1.5,5.55),new THREE.Vector2(-1.5,5.55)]);
  for(const pts of [...profiles.map(outline),...others]){
   outer.holes.push(new THREE.Path([...pts].reverse()));
   // Solid masonry reveal from the interior wall to the outside, not an inset blue panel.
   for(let j=0;j<pts.length;j++){
    const a=pts[j],b=pts[(j+1)%pts.length],len=a.distanceTo(b);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([a.x,a.y,0,b.x,b.y,0,b.x,b.y,-.46,a.x,a.y,0,b.x,b.y,-.46,a.x,a.y,-.46],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,len,0,len,.46,0,0,len,.46,0,.46],2));geo.computeVertexNormals();
    mesh(p,geo,revealMat);
   }
  }
  const geo=new THREE.ShapeGeometry(outer);const uv=geo.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+1.5)/3*1.22,uv.getY(i)/5.55*2.1);
  mesh(p,geo,wall);
 };
 const stoneSill=(p:THREE.Object3D,w:number,y:number)=>{
  const o=box(p,wall,w,.14,.62,0,y,-.035);
  const pos=o.geometry.attributes.position,normal=o.geometry.attributes.normal,uv=o.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const u=Math.abs(normal.getX(i))>.5?z:x;
   const v=Math.abs(normal.getY(i))>.5?z:y;
   uv.setXY(i,u*.9+.33,v*.9+.48);
  }
  return o;
 };
 const joinery=(p:THREE.Object3D,profile:Profile,frameMat:THREE.Material,z:number,frameRadius=.042,leaded=true)=>{
  const pts=outline(profile);
  path(p,frameMat,[...pts,pts[0]].map(q=>v(q.x,q.y,z)),frameRadius);
  if(leaded)leading(p,pts,profile.x,profile.sill,profile.top,z);
 };
 // Leaded diamonds and the glass in any convex opening.
 const leading=(p:THREE.Object3D,pts:THREE.Vector2[],x0:number,y0:number,y1:number,z:number)=>{
  mesh(p,new THREE.ShapeGeometry(shapeOf(pts)),glass,0,0,z);
  // Cut each diagonal to the actual polygon, preventing traces across the arch or jamb.
  for(const slope of [-.85,.85])for(let offset=y0-1;offset<y1+1;offset+=.35){
   const crossings:THREE.Vector2[]=[];
   for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],da=a.y-slope*(a.x-x0)-offset,db=b.y-slope*(b.x-x0)-offset;
    if(da*db<0){const t=da/(da-db);crossings.push(a.clone().lerp(b,t));}
   }
   if(crossings.length===2)line(p,iron,v(crossings[0].x,crossings[0].y,z+.015),v(crossings[1].x,crossings[1].y,z+.015),.013,5);
  }
 };
 // The Cella's round window: the opening, on its wall
 const ROSE={y:2.50,r:1.06};
 const circle=(r:number,n=48)=>Array.from({length:n},(_,i)=>{const a=i*Math.PI*2/n;return new THREE.Vector2(Math.cos(a)*r,ROSE.y+Math.sin(a)*r);});
 // Bay wall surfaces and masonry are tied to the real walkable tile map.
 const open=(x:number,y:number)=>map.tiles[y]?.[x]?.kind!==undefined&&map.tiles[y][x].kind!=='wall';
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(open(x,y)){
  const cx=x*CELL_SIZE+1.5,cz=y*CELL_SIZE+1.5;
  const mask=(!open(x,y-1)?1:0)|(!open(x,y+1)?2:0)|(!open(x-1,y)?4:0)|(!open(x+1,y)?8:0);
  mesh(stat,gothicFloorAO(mask,3),floor,cx,0,cz);
  for(const [dx,dz,rot] of [[0,-1,0],[1,0,-Math.PI/2],[0,1,Math.PI],[-1,0,Math.PI/2]]){
   if(!open(x+dx,y+dz)){
    // The hearth module builds this entire north wall segment, including the opening.
    if(x===3&&y===1&&dz===-1)continue;
    const a=group(stat,cx+dx*1.5,0,cz+dz*1.5,rot);
    const rose=x===CELLA_ROSE.x&&y===CELLA_ROSE.y&&dx===-1;
    const profiles=inCella(x)?(x===CELLA_WINDOW.x&&y===CELLA_WINDOW.y&&dz===1?north:null):x===2&&y===1&&dz===-1?north:x===5&&y===5&&dz===1?south:dz===1&&map.tiles[y][x].wallFacility?.facility==='trough'?[tall]:x>=WING.x0?dx===1&&x===WING.x0+3&&y%2===0?[high]:null:x>=REFECTORY_X&&(dz===1||dx===1&&map.tiles[y][x].facility!=='pulpit')?[high]:null;
    if(rose)windowWall(a,[],[circle(ROSE.r)]);
    else if(profiles)windowWall(a,profiles);
    else {const q=mesh(a,gothicWallAO(3,5.55),wall,0,2.775,0);
     const uv=q.geometry.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.22,uv.getY(i)*2.1);
     box(a,trim,3,.065,.09,0,2.98,.045);
    }
    box(a,trim,3,.18,.16,0,.12,.08);
   }
  }
  if(map.tiles[y][x].chalkMark){box(stat,linen,.40,.012,.08,cx,.013,cz);}
 }
 // Masonry segmented ribs follow the original renderer's vault height function.
 const archSegments=(pts:THREE.Vector3[],width=.19,depth=.24)=>{
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],d=b.clone().sub(a),center=a.clone().add(b).multiplyScalar(.5);
   const q=box(stat,carved,width,d.length()*.975,depth,center.x,center.y,center.z);
   q.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());
   const spine=box(stat,trim,width*.51,d.length()*1.012,depth*1.14,center.x,center.y-.095,center.z);
   spine.quaternion.copy(q.quaternion);
   const groove=box(stat,trim,width*.17,d.length()*.97,depth*1.25,center.x,center.y-.13,center.z);
   groove.quaternion.copy(q.quaternion);
  }
 };
 const pillar=(x:number,z:number,slim=1)=>{
  const p=group(stat,x,0,z);p.scale.set(slim,1,slim);
  plane(p,shadowMat,1.52,1.52,0,.009,0,-Math.PI/2);
  box(p,trim,.91,.16,.91,0,.08,0);cyl(p,carved,.48,.56,.18,0,.25,0,8);
  cyl(p,trim,.36,.48,.24,0,.44,0,8);cyl(p,carved,.32,.36,2.24,0,1.66,0,12);
  for(let n=0;n<6;n++){
   const a=n*Math.PI/3,px=Math.cos(a)*.32,pz=Math.sin(a)*.32;
   cyl(p,carved,.103,.12,2.22,px,1.66,pz,8);cyl(p,trim,.15,.13,.14,px,.57,pz,8);cyl(p,trim,.16,.11,.21,px,2.80,pz,8);
  }
  cyl(p,trim,.44,.32,.18,0,2.87,0,8);cyl(p,carved,.52,.39,.19,0,3.015,0,8);box(p,carved,.99,.12,.99,0,3.15,0);
  for(let n=0;n<8;n++){const a=n*Math.PI/4;const o=mesh(p,new THREE.OctahedronGeometry(.15),trim,.42*Math.cos(a),2.98,.42*Math.sin(a));o.scale.set(1,1.2,1);}
 };
 const seen=new Set<string>();
 const addPillar=(x:number,z:number)=>{const k=x+':'+z;if(!seen.has(k)){seen.add(k);pillar(x,z);}};
 const bay=(x1:number,x2:number,z1:number,z2:number)=>{
  const cx=(x1+x2)/2,cz=(z1+z2)/2,w=x2-x1,d=z2-z1;
  const g=createGothicGroinVaultGeometry(1,H,R,22);g.scale(w,1,d);
  const pos=g.getAttribute('position');for(let i=0;i<pos.count;i++)pos.setY(i,elevation(pos.getX(i)*2/w,pos.getZ(i)*2/d));g.computeVertexNormals();
  const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/2.5,uv.getY(i)*d/2.5);
  gothicVaultAO(g,w,d,.58);mesh(stat,g,vault,cx,0,cz);
  for(let s of [-1,1]){
   const pts=Array.from({length:25},(_,i)=>{const u=i/12-1;return v(cx+u*w*.5,elevation(u,u*s)-.12,cz+u*s*d*.5);});
   archSegments(pts,.22,.24);
  }
  // Transverse profiles separate adjacent nave bays.
  for(const axis of ['x','z'])for(const sign of [-1,1]){
   const key=axis==='x'?'x'+cx+':'+(cz+sign*d/2):'z'+(cx+sign*w/2)+':'+cz;
   if(seen.has(key))continue;seen.add(key);
   const pts=Array.from({length:19},(_,i)=>{const u=i/9-1;return axis==='x'?v(cx+u*w/2,elevation(u,sign)-.12,cz+sign*d/2):v(cx+sign*w/2,elevation(sign,u)-.12,cz+u*d/2);});
   archSegments(pts,.27,.25);
  }
  const boss=group(stat,cx,H+R*1.06-.22,cz);cyl(boss,carved,.32,.24,.23,0,0,0,10);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const o=mesh(boss,new THREE.OctahedronGeometry(.12),trim,Math.cos(a)*.19,-.12,Math.sin(a)*.19);o.scale.y=.7;}
  cyl(boss,carved,.10,.13,.15,0,-.18,0,8);
 };
 for(const start of [3,21]){
  const xs=[start,start+3,start+12,start+15],zs=[3,9,15,18];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)bay(xs[i],xs[i+1],zs[j],zs[j+1]);
  for(const x of xs)for(const z of zs){
   if((x===18||x===21||x===36&&open(12,3))&&z===9)continue; // clear shared doorway
   addPillar(x,z);
  }
 }
 const refectory=open(REFECTORY_X,2);
 bay(18,21,9,12);bay(9,12,18,21);
 // Two more doors out: to the north wing between the rooms, and from the corridor to the arboretum
 const northDoor=map.tiles[2]?.[6]?.kind==='monastery_down',westDoor=map.tiles[8]?.[6]?.kind==='monastery_down';
 if(northDoor)bay(18,21,6,9);if(westDoor)bay(18,21,24,27);
 if(refectory){
  bay(36,39,9,12);bay(36,39,21,24);
  const xs=[39,45,51],zs=[3,9,15,21,27];
  for(let i=0;i<2;i++)for(let j=0;j<4;j++)bay(xs[i],xs[i+1],zs[j],zs[j+1]);
  for(const z of zs.slice(1,4))pillar(45,z,.68); // one row of columns down the middle, between the tiles
 }
 // The north wing: a long hall, its doors to the scrub and down to the kitchen
 const wing=open(WING.x0+1,5),A=WING.x0*CELL_SIZE;
 if(wing){for(const z of [3,12,21])bay(A+3,A+12,z,z+9);bay(A,A+3,15,18);bay(A+9,A+12,30,33);}
 // The Cella: one vault over the whole room, a small one over each of its two door squares
 const cella=open(CELLA_WINDOW.x,CELLA_WINDOW.y),C0=(CELLA.x0+1)*CELL_SIZE,C1=CELLA.x1*CELL_SIZE;
 if(cella){bay(C0,C1,3,18);bay(C1,C1+3,6,9);bay(0,3,6,9);}
 // Pointed relief and door frame (profile face forward).
 const pointed=(p:THREE.Object3D,mat:THREE.Material,x:number,base:number,z:number,w:number,h:number,r:number)=>{
  const pts=Array.from({length:21},(_,i)=>{const u=i/10-1;return v(x+u*w*.5,base+h*(1-Math.abs(u))**.64,z);});path(p,mat,pts,r);
  line(p,mat,v(x-w/2,.22,z),pts[0],r);line(p,mat,v(x+w/2,.22,z),pts[20],r);
 };
 for(const [xx,zz,yaw] of [[18.03,10.5,-1],[20.97,10.5,1],...(refectory?[[36.03,10.5,-1],[38.97,10.5,1],[36.03,22.5,-1],[38.97,22.5,1]]:[]),...(wing?[[A+2.97,16.5,1]]:[]),...(cella?[[2.97,7.5,1],[C1+.03,7.5,-1]]:[])]){
  const p=group(stat,xx,0,zz,yaw*Math.PI/2);
  pointed(p,carved,0,2.6,.02,2.62,1.18,.13);
  for(const k of [-1,1]){box(p,trim,.40,.24,.36,k*1.27,.12,.02);cyl(p,carved,.13,.16,2.52,k*1.31,1.5,.04,8);}
 }
 for(const [dx,dz,yaw] of [[10.5,20.98,Math.PI],...(northDoor?[[19.5,6.02,0]]:[]),...(westDoor?[[18.02,25.5,Math.PI/2]]:[]),...(wing?[[A+.02,16.5,Math.PI/2],[A+10.5,32.98,Math.PI]]:[]),...(cella?[[.02,7.5,Math.PI/2],[C1+2.98,7.5,-Math.PI/2]]:[])]){const door=group(stat,dx,0,dz,yaw);box(door,darkWood,2.7,3.4,.15,0,1.7,.06);for(let i=0;i<7;i++)box(door,oak,.365,3.25,.13,(i-3)*.37,1.69,.13);
 for(const yy of [.65,2.35])box(door,iron,2.55,.105,.10,0,yy,.22);ring(door,iron,.135,.035,.92,1.32,.26);pointed(door,carved,0,2.65,.24,2.8,1.1,.13);}
 if(westDoor){const p=group(stat,20.97,0,25.5,Math.PI/2);pointed(p,carved,0,2.6,.02,2.62,1.18,.13);for(const k of [-1,1]){box(p,trim,.40,.24,.36,k*1.27,.12,.02);cyl(p,carved,.13,.16,2.52,k*1.31,1.5,.04,8);}}
 const station=(x:number,z:number,yaw=0)=>group(stat,x,0,z,yaw);
 // The original geometry factories still build their exact meshes; only their anchor changes.
 const layout=map.cellaLayout;
 // What the list of the Cella hides (cellaFeatures.ts) is built into a group nobody draws, and casts no light.
 const hidden=map.cellaHidden,unseen=new THREE.Group();
 const into=(shown:boolean,parent:THREE.Group)=>shown?parent:unseen;
 const cellaStation=(id:CellaWallId)=>{const [x,y,z]=cellaAnchor(layout,id);const q=group(into(wallShown(hidden,id),stat),x,y,z,cellaWallYaw(layout,id));q.userData.cellaAsset=id;return q;};
 const cellaLight=(id:CellaWallId,x:number,y:number,z:number,hex:number,intensity:number,distance:number)=>{if(!wallShown(hidden,id))return undefined;const [px,py,pz]=cellaPoint(layout,id,[x,y,z]);return light(px,py,pz,hex,intensity,distance);};
 // Fixed wall sconces, real world point lights and separate ember sprites.
 const sconce=(p:THREE.Group,px:number,py:number,pz:number)=>{
  box(p,iron,.22,.51,.10,px,py-.25,pz);line(p,iron,v(px,py-.36,pz),v(px,py-.11,pz+.30),.05);
  cyl(p,copper,.21,.10,.16,px,py,pz+.30);flame(p,px,py+.08,pz+.30,.34,.55);
  const world=p.localToWorld(v(px,py+.22,pz+.40));light(world.x,world.y,world.z,0xffc28c,7,10);
 };
 const shelf=(p:THREE.Object3D,x:number,y:number,z:number,w:number)=>{
  box(p,oak,w,.14,.53,x,y,z+.25);for(const n of [-1,1]){box(p,trim,.12,.35,.32,x+n*w*.37,y-.20,z+.14);line(p,oak,v(x+n*w*.37,y-.34,z),v(x+n*w*.37,y-.07,z+.43),.055);}
 };
 const table=(p:THREE.Object3D,w=2,d=.7,h=.94)=>{
  plane(p,shadowMat,w+1,d+1,0,.008,0,-Math.PI/2);box(p,oak,w,.15,d,0,h,0);for(const x of [-w*.40,w*.40])for(const z of [-d*.37,d*.37])box(p,oak,.14,h,.14,x,h*.45,z);
  box(p,trim,w*.8,.10,.10,0,.35,0);
 };
 const barrel=(p:THREE.Object3D,x:number,z:number,sz=.65)=>{
  cyl(p,oak,sz*.39,sz*.35,sz,x,sz/2,z,12);for(const y of [.12,.78])cyl(p,iron,sz*.405,sz*.403,.055,x,sz*y,z,12);
 };
 // FOCULUS MAIOR — built into the north wall, not in front of it. The original
 // fixture square, vault, pillars, shutters and interaction remain untouched.
 const fh=FOCULUS_HEARTH;
 const hearth=createFoculusHearth({wall,carved,trim,soot:sootedWall,relief});stat.add(hearth);
 const fire=group(dyn,fh.x,0,fh.wallZ);fire.name='foculus-maior-fire';
 // The fuel and flame are in the real recess, behind the arch of the portal.
 for(let i=0;i<7;i++){
  const o=cyl(hearth,coalBark,.058,.068,.59+(i%3)*.10,(i-3)*.19,.15,-.43+(i%2)*.24,7);o.rotation.z=Math.PI/2+(i%3-1)*.18;o.rotation.y=i%2?.15:-.18;
  const c=mesh(hearth,new THREE.DodecahedronGeometry(.075+(i%3)*.012),coal,(i-3)*.20,.135,-.15);c.scale.y=.48;
 }
 for(let i=0;i<10;i++)box(fire,ember,.095,.032,.075,(i-4.5)*.135,.112,-.32+(i%3)*.09);
 for(let i=0;i<5;i++)flame(fire,(i-2)*.25,.17+(i%2)*.03,-.33+(i%2)*.16,.54+(i%3)*.12,.59+(2-Math.abs(i-2))*.25);
 const hearthLight=light(fh.x,.94,fh.wallZ+.41,0xffbf7c,17,14);
 // The candle still follows the saved candle state. It sits on the stone cornice,
 // in front of (not within) the blind tracery. The ash sweep remains a game action.
 const candleHolderX=fh.x-1.10,candleHolderZ=fh.wallZ+.40;
 cyl(hearth,copper,.10,.063,.045,-1.10,2.207,.40);
 cyl(hearth,wax,.041,.046,.255,-1.10,2.356,.40);
 const candle=group(dyn,candleHolderX,2.49,candleHolderZ);flame(candle,0,0,0,.105,.18);
 const candleLight=light(candleHolderX,2.58,candleHolderZ,0xffc28a,2.1,5);
 // The approved forged GLB is part of the ordinary monastery art pass; before
 // that pass (or if the file is absent), the fitted, four-tool fallback remains.
 const tools=art?.hearthTools?art.hearthTools.clone(true):createHearthToolFallback(iron,oak);
 tools.name='foculus-maior-utensilia';tools.position.set(fh.tools.x,0,fh.tools.z);
 if(art?.hearthTools)tools.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry=o.geometry.clone();});
 stat.add(tools);
 // North bifora: real openings, stone tracery and independent original shutters.
 const win=station(7.5,3);
 for(const p of north){joinery(win,p,carved,.025,.068,false);joinery(win,p,darkWood,-.27,.028);}
 box(win,carved,.115,1.65,.40,0,1.78,-.08);
 stoneSill(win,2.09,.87);
 const shutters=[group(dyn,6.53,0,3.22),group(dyn,8.47,0,3.22)];
 shutters.forEach((s,i)=>{const sign=i?-1:1;box(s,oak,.94,2.28,.075,sign*.47,2.08,0);for(const yy of [1.22,2.74])box(s,iron,.88,.072,.10,sign*.47,yy,.06);});
 const winLight=light(7.5,2.35,4.1,0x9bb4ce,4.8,10,'moon','N');
 // South single casement: pivot = one hinge, no change to the tile's collision.
 const gardenWin=station(16.5,18,Math.PI),p=south[0];
 joinery(gardenWin,p,carved,.02,.088,false);
 stoneSill(gardenWin,1.48,.91);
 const southPivot=group(dyn,16.5+.57,0,17.90,Math.PI);
 joinery(southPivot,{...p,x:.57},oak,0,.043,true);
 for(const yy of [1.18,2.01])box(southPivot,iron,.16,.10,.10,.02,yy,.02);
 ring(southPivot,iron,.040,.011,1.05,1.73,.065);
 const gardenLight=light(16.5,2.18,16.9,0x9ebdce,4.5,8,'moon','S');
 // Drying beams, pottery, baskets, reading bench, tea and incense.
 const dry=station(4.5,3.07);box(dry,oak,2.42,.12,.21,0,2.55,.52);
 for(let i=0;i<4;i++)sprite(dry,i===2?'garlic':'herbs',(i-1.5)*.55,1.48+(i%2)*.13,.53,.90);
 const dt=group(dry,0,0,.58);table(dt,2.15,.60,.83);sprite(dt,'jug',-.60,.91,.02,.56);sprite(dt,'herbs',.43,.89,.05,.35);
 const tea=station(13.5,3.66);table(tea,2.07,.83,.95);box(tea,linen,.89,.025,.66,.32,1.04,.02);
 sprite(tea,'kettle',-.37,1.04,.03,.69);sprite(tea,'pitcher',.55,1.04,-.09,.49);cyl(tea,pot,.12,.093,.18,.06,1.14,.27);ring(tea,copper,.055,.022,.18,1.15,.27);
 const shelves=station(16.5,3.05);shelf(shelves,0,2.43,0,2.36);shelf(shelves,0,1.48,0,2.36);
 sprite(shelves,'jug',-.72,2.50,.34,.73);sprite(shelves,'pitcher',.29,2.50,.35,.62);sprite(shelves,'bread',-.45,1.55,.36,.66);sprite(shelves,'jug',.72,1.55,.36,.53);sprite(shelves,'logs',-.38,.01,.58,.90);barrel(shelves,.70,.66,.70);
 const bench=station(3.43,13.50,Math.PI/2);box(bench,oak,2.55,.14,.65,0,.55,.31);box(bench,oak,2.55,.77,.13,0,1.04,.03);for(let i=0;i<5;i++)pointed(bench,trim,-.96+i*.48,.98,.12,.36,.28,.033);
 for(const n of [-1,1])box(bench,oak,.28,.52,.63,n*1.0,.26,.30);box(bench,linen,.66,.06,.65,.65,.65,.31);box(bench,linen,.64,.31,.05,.65,.49,.64);sprite(bench,'logs',-.96,0,.91,.68);
 const incense=station(17.65,13.5,-Math.PI/2);const incTable=group(incense,0,0,.52);table(incTable,1.35,.67,1);
 box(incTable,linen,1.12,.04,.57,0,1.10,0);sprite(incTable,'censer',0,1.12,.10,.82);sprite(incTable,'jug',-.44,1.12,.00,.35);
 const incenseMist=group(dyn,17.00,1.95,13.5);const mistTex=createSoftMistTexture();if(mistTex)textures.push(mistTex);
 const smokeMat=new THREE.SpriteMaterial({map:mistTex,color:0xb6b8bf,transparent:true,opacity:.22,depthWrite:false});extra.push(smokeMat);
 for(let i=0;i<4;i++){const s=new THREE.Sprite(smokeMat);s.position.set(0,i*.16,0);s.scale.set(.36+i*.1,.38+i*.12,1);incenseMist.add(s);}
 const gossip=station(3.72,16.5,Math.PI/2);table(gossip,1.55,.77,.83);box(gossip,linen,.63,.03,.42,-.19,.92,0);for(let i=0;i<4;i++)box(gossip,darkWood,.39,.007,.012,-.19,.941,-.15+i*.08);sprite(gossip,'pitcher',.54,.92,.01,.38);
 // COQUINA: separate source-derived stations, no geometry over walking cells.
 const oven=station(22.5,3.08);
 box(oven,wall,2.46,2.12,1.52,0,1.06,.78);box(oven,soot,1.48,1.16,.06,0,.96,1.55);pointed(oven,carved,0,1.22,1.61,1.68,.64,.13);
 const hood=mesh(oven,new THREE.CylinderGeometry(.63,1.58,1.10,4,1,false,Math.PI/4),wall,0,2.65,.66);hood.scale.z=.66;
 box(oven,wall,.74,1.39,.86,0,3.7,.39);box(oven,carved,2.67,.17,1.73,0,2.16,.78);box(oven,trim,2.59,.23,1.71,0,.17,.81);
 for(let i=0;i<4;i++)flame(oven,(i-1.5)*.35,.44,1.60,.54,.67+(i%2)*.17);
 light(22.5,1.17,4.88,0xffbb7a,12,12);
 // Cauldron over stone-lined hearth; broad smoke hood behind.
 const kitchenWall=station(28.5,3.08);
 box(kitchenWall,oak,3.97,.11,.14,0,2.48,.13);
 for(let i=0;i<3;i++){sprite(kitchenWall,i===1?'garlic':'herbs',(i-1)*.53-1.10,1.54,.18,.81);}
 for(let i=0;i<3;i++){let x=.78+i*.49;line(kitchenWall,iron,v(x,1.75,.22),v(x,2.46,.22),.022);mesh(kitchenWall,new THREE.SphereGeometry(.15+i*.02,10,7),copper,x,1.62,.24).scale.set(1,1,.25);}
 const cook=station(28.5,3.56);plane(cook,shadowMat,3.0,2.70,0,.01,.65,-Math.PI/2);cyl(cook,soot,.93,1.02,.16,0,.08,.65,12);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;const o=box(cook,wall,.43,.22,.36,Math.cos(a)*.80,.24,.65+Math.sin(a)*.80);o.rotation.y=-a;}
 for(let i=0;i<4;i++){const o=cyl(cook,coal,.07,.09,1.07,0,.24,.65,6);o.rotation.set(0,i*Math.PI/3,Math.PI/2);}
 for(let i=0;i<4;i++)flame(cook,(i-1.5)*.24,.25,.68,.44,.66);
 for(let i=0;i<3;i++){const a=i*2*Math.PI/3+.40;line(cook,iron,v(Math.cos(a)*.91,.16,.65+Math.sin(a)*.91),v(0,2.65,.65),.064);}
 const bowlPts=[[0,0],[.32,.02],[.49,.18],[.57,.44],[.55,.66],[.59,.71],[.52,.71],[.48,.58],[.40,.23],[0,.15]].map(([x,y])=>new THREE.Vector2(x,y));
 mesh(cook,new THREE.LatheGeometry(bowlPts,16),iron,0,.70,.65);cyl(cook,soot,.46,.46,.025,0,1.29,.65,16);
 line(cook,iron,v(0,2.65,.65),v(0,1.78,.65),.032);const handle=ring(cook,iron,.52,.045,0,1.40,.65);handle.scale.y=.72;
 light(28.5,1.0,4.34,0xffbd80,12,12);
 // Wood smoke chamber. Side shelves display cheesemaking and provisions.
 const smoker=station(34.5,3.14);
 box(smoker,wall,2.25,2.73,1.42,0,1.37,.72);box(smoker,oak,1.74,2.11,.16,0,1.43,1.53);
 for(let i=0;i<7;i++)box(smoker,iron,1.42,.092,.10,0,1.06+i*.22,1.65);for(const n of [-1,1])box(smoker,trim,.13,2.23,.13,n*.89,1.44,1.66);
 ring(smoker,iron,.10,.031,.61,1.52,1.74);box(smoker,wall,.78,1.49,.72,0,3.45,.50);box(smoker,carved,2.44,.18,1.59,0,2.78,.76);
 const cheese=station(21.05,13.5,Math.PI/2);for(let j=0;j<3;j++){const y=.70+j*.74;shelf(cheese,0,y,0,2.36);for(let i=0;i<3;i++)sprite(cheese,'cheese',(i-1)*.76,y+.08,.40,.50);}
 const pantry=station(35.30,13.5,-Math.PI/2);table(pantry,2.46,1.02,.94);box(pantry,linen,1.03,.03,.79,.38,1.035,.04);
 sprite(pantry,'bread',-.67,1.04,.03,.73);sprite(pantry,'garlic',.45,1.04,.16,.50);sprite(pantry,'jug',.94,1.04,-.08,.57);barrel(pantry,.65,.81,.56);
 const lord=station(31.5,17.16,Math.PI);table(lord,2.3,.96,.96);cyl(lord,carved,.35,.24,.31,-.55,1.20,.03);const pestle=cyl(lord,oak,.085,.115,.56,-.44,1.59,.03);pestle.rotation.z=-.42;
 sprite(lord,'pitcher',.58,1.05,.12,.52);box(lord,darkWood,.60,.065,.37,.12,1.05,-.10);
 for(const n of [-1,1]){line(lord,iron,v(n*.91,1.00,-.30),v(n*.91,1.66,-.30),.033);line(lord,iron,v(n*.91,1.66,-.30),v(n*.91,1.58,.30),.03);}
 line(lord,iron,v(-1.1,1.66,-.12),v(1.05,1.66,-.12),.04);
 // Additional kitchen workbench with copper cookware and Foculus perimeter book/wood details.
 const pots=station(25.5,3.1);shelf(pots,0,2.14,0,2.1);
 sprite(pots,'kettle',-.56,2.22,.35,.58);sprite(pots,'jug',.47,2.22,.35,.56);
 for(let i=0;i<3;i++){const x=(i-1)*.58;mesh(pots,new THREE.SphereGeometry(.20+.035*i,10,7),copper,x,1.48,.38).scale.set(1,1,.28);line(pots,iron,v(x,1.65,.38),v(x,1.99,.38),.025);}
 const bk=station(33.18,3.12);sprite(bk,'logs',0,.01,.59,.65);
 // HIBERNACULUM — corridor to the refectory: five tall south windows, an oak trough under each.
 const troughs:{sprites:THREE.Sprite[];shown:string}[]=[],corridorLights:{light:HomeLight;base:number}[]=[];
 const plantMats=new Map<string,THREE.SpriteMaterial>();
 const plantMat=(name:string)=>{
  let q=plantMats.get(name);
  if(!q){const a=art?.garden[name];q=new THREE.SpriteMaterial({map:a?.map??null,alphaTest:.5,color:a?0xc6c7b4:0x535e35});plantMats.set(name,q);extra.push(q);}
  return q;
 };
 if(open(TROUGH_FIRST_X,TROUGH_Y)){
  const firstLight=lights.length;
  const x0=TROUGH_FIRST_X*CELL_SIZE,x1=x0+TROUGH_COUNT*CELL_SIZE,zN=(TROUGH_Y-1)*CELL_SIZE,zS=(TROUGH_Y+1)*CELL_SIZE;
  const frame=(z:number,yaw:number)=>{
   const p=group(stat,25.5,0,z,yaw);pointed(p,carved,0,2.6,.02,2.62,1.18,.13);
   for(const k of [-1,1]){box(p,trim,.40,.24,.36,k*1.27,.12,.02);cyl(p,carved,.13,.16,2.52,k*1.31,1.5,.04,8);}
  };
  bay(24,27,18,21);frame(18.03,Math.PI);frame(20.97,0);
  for(let i=0;i<TROUGH_COUNT;i++)bay(x0+i*3,x0+i*3+3,zN,zS);
  // Slim wall shafts instead of the nave pillars, so that the corridor stays clear.
  for(let i=0;i<=TROUGH_COUNT;i++)for(const s of [1,-1]){
   const x=x0+i*3+(i===0?.10:i===TROUGH_COUNT?-.10:0);
   if(s===1&&(x===24||x===27||i===TROUGH_COUNT&&refectory))continue; // the doorways
   const z=(s===1?zN:zS)+s*.12;
   box(stat,trim,.46,.30,.40,x,.15,z);cyl(stat,carved,.12,.13,2.6,x,1.6,z,10);cyl(stat,trim,.20,.13,.20,x,2.95,z,8);box(stat,carved,.46,.12,.40,x,3.09,z);
  }
  const soil=color(0x33261c);
  // Window light lying on the floor, fading into the corridor.
  const glowG=new THREE.PlaneGeometry(1,1,1,8),glowC:number[]=[];
  for(let i=0;i<glowG.attributes.position.count;i++){const t=glowG.attributes.position.getY(i)+.5,k=Math.pow(1-t,1.4)*Math.min(1,t*9+.25);glowC.push(.095*k,.128*k,.171*k);}
  glowG.setAttribute('color',new THREE.Float32BufferAttribute(glowC,3));
  for(let i=0;i<TROUGH_COUNT;i++){
   const cx=x0+i*3+1.5,w=group(stat,cx,0,zS,Math.PI);
   joinery(w,tall,carved,.03,.10,false);joinery(w,tall,darkWood,-.24,.028,true);
   // Mullion, two lancets and a quatrefoil above them.
   box(w,carved,.13,2.10,.24,0,2.02,-.08);
   for(const s of [-1,1])path(w,carved,outline({x:s*.545,half:.48,sill:1.02,spring:2.80,top:3.52}).map(q=>v(q.x,q.y,-.06)),.045);
   ring(w,carved,.30,.05,0,3.72,-.06);
   for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;ring(w,carved,.125,.026,Math.cos(a)*.13,3.72+Math.sin(a)*.13,-.05);}
   for(const y of [1.65,2.3])box(w,iron,2.12,.035,.035,0,y,-.20);
   stoneSill(w,2.46,.94);if(snow)box(w,snowMat,2.1,.05,.16,0,1.02,-.41);
   // Oak trough on stone feet; it hangs over no walking path, see wallFacility.
   const t=group(w,0,0,.36);plane(t,shadowMat,2.9,1.3,0,.010,.05,-Math.PI/2);
   for(const s of [-1,1]){box(t,wall,.30,.24,.46,s*.86,.12,0);box(t,oak,.07,.42,.50,s*1.15,.45,0);box(t,iron,.07,.44,.58,s*.72,.45,0);box(t,oak,2.36,.42,.07,0,.45,s*.25);}
   box(t,trim,2.44,.05,.09,0,.67,.26);box(t,soil,2.24,.05,.46,0,.62,0);
   const bed=group(dyn,cx,0,zS,Math.PI),sprites:THREE.Sprite[]=[];
   for(let k=0;k<6;k++){
    const q=new THREE.Sprite(plantMat('sprout'));q.center.set(.5,0);q.visible=false;
    q.position.set((k-2.5)*.37,.63,.36+(k%2?.10:-.09));bed.add(q);sprites.push(q);
   }
   troughs.push({sprites,shown:''});
   for(const s of [-1,1]){const o=mesh(bed,glowG,glow,s*.55,.022,2.9);o.rotation.x=Math.PI/2;o.scale.set(.86,4.3,1);}
   light(cx,2.55,zS-1,0xbcd0e6,17,11,'moon','S');
  }
  // A shelf with pots on the west wall; the other end is open to the refectory.
  const pots=station(x0+.05,zN+1.5,Math.PI/2);shelf(pots,0,1.55,0,2.2);sprite(pots,'jug',-.62,1.62,.30,.55);sprite(pots,'pitcher',.05,1.62,.30,.46);sprite(pots,'jug',.66,1.62,.30,.48);
  for(let i=0;i<3;i++)sprite(pots,'herbs',(i-1)*.62,2.15,.22,.78);
  for(const x of [x0+7.5,x0+13.5])sconce(station(x,zN+.08),0,2.18,.10);
  for(const l of lights.slice(firstLight))corridorLights.push({light:l,base:l.full=l.baseIntensity});
 }
 const tallWindow=(x:number,z:number,yaw:number)=>{
   const w=group(stat,x,0,z,yaw);
   joinery(w,high,carved,.03,.09,false);joinery(w,high,darkWood,-.24,.028,true);
   box(w,carved,.11,1.35,.22,0,2.60,-.08);
   for(const s of [-1,1])path(w,carved,outline({x:s*.42,half:.37,sill:2.0,spring:3.0,top:3.62}).map(q=>v(q.x,q.y,-.06)),.040);
   ring(w,carved,.22,.045,0,3.86,-.06);box(w,iron,1.64,.035,.035,0,2.55,-.20);stoneSill(w,1.96,1.88);
 };
 // REFECTORIUM — two aisles, tables along the walls as the brothers sit, the abbot's under the cross, a reader's pulpit.
 const hallLights:{light:HomeLight;base:number}[]=[];
 let brothers:Brothers|null=null;
 if(refectory){
  const firstLight=lights.length;
  const windows:[number,number,number][]=[];
  for(let y=1;y<=8;y++)if(map.tiles[y][16].facility!=='pulpit')windows.push([51,y*3+1.5,-Math.PI/2]);
  for(let x=13;x<=16;x++)windows.push([x*3+1.5,27,Math.PI]);
  for(const [x,z,yaw] of windows)tallWindow(x,z,yaw);
  for(const [x,z] of [[39,15],[51,9],[51,15],[51,21]]){
   const s=x===39?1:-1;box(stat,trim,.40,.30,.46,x+s*.12,.15,z);cyl(stat,carved,.12,.13,2.6,x+s*.12,1.6,z,10);cyl(stat,trim,.20,.13,.20,x+s*.12,2.95,z,8);box(stat,carved,.40,.12,.46,x+s*.12,3.09,z);
  }
  // Tables of the brothers: panelling, a bench at the wall and the table before it.
  for(const [x,z,yaw,seed] of [[39,16.5,Math.PI/2,0],[51,19.5,-Math.PI/2,3]]){
   const p=group(stat,x,0,z,yaw),len=8.7;
   box(p,oak,len,1.45,.07,0,.90,.05);box(p,trim,len+.1,.10,.16,0,1.66,.08);
   for(let i=0;i<9;i++)pointed(p,trim,-3.84+i*.96,1.02,.10,.72,.38,.026);
   box(p,oak,len,.10,.52,0,.50,.42);for(let i=0;i<5;i++)box(p,oak,.12,.46,.44,-3.9+i*1.95,.23,.42);
   const t=group(p,0,0,1.55);plane(t,shadowMat,len+1,2,0,.008,0,-Math.PI/2);
   box(t,oak,len,.12,.84,0,.88,0);box(t,trim,len-.2,.10,.10,0,.24,0);
   for(let i=0;i<4;i++){const lx=-3.7+i*2.47;box(t,oak,.16,.80,.60,lx,.42,0);box(t,trim,.26,.10,.78,lx,.05,0);}
   for(let i=0;i<9;i++){
    const lx=-3.84+i*.96,k=(i*5+seed)%4;
    cyl(t,pot,.145,.085,.085,lx,.985,-.17,10);cyl(t,soot,.115,.115,.012,lx,1.022,-.17,10);
    const spoon=box(t,oak,.035,.018,.24,lx+.23,.952,-.17);spoon.rotation.y=.2*(k-1.5);
    if(k===1)sprite(t,'bread',lx+.44,.94,.16,.36);else if(k===3)sprite(t,'jug',lx+.40,.94,.14,.42);else if(k===0)cyl(t,pot,.052,.044,.12,lx-.22,1.0,-.02,8);
   }
  }
  // The abbot's table stands on a step, with the only cloth in the hall.
  // It stands off the north wall, there is a way behind the chairs; what hangs on the wall stays on it.
  const dais=group(stat,DAIS.x,0,DAIS.z),behind=group(stat,DAIS.x,0,3);
  box(dais,wall,DAIS.width,DAIS.top,DAIS.depth,0,DAIS.top/2,DAIS.depth/2);box(dais,trim,6.1,.05,.10,0,.165,2.84);
  const head=group(dais,0,.16,1.80);box(head,oak,5.1,.12,.92,0,.90,0);
  // No leg in the middle: the abbot's knees are there
  for(const x of [-2.1,-.82,.82,2.1]){box(head,oak,.20,.84,.66,x,.42,0);box(head,trim,.32,.10,.82,x,.05,0);}
  box(head,linen,5.16,.02,.98,0,.97,0);box(head,linen,5.16,.34,.02,0,.80,.49);for(const x of [-2.58,2.58])box(head,linen,.02,.34,.98,x,.80,0);
  // His own chair is apart from the fixed furniture: he pushes it back to get up
  const great=group(dyn,DAIS.x,.16,DAIS.z+.82);great.name='abbot-chair';
  for(const x of [-SIDE_CHAIR_X,0,SIDE_CHAIR_X]){
   const big=x===0,c=big?great:group(dais,x,.16,.82);
   box(c,oak,big?1.16:.74,.10,.62,0,.50,0);for(const s of [-1,1])box(c,oak,.10,big?1.05:.50,.60,s*(big?.56:.32),big?.52:.25,0);
   box(c,oak,big?1.22:.74,big?1.95:1.25,.10,0,big?1.0:.66,-.28);if(big){pointed(c,trim,0,1.72,-.20,1.0,.42,.04);box(c,linen,.92,.09,.50,0,.58,.02);}
  }
  cyl(head,pot,.15,.09,.09,0,1.02,-.12,10);sprite(head,'pitcher',1.38,.98,.20,.52);sprite(head,'bread',-.82,.98,.10,.46);sprite(head,'cheese',-1.62,.98,.05,.46);sprite(head,'jug',1.90,.98,.02,.46);
  // His book and his staff come with his figure (monasteryFigures.ts)
  for(const s of [-1,1]){
   const x=s*1.12;cyl(head,copper,.13,.15,.035,x,1.0,-.05,10);cyl(head,copper,.035,.045,.24,x,1.13,-.05,8);cyl(head,copper,.09,.05,.05,x,1.27,-.05,8);cyl(head,wax,.035,.038,.26,x,1.42,-.05,8);flame(head,x,1.55,-.05,.12,.22);
   pointed(behind,relief,s*2.15,2.75,.06,1.05,.75,.05);
  }
  light(45,2.15,DAIS.z+2.7,0xffc890,17,11);
  // The cross hangs under the springing of the vault, right above the abbot's seat
  box(behind,copper,.11,.66,.08,0,2.75,.18);box(behind,copper,.46,.11,.08,0,2.88,.18);
  // The reader's pulpit in the east wall, three stairs lead up from the south and one may climb them.
  const desk=group(stat,PULPIT.x,0,PULPIT.z,-Math.PI/2);
  plane(desk,shadowMat,3.4,2.8,0,.009,.8,-Math.PI/2);
  box(desk,wall,1.50,1.02,1.12,-.32,.51,.57);box(desk,trim,1.62,.12,1.24,-.32,PULPIT.top-.06,.59);
  box(desk,carved,1.52,.86,.13,-.32,1.55,1.08);box(desk,carved,.13,.86,1.08,-1.02,1.55,.57);box(desk,trim,1.62,.09,.22,-.32,2.01,1.08);box(desk,trim,.22,.09,1.18,-1.02,2.01,.59);
  for(const x of [-.72,-.32,.08])pointed(desk,relief,x,1.45,1.16,.30,.34,.030);
  for(const s of PULPIT.stairs){
   const w=s.x1-s.x0,at=(s.x0+s.x1)/2,d=PULPIT.stairFar-PULPIT.stairNear,z=(PULPIT.stairFar+PULPIT.stairNear)/2;
   box(desk,wall,w,s.top-.05,d,at,(s.top-.05)/2,z);box(desk,oak,w+.02,.05,d+.03,at,s.top-.025,z);
  }
  // The board rises away from the reader, resting on the parapet, with a ledge to hold the book.
  const stand=group(desk,-.32,2.05,.96);stand.rotation.x=-.42;box(stand,oak,.86,.06,.56,0,.05,0);box(stand,oak,.86,.05,.04,0,.10,-.27);
  for(const s of [-1,1]){const leafs=box(stand,linen,.32,.045,.42,s*.165,.10,0);leafs.rotation.z=s*.10;for(let i=0;i<5;i++)box(stand,darkWood,.22,.004,.012,s*.165,.128,-.15+i*.07);}
  pointed(desk,carved,-.32,3.02,.04,1.72,1.05,.09);
  sconce(desk,-1.28,2.75,.02);
  // Bowls and jugs wait by the kitchen door.
  const ware=station(39.05,6,Math.PI/2);shelf(ware,0,1.42,0,2.5);shelf(ware,0,2.12,0,2.5);
  for(let i=0;i<5;i++)for(let k=0;k<3;k++)cyl(ware,pot,.15,.09,.07,-.92+i*.40,1.53+k*.055,.27,10);
  sprite(ware,'jug',-.70,2.19,.30,.52);sprite(ware,'pitcher',.02,2.19,.30,.46);sprite(ware,'jug',.72,2.19,.30,.48);
  for(const z of [13.5,19.5])sconce(station(39.08,z,Math.PI/2),0,2.35,.10);
  brothers=refectoryBrothers(shadowMat,great);root.add(brothers.group);
  light(49.4,2.9,16.5,0xbcd0e6,24,14,'moon','E');light(45,2.9,25.4,0xbcd0e6,24,14,'moon','S');light(49.4,2.9,5.5,0xbcd0e6,17,11,'moon','E');
  for(const l of lights.slice(firstLight))hallLights.push({light:l,base:l.full=l.baseIntensity});
 }
 // ALA SEPTENTRIONALIS: cloaks and boots, firewood, stairs to a locked door
 const wingLights:{light:HomeLight;base:number}[]=[];
 if(wing){
  const firstLight=lights.length;
  for(const y of [2,4,6,8])tallWindow(A+12,y*3+1.5,-Math.PI/2);
  for(const [x,s] of [[A+3,1],[A+12,-1]])for(const z of [12,21]){box(stat,trim,.40,.30,.46,x+s*.12,.15,z);cyl(stat,carved,.12,.13,2.6,x+s*.12,1.6,z,10);cyl(stat,trim,.20,.13,.20,x+s*.12,2.95,z,8);box(stat,carved,.40,.12,.46,x+s*.12,3.09,z);}
  {const p=group(stat,A+3.02,0,16.5,Math.PI/2);for(const k of [-1,1])box(p,trim,.40,.24,.36,k*1.27,.12,.02);}
  {const p=group(stat,A+10.5,0,29.98,Math.PI);pointed(p,carved,0,2.6,.02,2.62,1.18,.13);for(const k of [-1,1]){box(p,trim,.40,.24,.36,k*1.27,.12,.02);cyl(p,carved,.13,.16,2.52,k*1.31,1.5,.04,8);}}
  // Pegs with cloaks, a bench and a row of muddy boots
  const pegs=group(stat,A+3.04,0,7.5,Math.PI/2);box(pegs,oak,2.6,.16,.08,0,1.95,.05);
  const wool=color(0x4a4038),wool2=color(0x5d5346);
  for(let i=0;i<5;i++){const x=-1.04+i*.52;box(pegs,darkWood,.05,.05,.20,x,1.95,.16);if(i===3)continue;const w=cyl(pegs,i%2?wool:wool2,.09,.25,1.12,x,1.36,.20,7);w.scale.z=.5;const hoodie=mesh(pegs,new THREE.SphereGeometry(.13,8,6),i%2?wool:wool2,x,1.93,.20);hoodie.scale.set(1,1,.7);}
  box(pegs,oak,2.4,.08,.42,0,.46,.36);for(const x of [-1,1])box(pegs,oak,.08,.44,.36,x,.22,.36);
  for(let i=0;i<4;i++){const x=-.9+i*.6;for(const k of [-.09,.09]){box(pegs,darkWood,.11,.24,.13,x+k,.16,.72);box(pegs,darkWood,.11,.09,.26,x+k,.05,.80);}}
  {const hat=cyl(pegs,color(0x9d8550),.10,.30,.10,.52,1.98,.20,10);hat.rotation.x=.4;}
  // Split beech up to the sill
  const wood=group(stat,A+3.04,0,25.5,Math.PI/2);plane(wood,shadowMat,3.2,2,0,.01,.6,-Math.PI/2);
  for(let j=0;j<6;j++)for(let i=0;i<9-(j>4?3:0);i++){const l=cyl(wood,(i*7+j*3)%4?oak:coalBark,.12+((i*5+j)%3)*.012,.13,.86,-1.12+i*.28+(j%2)*.12,.13+j*.225,.50,6);l.rotation.x=Math.PI/2;l.rotation.y=(i*3+j)%5*.5;}
  for(const x of [-1.36,1.36])box(wood,darkWood,.10,1.6,.10,x,.8,.5);
  {const block=cyl(wood,oak,.30,.33,.52,1.02,.26,1.5,10);block.rotation.y=.4;box(wood,iron,.05,.16,.24,1.02,.60,1.5);const h=box(wood,darkWood,.05,.05,.72,1.02,.66,1.14);h.rotation.x=.3;}
  // Stairs along the north wall end at a door with a strip of light under it
  const st=group(stat,A+12,0,3.06);
  for(let i=0;i<9;i++){box(st,oak,.32,.07,1.15,-2.85+i*.31,.28+i*.27,.62);box(st,darkWood,.05,.26,1.15,-2.99+i*.31,.14+i*.27,.62);}
  {const rail=box(st,darkWood,3.5,.09,.09,-1.62,2.35,1.16);rail.rotation.z=.717;for(let i=0;i<5;i++)box(st,darkWood,.06,.92,.06,-2.8+i*.62,.80+i*.54,1.16);}
  box(st,oak,1.0,.10,1.15,-.05,2.66,.62);
  {const d=group(st,-.06,2.71,.62,-Math.PI/2);box(d,trim,1.14,1.86,.10,0,.93,0);for(let i=0;i<4;i++)box(d,oak,.23,1.68,.06,-.36+i*.24,.86,.06);for(const y of [.4,1.3])box(d,iron,.92,.06,.03,0,y,.10);ring(d,iron,.06,.016,.32,.86,.12);box(d,ember,.86,.022,.03,0,.018,.10);}
  light(A+10.9,2.95,3.9,0xffb469,1.8,4);sconce(group(stat,A+5.4,0,3.08),0,2.35,.10);
  // A lantern on the bench by the door and two wall lamps
  sconce(station(A+3.08,12.9,Math.PI/2),0,2.25,.10);sconce(station(A+3.08,20.1,Math.PI/2),0,2.25,.10);sconce(station(A+6,29.92,Math.PI),0,2.25,.10);
  barrel(station(A+11.2,27.2),0,0,.82);barrel(station(A+10.5,28.6),0,0,.66);sprite(stat,'jug',A+11.2,.83,27.2,.42);
  light(A+10.4,2.9,16.5,0xbcd0e6,17,13,'moon','E');light(A+10.4,2.9,24.5,0xbcd0e6,13,11,'moon','E');
  for(const l of lights.slice(firstLight))wingLights.push({light:l,base:l.full=l.baseIntensity});
 }
 // CELLA — the player's own room: bifora to the garden, a round window with a cross to the west
 const cellaLights:{light:HomeLight;base:number}[]=[],cellaShutters:THREE.Group[]=[];
 let stoveFire:THREE.Object3D|undefined,stoveLight:HomeLight|undefined;const stoveBasket:THREE.Object3D[]=[];
 if(cella){
  const firstLight=lights.length,wx=(x:number)=>(x+.5)*CELL_SIZE,x0=CELLA.x0;
  // Shafts in the corners, from which the ribs rise
  for(const [x,z] of [[C0+.14,3.14],[C1-.14,3.14],[C0+.14,17.86],[C1-.14,17.86]]){box(stat,trim,.46,.30,.46,x,.15,z);cyl(stat,carved,.13,.14,2.6,x,1.6,z,10);cyl(stat,trim,.21,.14,.20,x,2.95,z,8);box(stat,carved,.46,.12,.46,x,3.09,z);}
  // Bifora like the Foculus', with shutters; it looks south
  const south2=station(wx(CELLA_WINDOW.x),18,Math.PI);
  for(const q of north){joinery(south2,q,carved,.025,.068,false);joinery(south2,q,darkWood,-.27,.028);}
  box(south2,carved,.115,1.65,.40,0,1.78,-.08);stoneSill(south2,2.09,.87);
  for(const i of [0,1]){const sign=i?-1:1,q=group(dyn,wx(CELLA_WINDOW.x)+sign*.97,0,17.78,Math.PI);box(q,oak,.94,2.28,.075,sign*.47,2.08,0);for(const yy of [1.22,2.74])box(q,iron,.88,.072,.10,sign*.47,yy,.06);cellaShutters.push(q);}
  light(wx(CELLA_WINDOW.x),2.35,16.7,0x9bb4ce,5,10,'moon','S');
  // The round window: a stone ring, a cross, and a pointed arch in each quarter between its arms
  const rose=station(C0,wx(CELLA_ROSE.y),Math.PI/2),R0=ROSE.r,Y=ROSE.y;
  ring(rose,carved,R0+.02,.095,0,Y,.03);ring(rose,trim,R0+.19,.045,0,Y,.04);ring(rose,darkWood,R0,.035,0,Y,-.27);
  leading(rose,circle(R0),0,Y-R0,Y+R0,-.27);
  box(rose,carved,.12,R0*2,.30,0,Y,-.08);box(rose,carved,R0*2,.12,.30,0,Y,-.08);
  for(let k=0;k<4;k++){
   const turn=k*Math.PI/2,at=(r:number,a:number)=>v(Math.cos(a+turn)*r,Y+Math.sin(a+turn)*r,-.07);
   // two curves that leave the arms and meet in a point towards the rim
   for(const side of [0,1]){const pts=Array.from({length:11},(_,i)=>{const t=i/10,a=side?Math.PI/2-t*Math.PI/4:t*Math.PI/4,r=R0*(.50+.44*Math.pow(t,.62));return at(r,a);});path(rose,carved,pts,.046);}
   ring(rose,carved,.085,.030,at(R0*.34,Math.PI/4).x,at(R0*.34,Math.PI/4).y,-.07);
  }
  ring(rose,trim,.13,.045,0,Y,.08);
  light(C0+1.3,2.6,wx(CELLA_ROSE.y),0xd9c3a0,5,9,'moon','W');
  // Three north-wall bookcases: shared oak/leather/parchment materials, original placement.
  const leather=[color(0x5a2a22),color(0x2f3d2b),color(0x3b2f4a),color(0x6a4a28),color(0x42301f)],vellum=color(0xd8c9a0);
  const cellaBooks=createCellaBookcaseMaterials(extra,textures);
  for(const [variant,where] of CELLA_BOOKSHELVES.entries()){
   const books=cellaStation(('bookshelf'+variant) as CellaWallId);books.name='cella-bookshelf-'+where.x;
   plane(books,shadowMat,2.4,1.2,0,.009,.35,-Math.PI/2);
   books.add(createCellaBookcase(cellaBooks,variant));
   if(variant===0){sprite(books,'herbs',.55,1.78,.56,.72);sprite(books,'jug',-.45,2.56,.28,.40);}
  }
  // Writing desk: a sloping board with the Journal and the Book of Commissions, inkwell, quills and a candle
  // Same complete desk, rotated to the west wall at the arrow on the automap.
  const deskZ=wx(CELLA_DESK.y)+CELLA_DESK_ALONG_OFFSET;
  const desk=cellaStation('desk');desk.name='cella-writing-desk';desk.scale.setScalar(.82); // one stands close to it: kept low and shallow
  plane(desk,shadowMat,3.0,1.9,0,.010,.62,-Math.PI/2);
  for(const n of [-1,1]){box(desk,oak,.12,.98,.12,n*.80,.49,.20);box(desk,oak,.12,.88,.12,n*.80,.44,.86);box(desk,trim,.08,.08,.62,n*.80,.22,.53);}
  box(desk,trim,1.66,.08,.08,0,.22,.53);box(desk,oak,1.86,.14,.82,0,.92,.53);
  box(desk,oak,1.90,.10,.24,0,1.20,.16);for(const n of [-1,1])box(desk,oak,.08,.24,.22,n*.91,1.05,.17);
  const slope=group(desk,0,1.075,.62);slope.rotation.x=.25;
  box(slope,oak,1.56,.055,.60,0,0,0);box(slope,trim,1.56,.05,.05,0,.045,.30);
  // Both drawn in towards the middle, so that they show on a narrow screen too
  const jr=group(slope,.06),qb=group(slope,-.08);
  // The Journal lies open, the Book of Commissions closed with a red seal and ribbon
  for(const s of [-1,1]){const page=box(jr,vellum,.30,.030,.40,-.36+s*.155,.055,0);page.rotation.z=s*.055;for(let i=0;i<6;i++)box(jr,darkWood,.21,.003,.010,-.36+s*.155,.078,-.14+i*.055);}
  box(jr,leather[0],.66,.028,.45,-.36,.040,0);
  box(qb,leather[1],.44,.11,.52,.40,.09,-.01);box(qb,vellum,.42,.075,.50,.415,.09,-.005);box(qb,leather[1],.44,.022,.52,.40,.156,-.01);
  for(const n of [-1,1])for(const m2 of [-1,1])box(qb,copper,.075,.028,.075,.40+n*.17,.168,-.01+m2*.21);
  // tooled frame and two clasps, so that the commissions' book reads as a book
  for(const n of [-1,1]){box(qb,copper,.30,.006,.014,.40,.170,-.01+n*.15);box(qb,copper,.014,.006,.30,.40+n*.15,.170,-.01);box(qb,trim,.11,.02,.045,.63,.165,-.01+n*.13);box(qb,copper,.035,.03,.05,.675,.16,-.01+n*.13);}
  box(qb,vellum,.20,.006,.09,.40,.171,-.09);for(let i=0;i<2;i++)box(qb,darkWood,.14,.003,.008,.40,.176,-.11+i*.034);
  {const seal=cyl(qb,color(0x8c2a20),.065,.065,.02,.40,.175,.04,12);seal.rotation.y=.4;box(qb,color(0x8c2a20),.05,.008,.30,.47,.17,.20);}
  cyl(desk,color(0x6f6a62),.075,.095,.15,.72,1.33,.17,10);cyl(desk,copper,.082,.082,.025,.72,1.415,.17,10);cyl(desk,soot,.055,.055,.008,.72,1.431,.17,10);for(const [dx,lean] of [[.70,-.22],[.76,.35]]){const q=line(desk,vellum,v(dx,1.33,.17),v(dx+lean*.3,1.72,.12),.012);q.scale.x=2.2;}
  cyl(desk,copper,.13,.15,.04,-.72,1.27,.17,10);cyl(desk,wax,.05,.055,.30,-.72,1.43,.17);flame(desk,-.72,1.59,.17,.13,.23);
  cellaLight('desk',C0+.55,1.60,deskZ+.60,0xffc28a,5,7); // candle follows the rotated desk
  const stool=group(desk,.95,0,1.28);cyl(stool,oak,.27,.27,.08,0,.50,0,12);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;line(stool,darkWood,v(Math.cos(a)*.14,.48,Math.sin(a)*.14),v(Math.cos(a)*.24,0,Math.sin(a)*.24),.038);}
  // A narrow cupboard with iron hinges
  const cup=cellaStation('cabinet');cup.name='cella-cabinet';
  plane(cup,shadowMat,2.0,1.3,0,.009,.35,-Math.PI/2);
  box(cup,oak,1.24,1.72,.58,0,.98,.30);box(cup,trim,1.38,.12,.68,0,1.90,.32);box(cup,trim,1.34,.10,.64,0,.14,.31);
  for(const s of [-1,1]){box(cup,darkWood,.10,.14,.52,s*.54,.05,.30);box(cup,carved,.56,1.52,.04,s*.30,.99,.605);pointed(cup,trim,s*.30,.95,.63,.38,.62,.018);for(const y of [.50,1.48])box(cup,iron,.34,.05,.02,s*.42,y,.64);ring(cup,iron,.05,.013,s*.08,1.02,.645);}
  sprite(cup,'pitcher',-.28,1.96,.30,.46);box(cup,linen,.50,.14,.36,.30,2.03,.32);box(cup,darkWood,.30,.12,.22,.30,2.16,.32);
  // Washstand: a pewter bowl on a small table, the jug beside it and a towel on a rail
  const wash=cellaStation('washstand'),pewter=color(0x8d9296,.6);
  plane(wash,shadowMat,2.0,1.5,0,.009,.55,-Math.PI/2);
  {const t=group(wash,0,0,.55);box(t,oak,1.10,.09,.66,0,.86,0);for(const x of [-.46,.46])for(const z of [-.26,.26])box(t,oak,.09,.84,.09,x,.42,z);box(t,trim,.94,.06,.54,0,.30,0);
   const bowl=[[0,0],[.17,.01],[.27,.07],[.34,.17],[.37,.18],[.34,.19],[.25,.11],[.15,.05],[0,.04]].map(([a,b])=>new THREE.Vector2(a,b));mesh(t,new THREE.LatheGeometry(bowl,16),pewter,-.14,.905,0);
   const water=cyl(t,color(0x56707a,.3),.27,.27,.008,-.14,1.04,0,16);water.receiveShadow=false;
   sprite(t,'jug',.36,.91,.02,.50);box(t,linen,.34,.04,.20,-.18,.35,0);}
  box(wash,iron,.80,.035,.035,0,1.72,.14);for(const x of [-.38,.38])box(wash,iron,.035,.035,.14,x,1.72,.07);
  box(wash,linen,.46,.62,.025,.05,1.42,.17);box(wash,color(0x8c5a4a),.46,.05,.028,.05,1.19,.172);
  // The exact square from the Cella automap: (30,4), facing west. The existing
  // washstand (30,3) is already to the right; the bed and its action remain intact.
  const stove=cellaStation('stove');stove.name='cella-stove-station';
  plane(stove,shadowMat,1.58,1.31,0,.011,.54,-Math.PI/2);
  const stoveModel=createCellaStove(extra,textures);stove.add(stoveModel);
  // One wicker basket of split logs to its right, before the original washstand.
  const [bx,by,bz]=cellaPoint(layout,'stove',[C0+CELLA_FIREWOOD.wallOffset,0,CELLA_FIREWOOD.centerZ]);
  const firewood=group(into(wallShown(hidden,'stove'),stat),bx,by,bz,cellaWallYaw(layout,'stove'));firewood.name='cella-stove-basket';
  plane(firewood,shadowMat,1.02,.92,0,.011,.36,-Math.PI/2);
  const basket=createCellaFirewoodBasket(extra);firewood.add(basket);
  // What changes leaves the batched house: the fire behind the door and the logs, one by one.
  stat.updateMatrixWorld(true);
  if(wallShown(hidden,'stove')){
   stoveFire=stoveModel.getObjectByName('stove-fire')!;dyn.attach(stoveFire);
   for(const log of basket.children.filter(o=>o.name.startsWith('cella-firewood-log-'))){
    batchByMaterial(log as THREE.Group);dyn.attach(log);log.userData.y=log.position.y;stoveBasket.push(log);
   }
  }
  if(axeByStove(map)){
   const voxel=createWeaponMaterial();extra.push(voxel);
   const axe=createStandingAxe(voxel);axe.position.set(STANDING_AXE.x,0,STANDING_AXE.z);stove.add(axe);
  }
  stoveLight=cellaLight('stove',C0+1.40,.72,wx(CELLA_STOVE_TILE.y)+CELLA_STOVE_Z_OFFSET,0xff9a4a,0,6.5);
  // Bed along the west wall, its head to the south
  const bed=cellaStation('bed'),wool=color(0x6b332b),straw=color(0xb59a5b);
  plane(bed,shadowMat,4.2,2.4,0,.010,.75,-Math.PI/2);
  for(const x of [-1.55,1.55])for(const z of [.12,1.34]){const head=x<0;box(bed,oak,.15,head?1.34:.86,.15,x,head?.67:.43,z);const knob=mesh(bed,new THREE.SphereGeometry(.095,8,6),trim,x,head?1.39:.91,z);knob.scale.y=1.2;}
  for(const z of [.12,1.34])box(bed,oak,3.05,.24,.09,0,.46,z);box(bed,oak,.09,.62,1.14,-1.55,.90,.73);box(bed,oak,.09,.34,1.14,1.55,.55,.73);box(bed,trim,.12,.09,1.20,-1.55,1.24,.73);
  box(bed,straw,3.0,.12,1.12,0,.52,.73);box(bed,linen,2.96,.16,1.10,0,.65,.73);
  {const pillow=mesh(bed,new THREE.SphereGeometry(.30,12,8),linen,-1.17,.80,.73);pillow.scale.set(.85,.45,1.55);}
  box(bed,wool,2.06,.10,1.17,.46,.76,.73);box(bed,wool,2.06,.34,.04,.46,.62,1.33);box(bed,linen,.26,.11,1.18,-.62,.765,.73);
  for(const x of [.55,1.05])box(bed,straw,.07,.008,1.19,x,.815,.73);
  // A woven runner beside it
  {const r=cellaFreePose(layout,'rug'),rug=group(into(freeShown(hidden,'rug'),stat),CELLA_ORIGIN.x+r.x,r.y,CELLA_ORIGIN.z+r.z,r.yaw);rug.name='cella-rug';rug.scale.setScalar(r.scale);plane(rug,color(0x7d4031),1.15,2.9,0,.006,0,-Math.PI/2);for(const z of [-1.2,-.4,.4,1.2])plane(rug,color(0x8d744c),1.15,.09,0,.009,z,-Math.PI/2);}
  // A tray with bread, cheese, an onion and small beer
  const tray=cellaStation('tray');tray.name='cella-tray';
  plane(tray,shadowMat,2.1,1.5,0,.009,.55,-Math.PI/2);
  {const t=group(tray,0,0,CELLA_TRAY.out);table(t,1.30,.72,.80);box(t,linen,.62,.015,.74,.0,.885,0);
   box(t,oak,1.02,.035,.58,0,.91,0);for(const z of [-.29,.29])box(t,trim,1.04,.07,.04,0,.945,z);for(const x of [-.51,.51])box(t,trim,.04,.07,.58,x,.945,0);
   // the loaves and the cheese are whole things, for a fly to go round; the jug is still a picture
   for(const [make,at] of [[createBreadBasket,CELLA_TRAY.bread],[createCheeseWheels,CELLA_TRAY.cheese],[createCrumbs,CELLA_TRAY.crumbs]] as const){
    const o=make(extra);o.position.set(at.x,CELLA_TRAY.board,at.z);t.add(o);}
   sprite(t,'jug',CELLA_TRAY.jug.x,.93,CELLA_TRAY.jug.z,.40);
   for(const [x,z] of CELLA_TRAY.onions){const o=mesh(t,new THREE.SphereGeometry(.07,10,7),color(0xb98a4e),x,.99,z);o.scale.y=.85;cyl(t,straw,.008,.018,.07,x,1.07,z,5);}}
  // Two cabinets right of the door, standing open: weapons, and things for work that can serve in a fight
  {const voxel=createWeaponMaterial();extra.push(voxel);
   const mats={oak,darkWood,trim,iron,linen,voxel,haft:color(0xa98455),steel:color(0x9aa2aa,.35),stone:color(0xaaa293),rust:color(0x9a6040,.25)};
   for(const [id,make] of [['armory',createWeaponCabinet],['toolCabinet',createToolCabinet]] as const){
    const s=cellaStation(id);plane(s,shadowMat,2.8,1.3,0,.009,.35,-Math.PI/2);s.add(make(mats));}}
  // Cella wall rack: original rail and pegs, hanging wool/linen clothing.
  const peg=cellaStation('clothes');peg.name='cella-clothes-rack';
  box(peg,oak,1.30,.14,.08,0,1.95,.05);for(const x of [-.40,.05,.45])box(peg,darkWood,.05,.05,.20,x,1.95,.16);
  peg.add(createCellaHangingClothes(extra,textures));
  // Lamps: two on the wall of the door (one between the cabinets), one by the round window
  sconce(station(C1-.08,12.0,-Math.PI/2),0,2.30,.0);sconce(station(C1-.08,5.3,-Math.PI/2),0,2.30,.0);sconce(station(C0+.08,11.9,Math.PI/2),0,2.30,.0);
  const crown=cellaFreePose(layout,'chandelier');
  const hung=freeShown(hidden,'chandelier');
  if(hung)light(CELLA_ORIGIN.x+crown.x,crown.y-.25,CELLA_ORIGIN.z+crown.z,0xffd0a0,26,19,'shrine');
  {const hang=group(into(hung,stat),CELLA_ORIGIN.x+crown.x,crown.y,CELLA_ORIGIN.z+crown.z,crown.yaw);hang.name='cella-chandelier';const o=ring(hang,iron,.62,.035,0,0,0);o.rotation.x=Math.PI/2;
   for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,px=.62*Math.cos(a),pz=.62*Math.sin(a);cyl(hang,copper,.11,.08,.10,px,.07,pz,8);cyl(hang,wax,.05,.055,.22,px,.22,pz,8);flame(hang,px,.33,pz,.13,.23);line(hang,iron,v(px,0,pz),v(0,1.0,0),.017);}
   line(hang,iron,v(0,1.0,0),v(0,1.90,0),.022);}
  // Only decorative copies and plain furniture may be added freely; no cloned inventory stations.
  let gothic:GothicMats|undefined;
  for(const p of (layout?.props??[]).filter(p=>propShown(hidden,p.asset))){
   const a=p.pose,q=group(stat,CELLA_ORIGIN.x+a.x,a.y,CELLA_ORIGIN.z+a.z,a.yaw);q.name=p.id;q.scale.setScalar(a.scale);
   if(isGothicFurniture(p.asset)){
    const size=GOTHIC_FURNITURE[p.asset];gothic??=createGothicMats(oak,iron,extra);
    plane(q,shadowMat,size.width*1.35,size.depth*1.5,0,.011,0,-Math.PI/2);q.add(createGothicFurniture(p.asset,gothic));
   }
   else if(p.asset==='bread'||p.asset==='cheese'||p.asset==='crumbs')q.add(({bread:createBreadBasket,cheese:createCheeseWheels,crumbs:createCrumbs})[p.asset](extra));
   else sprite(q,p.asset,0,0,0,CELLA_PROP[p.asset].height);
  }
  for(const l of lights.slice(firstLight))cellaLights.push({light:l,base:l.full=l.baseIntensity});
 }
 // The chest in the Cella. Until there is one, only the paler square it once left on the floor.
 const [chx,chy,chz]=cellaAnchor(layout,'chest'),[mx,my,mz]=cellaPoint(layout,'chest',[(CELLA.x0+2.5)*CELL_SIZE,0,17.92]);
 const chestHome=into(wallShown(hidden,'chest'),dyn),chest=group(chestHome,chx,chy,chz,cellaWallYaw(layout,'chest')),chestMark=group(chestHome,mx,my,mz,cellaWallYaw(layout,'chest'));chest.name='cella-chest';
 const paler=new THREE.MeshBasicMaterial({color:0xbfae90,transparent:true,opacity:.15,depthWrite:false});extra.push(paler);
 plane(chestMark,paler,1.72,.86,0,.014,.62,-Math.PI/2);
 plane(chest,shadowMat,2.2,1.5,0,.012,.62,-Math.PI/2);
 for(const s of [-1,1])for(const z of [.30,.94])box(chest,darkWood,.13,.12,.13,s*.70,.06,z);
 box(chest,oak,1.62,.56,.80,0,.40,.62);
 const lid=cyl(chest,oak,.40,.40,1.62,0,.68,.62,12);lid.rotation.z=Math.PI/2;lid.scale.set(.72,1,1);
 box(chest,trim,1.68,.06,.86,0,.67,.62);box(chest,trim,1.68,.07,.86,0,.15,.62);
 for(const x of [-.52,0,.52]){
  box(chest,iron,.09,.58,.03,x,.40,1.03);
  const band=ring(chest,iron,.408,.022,x,.68,.62);band.rotation.y=Math.PI/2;band.scale.set(1,.72,1);
 }
 box(chest,iron,.24,.22,.05,0,.60,1.05);ring(chest,copper,.055,.014,0,.55,1.085);
 for(const s of [-1,1]){const r=ring(chest,iron,.09,.018,s*.83,.42,.62);r.rotation.y=Math.PI/2;}
 // Wall lights have actual world positions; warm at masonry, cool window backfill.
 // Every lamp needs something behind it: the two by the north door hang on the columns of its frame.
 for(const a of [[3.09,5.35,Math.PI/2],[3.09,11.3,Math.PI/2],[17.91,15.9,-Math.PI/2],[35.91,7.5,-Math.PI/2],[21.09,16.3,Math.PI/2],[35.91,16.3,-Math.PI/2],[7.15,17.89,Math.PI],[13.88,17.89,Math.PI],[22.5,17.89,Math.PI],...(northDoor?[[18.1,6.30,0],[20.9,6.30,0]]:[])]){
   const p=station(a[0],a[1],a[2]);sconce(p,0,2.18,.10);
 }
 // Suspended iron candle coronae — the raised nave can be lit without a carried torch.
 for(const [x,z] of [[10.5,10.5],[28.5,10.5],...(refectory?[[45,12],[45,18]]:[]),...(wing?[[A+7.5,9],[A+7.5,22.5]]:[])]){
   const chandelier=group(stat,x,3.54,z);
   const overhead=ring(chandelier,iron,.77,.038,0,0,0);overhead.rotation.x=Math.PI/2;
   const lower=ring(chandelier,trim,.62,.045,0,-.12,0);lower.rotation.x=Math.PI/2;
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3,px=.68*Math.cos(a),pz=.68*Math.sin(a);
     cyl(chandelier,copper,.12,.08,.105,px,.08,pz,8);cyl(chandelier,wax,.055,.06,.22,px,.23,pz,8);
     flame(chandelier,px,.34,pz,.14,.24);
     if(i%2===0)line(chandelier,iron,v(px,-.04,pz),v(0,1.08,0),.019);
   }
   line(chandelier,iron,v(0,1.08,0),v(0,1.78,0),.022);
   const crown=light(x,x===45?3.35:3.65,z,0xffd0a0,x===45?38:18,x===45?19:14,'shrine');if(x===45)hallLights.push({light:crown,base:crown.full=38});if(x>A){crown.y=3.3;crown.distance=19;wingLights.push({light:crown,base:crown.full=36});}
 }
 // Batch architectural meshes by material; preserve all sprites and animated meshes.
 // Keeping stat group unmerged for sprites is intentional: they face the live camera.
 // The living model of the abbey on the big table (abbeyModel.ts), built again when the grounds or the water change
 const modelAt=abbeyTable(map),onTable=modelAt?abbeyOnTable(dyn,modelAt):null;
 stat.updateMatrixWorld(true);
 const inverse=stat.matrixWorld.clone().invert();const batches=new Map<THREE.Material,THREE.BufferGeometry[]>();const collected:THREE.Mesh[]=[];
 stat.traverse(obj=>{if(!(obj instanceof THREE.Mesh)||Array.isArray(obj.material))return;const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();g.applyMatrix4(inverse.clone().multiply(obj.matrixWorld));
  const hasAO=(obj.material as THREE.MeshStandardMaterial).vertexColors===true;
  for(const k of Object.keys(g.attributes))if(!['position','normal','uv',...(hasAO?['color']:[])].includes(k))g.deleteAttribute(k);
  if(hasAO&&!g.hasAttribute('color'))g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*3).fill(1),3));
  if(!batches.has(obj.material))batches.set(obj.material,[]);batches.get(obj.material)!.push(g);collected.push(obj);
 });
 collected.forEach(o=>{o.removeFromParent();o.geometry.dispose();});
 for(const [mat,geos] of batches){const g=mergeGeometries(geos);geos.forEach(o=>o.dispose());if(g)stat.add(new THREE.Mesh(g,mat));}
 const daylight=skyOnTheHouse(root,lights,[...(art?Object.values(art.objects).map(o=>o.material):[]),...plantMats.values()],{glow,snowMat,glass,smokeMat},extra);
 return {lights,update:(s,time,viewerY=0,viewerX=0,sky,eye,abbey)=>{
  brothers?.update(time,eye??null);
  onTable?.update(abbey,time,s.fuel>0);
  // Only the five nearest lamps are lit and walls do not stop them: the corridor takes its share only with somebody in it.
  for(const l of corridorLights)l.light.baseIntensity=viewerY>=TROUGH_Y-2&&viewerX<=REFECTORY_X?l.base:0;
  for(const l of hallLights)l.light.baseIntensity=viewerX>=REFECTORY_X-3&&viewerX<CELLA.x0?l.base:0;
  for(const l of cellaLights)l.light.baseIntensity=inCella(viewerX)?l.base:0;
  for(const l of wingLights)l.light.baseIntensity=viewerX>=WING.x0?l.base:0;
  troughs.forEach((t,i)=>{
   const bed=s.garden?.troughs[i],stage=bed?troughStage(bed,gardenTime(s)):'empty';
   const name=stage==='growing'||stage==='ripe'?bed!.herb+'-'+stage:stage==='sprout'?'sprout':'';
   if(name===t.shown)return;t.shown=name;
   const a=art?.garden[name],h=(a?.height??60)*.0078;
   t.sprites.forEach((q,k)=>{q.visible=name!=='';if(!name)return;q.material=q.userData.base=plantMat(name);const n=h*(.90+((k*7+i*3)%5)*.05);q.scale.set(n*(a?a.width/a.height:.7)*(k%3===1?-1:1),n,1);});
  });
  const places=s.chest?.places??0;chest.visible=places>0;chestMark.visible=!places;chest.scale.setScalar(places>24?1.18:1);
  fire.visible=s.fuel>0;hearthLight.baseIntensity=s.fuel>0?17:0;candle.visible=s.candleLit;candleLight.baseIntensity=s.candleLit?2.1:0;
  if(stoveFire&&stoveLight){const lit=stoveLit(s.stove);stoveFire.visible=lit;if(lit)flickerStoveFire(stoveFire,time);stoveLight.baseIntensity=lit&&inCella(viewerX)?7:0;}
  // a few logs would lie out of sight behind the wicker: the little heap rides up to the rim
  {const n=s.stove?.basket??0,lift=n<=4?.29:n<=7?.15:0;stoveBasket.forEach((l,i)=>{l.visible=i<n;l.position.y=l.userData.y+lift;});}
  shutters[0].rotation.y=s.windowOpen?-1.50:0;shutters[1].rotation.y=s.windowOpen?1.50:0;winLight.baseIntensity=s.windowOpen?5.8:.35;
  southPivot.rotation.y=Math.PI+(s.gardenWindowOpen!==false?-1.52:0);
  cellaShutters.forEach((q,i)=>{q.rotation.y=Math.PI+(s.cellaWindowOpen!==false?(i?1.50:-1.50):0);});gardenLight.baseIntensity=s.gardenWindowOpen!==false?5.0:3.4;
  incenseMist.visible=s.incenseUntil>s.time;incenseMist.children.forEach((o,i)=>{const phase=(time*.32+i*.24)%1;o.position.set(Math.sin(phase*5+i)*.15,phase*1.1,0);o.scale.set(.35+phase*.28,.40+phase*.36,1);});
  if(sky)daylight(sky,time,s);
 },dispose:()=>{onTable?.dispose();textures.forEach(t=>t.dispose());extra.forEach(m=>m.dispose());}};
}

/** The miniature on the table: put up at the first frame that knows the grounds, and again when they change. */
function abbeyOnTable(parent:THREE.Group,table:AbbeyTable){
 let model:AbbeyModel|null=null,key='';
 const drop=()=>{model?.dispose();model=null;key='';};
 return {
  update(abbey:AbbeyState|undefined,time:number,hearth:boolean){
   if(!abbey)return;
   const next=abbeyKey(abbey);
   if(next!==key){
    drop();key=next;model=buildAbbeyModel(abbey,{church:churchSmall,selfLit:.1});
    model.group.position.set(table.x,table.y,table.z);model.group.rotation.y=table.yaw;parent.add(model.group);
   }
   model!.update(time,hearth);
  },
  dispose:drop,
 };
}

/** Merges the meshes of one thing by material, so that a thing shown or hidden as a whole costs few draws. */
function batchByMaterial(thing:THREE.Group):void{
 thing.updateMatrixWorld(true);
 const inverse=thing.matrixWorld.clone().invert(),batches=new Map<THREE.Material,THREE.BufferGeometry[]>(),meshes:THREE.Mesh[]=[];
 thing.traverse(o=>{if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
  if(!batches.has(o.material))batches.set(o.material,[]);batches.get(o.material)!.push(g);meshes.push(o);});
 meshes.forEach(o=>{o.removeFromParent();o.geometry.dispose();});
 for(const [mat,geos] of batches){const g=mergeGeometries(geos);geos.forEach(o=>o.dispose());if(g)thing.add(new THREE.Mesh(g,mat));}
}

/** The rule of the sky indoors: windows give what the hour and the weather give; what is painted
 * without light of its own (pots, herbs, jugs) is as bright as the day and the lamps near it. */
function skyOnTheHouse(root:THREE.Group,lights:HomeLight[],painted:THREE.SpriteMaterial[],
 m:{glow:THREE.MeshBasicMaterial;snowMat:THREE.MeshBasicMaterial;glass:THREE.MeshBasicMaterial;smokeMat:THREE.SpriteMaterial},extra:THREE.Material[]){
 const LEVELS=12,known=new Set(painted),shades=new Map<THREE.SpriteMaterial,THREE.SpriteMaterial[]>();
 const shade=(base:THREE.SpriteMaterial,level:number)=>{
  if(level>=LEVELS)return base;
  let row=shades.get(base);if(!row){row=[];shades.set(base,row);}
  let q=row[level];
  if(!q){q=base.clone();q.color.copy(base.color).multiplyScalar(level/LEVELS);row[level]=q;extra.push(q);}
  return q;
 };
 const things:{sprite:THREE.Sprite;at:THREE.Vector3}[]=[];
 root.updateMatrixWorld(true);
 root.traverse(o=>{if(o instanceof THREE.Sprite&&known.has(o.material)){o.userData.base=o.material;things.push({sprite:o,at:o.getWorldPosition(new THREE.Vector3())});}});
 const windows=lights.filter(l=>l.facing).map(l=>({light:l,glass:new THREE.Color(l.color)}));
 const colors={glow:m.glow.color.clone(),snow:m.snowMat.color.clone(),glass:m.glass.color.clone(),smoke:m.smokeMat.color.clone()};
 const through=new THREE.Color();
 return (sky:Sky,time:number,s:MonasteryState)=>{
  const flash=lightning(sky,time),out=Math.min(1,.07+sky.daylight*.93+sky.moon*.12+flash);
  through.setHex(sky.windowColor);
  for(const w of windows){
   // The casement: shut oak or thick glass lets less through, as before.
   w.light.baseIntensity*=windowFactor(sky,w.light.facing!)+flash*1.4;
   w.light.color=w.glass.clone().multiply(through).getHex();
  }
  m.glow.color.copy(colors.glow).multiply(through).multiplyScalar(Math.min(1.5,windowFactor(sky,'S')));
  m.snowMat.color.copy(colors.snow).multiplyScalar(out);
  m.glass.color.copy(colors.glass).multiplyScalar(out);
  m.smokeMat.color.copy(colors.smoke).multiplyScalar(.25+sky.indoor*.75);
  for(const {sprite,at} of things){
   let lit=.08+sky.indoor*.95+flash*.5;
   for(const l of lights){
    if(l.facing)continue;
    const power=l.full??l.baseIntensity;
    if(power<=0)continue;
    const d2=(l.x-at.x)**2+(l.y-at.y)**2*.4+(l.z-at.z)**2;
    if(d2<60)lit+=power/(7+d2*2.2)*.55;
   }
   sprite.material=shade(sprite.userData.base,Math.max(1,Math.min(LEVELS,Math.round(lit*LEVELS))));
  }
 };
}
