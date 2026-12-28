/** View-only local scenery behind an actual architectural opening.
 * No game simulation, collision, second renderer, time or weather dependency.
 * All geometry lives in the same scene and is occluded by the real masonry.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {FoliageKind,FoliageSet} from './authoredEnvironment';
export interface ExteriorViewArt {
  ground:THREE.MeshStandardMaterial;
  path:THREE.MeshStandardMaterial;
  stone:THREE.MeshStandardMaterial;
  coping:THREE.MeshStandardMaterial;
  foliage:FoliageSet|null;
  sky:THREE.Texture|null;
  /** Real winter months: the garden lies under snow. */
  snow?:boolean;
  bareTree?:{map:THREE.Texture;width:number;height:number};
}
/** Soft uneven snow, small and tiling. */
let snowMap:THREE.DataTexture|null=null;
function snowTexture():THREE.DataTexture{
 if(snowMap)return snowMap;
 const n=32,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=Math.sin(x*.39269908)*Math.cos(y*.39269908)*5+(x*37+y*91+x*y*13)%11-5;
  data.set([196+k,210+k,228+k*.7,255],(y*n+x)*4);
 }
 const t=new THREE.DataTexture(data,n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
 t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return snowMap=t;
}
/** `beds` is the garden without the corridor's gable and `lane` the grove with winter snow: the two windows of the Cella. */
export function createExteriorView(art:ExteriorViewArt,kind:'garden'|'grove'|'court'|'beds'|'lane'):THREE.Group{
 const root=new THREE.Group();root.name='view-'+kind;
 const raw=(color:number,map:THREE.Texture|null=null)=>new THREE.MeshBasicMaterial({color,map,toneMapped:false,fog:false});
 const snow=kind!=='grove'&&!!art.snow;
 const ground=snow?raw(0xffffff,snowTexture()):raw(0x9ca99e,art.ground.map),pathMat=snow?raw(0xc3cad3,ground.map):raw(0xb9b6a7,art.path.map),
       masonry=raw(0x9ca8b7,art.stone.map),cap=snow?raw(0xf2f6fa,ground.map):raw(0xb9bdc2,art.coping.map),
       arcadeBack=raw(0x586579,art.stone.map),soil=snow?ground:raw(0x777663,art.ground.map),sky=raw(art.sky?0xffffff:0x26374d,art.sky);
 const box=(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{
   const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);root.add(m);return m;
 };
 const plane=(mat:THREE.Material,w:number,h:number,x:number,y:number,z:number,rx=0,repeat=1)=>{
   const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv;
   if(repeat!==1)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/repeat,uv.getY(i)*h/repeat);
   const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.x=rx;root.add(m);return m;
 };
 // Exterior ground is just below the room's finished floor. The sky is distant,
 // on a vertical backdrop behind the real trees and boundary; no colored panes.
 const base=-.55;
 // One garden for both windows: the Foculus casement (local x 0) and the Winter Garden corridor (x -4.5 to -19.5, z to -9).
 plane(ground,kind==='garden'?56:38,27,kind==='garden'?-9:0,base,-14,-Math.PI/2,2.7);
 plane(sky,kind==='garden'?110:80,40,kind==='garden'?-9:0,10,-29);
 const plants=new Map<FoliageKind,THREE.MeshBasicMaterial>();
 const bare=snow&&art.bareTree?new THREE.MeshBasicMaterial({map:art.bareTree.map,color:0xaeb8c8,alphaTest:.46,side:THREE.DoubleSide,toneMapped:false,fog:false}):null;
 const plant=(name:FoliageKind,x:number,z:number,h:number,y=base)=>{
   if(snow&&(name==='fern'||name==='meadow'))return;
   if(bare){plane(bare,h*art.bareTree!.width/art.bareTree!.height*(Math.round(x*10)%2?-1:1),h,x,y+h/2,z);return;}
   const a=art.foliage?.[name];
   if(!a){
     const fallback=new THREE.Mesh(new THREE.ConeGeometry(h*.36,h,7),raw(0x3c5143));
     fallback.position.set(x,y+h/2,z);root.add(fallback);return;
   }
   let m=plants.get(name);if(!m){m=a.material.clone();m.fog=false;m.color.setHex(0xc3cdd0);plants.set(name,m);}
   plane(m,h*a.aspect,h,x,y+h*(.5-a.bottomRatio),z);
 };
 // Low stone garden enclosure and a recessed cloister in the distance.
 const wall=(w:number,x:number,z:number)=>{
   box(masonry,w,1.05,.43,x,base+.525,z);
   box(cap,w+.10,.14,.56,x,base+1.12,z);
 };
 if(kind==='garden'||kind==='beds'){
   // An open path leads through rectangular herb beds, to the orchard.
   plane(pathMat,2.45,16,0,base+.018,-8.55,-Math.PI/2,2.4);
   plane(pathMat,11.7,1.7,1.65,base+.019,-8.7,-Math.PI/2,2.4);
   plane(pathMat,24,1.7,-13.2,base+.019,-11.2,-Math.PI/2,2.4);
   for(const sign of [-1,1])for(const z of [-3.6,-6.8,-11.6]){
     if(kind==='garden'&&sign<0&&z>-10)continue; // the corridor stands there
     const x=sign<0?-2.95:3.1;
     box(soil,2.62,.16,2.65,x,base+.08,z);
     for(const a of [-1,1]){
       box(masonry,2.83,.21,.17,x,base+.105,z+a*1.35);
       box(masonry,.17,.21,2.83,x+a*1.35,base+.105,z);
     }
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)
       plant((i+j)%3===0?'fern':'meadow',x+(i-1)*.68,z+(j-1)*.65,.42+.10*((i+j)%2),base+.15);
   }
   wall(5.5,4.3,-19.6);
   // West gable of the corridor, seen from the Foculus casement; its roof leans on the kitchen wall.
   if(kind==='garden'){
   const gable=new THREE.Shape([[0,base],[9.5,base],[9.5,5.0],[0,6.6]].map(([a,b])=>new THREE.Vector2(a,b)));
   const side=new THREE.Mesh(new THREE.ShapeGeometry(gable),masonry),sideUv=side.geometry.attributes.uv;
   for(let i=0;i<sideUv.count;i++)sideUv.setXY(i,sideUv.getX(i)/2.7,sideUv.getY(i)/2.7);
   side.position.set(-1.46,0,0);side.rotation.y=Math.PI/2;root.add(side);
   const verge=box(cap,.34,.16,9.8,-1.46,5.86,-4.75);verge.rotation.x=-Math.atan2(1.6,9.5);
   box(cap,.30,.20,9.6,-1.30,base+.5,-4.75);
   }
   // Behind the beds lie the arboretum and, before the corridor and the refectory, the forest.
   for(let i=0;i<16;i++)plant(i%3?'hornbeam':'oak',-6-i*2.1,-10.6-(i*7%5)*1.7,5.2+(i*5%4)*.8);
   for(const [x,z,h] of [[-10.2,-12.3,4.8],[5.3,-10.9,5.6],[-8,-14.5,6.8],[3.6,-15.4,4.8],[-1.9,-16.2,5.4],[8.4,-15.7,5.9],[-14.2,-15.2,6.2],[-19.4,-14.9,5.6]])plant('oak',x,z,h);
   for(let i=0;i<15;i++)plant(i%2?'thorn':'hornbeam',(i-9.5)*3.2,-23-(i%3)*.65,5.6+(i%3));
 }else if(kind==='court'){
   // East of the refectory: a yard, the infirmary with its lit windows and the infirmarian's beds south of it.
   plane(pathMat,30,2.3,0,base+.018,-3.4,-Math.PI/2,2.4);plane(pathMat,2.1,8,5,base+.019,-7,-Math.PI/2,2.4);
   const lit=raw(0xd2a562),dark=raw(0x2c3440),roof=raw(snow?0xe6ecf2:0x6f5648,snow?ground.map:art.stone.map);
   box(masonry,17,4.4,6,5.2,base+2.2,-14);box(cap,17.4,.22,6.3,5.2,base+4.45,-14);
   const slope=box(roof,17.8,.22,4.9,5.2,base+6.05,-12.35);slope.rotation.x=.72;
   for(let i=0;i<6;i++){const x=-1.9+i*2.85,door=i===2;box(cap,door?1.5:1.06,door?2.6:1.72,.14,x,base+(door?1.3:2.55),-10.98);box(door?dark:i%2?dark:lit,door?1.14:.72,door?2.35:1.36,.16,x,base+(door?1.17:2.55),-10.95);}
   for(const x of [-7.2,-10.3,-13.4])for(const z of [-7.4,-10.6]){
     box(soil,2.4,.16,2.2,x,base+.08,z);for(const a of [-1,1]){box(masonry,2.6,.2,.16,x,base+.1,z+a*1.12);box(masonry,.16,.2,2.4,x+a*1.22,base+.1,z);}
     for(let i=0;i<3;i++)for(let j=0;j<2;j++)plant((i+j)%2?'fern':'meadow',x+(i-1)*.66,z+(j-.5)*.9,.42+.09*((i+j)%3),base+.15);
   }
   wall(12,-10.5,-13.6);plant('oak',-6.3,-12.6,5.4);plant('hornbeam',-12.4,-15,6.2);plant('oak',14.8,-9.6,5.2);
   for(let i=0;i<12;i++)plant(i%2?'oak':'hornbeam',(i-5.5)*3.3,-21-(i%3)*.8,6.4+(i%3)*.7);
 }else{
   // A different angle: the grove's stone boundary, path and mature trees.
   plane(pathMat,2.6,23,-.8,base+.02,-12,-Math.PI/2,2.4);
   wall(5.2,-4,-7);wall(5.2,4.4,-7);
   plant('oak',-2.6,-5.4,5.2);plant('hornbeam',3.3,-7.2,5.8);
   for(let i=0;i<10;i++)plant(i%2?'oak':'hornbeam',(i-4.5)*3.1,-13-(i%3)*3.2,5.5+(i%4)*.66);
   for(let i=0;i<10;i++)plant(i%3?'fern':'bramble',(i%2?1:-1)*(2.1+(i%3)*.85),-2.8-i*.8,.5+(i%3)*.15);
 }
 // Nothing out there moves: one mesh per material instead of hundreds of small stones.
 const byMaterial=new Map<THREE.Material,THREE.Mesh[]>();
 for(const o of root.children as THREE.Mesh[]){const m=o.material as THREE.Material;byMaterial.set(m,[...(byMaterial.get(m)??[]),o]);}
 for(const [mat,meshes] of byMaterial){
  const parts=meshes.map(o=>{o.updateMatrix();const g=o.geometry.toNonIndexed();g.applyMatrix4(o.matrix);return g;}),merged=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());if(!merged)continue;
  for(const o of meshes){root.remove(o);o.geometry.dispose();}
  root.add(new THREE.Mesh(merged,mat));
 }
 return root;
}
