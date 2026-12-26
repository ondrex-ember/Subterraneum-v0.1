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
export function createExteriorView(art:ExteriorViewArt,kind:'garden'|'grove'):THREE.Group{
 const root=new THREE.Group();root.name='view-'+kind;
 const raw=(color:number,map:THREE.Texture|null=null)=>new THREE.MeshBasicMaterial({color,map,toneMapped:false,fog:false});
 const snow=kind==='garden'&&!!art.snow;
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
 if(kind==='garden'){
   // An open path leads through rectangular herb beds, to the orchard.
   plane(pathMat,2.45,16,0,base+.018,-8.55,-Math.PI/2,2.4);
   plane(pathMat,11.7,1.7,1.65,base+.019,-8.7,-Math.PI/2,2.4);
   plane(pathMat,24,1.7,-13.2,base+.019,-11.2,-Math.PI/2,2.4);
   for(const sign of [-1,1])for(const z of [-3.6,-6.8,-11.6]){
     const x=sign<0?-2.95:3.1;
     box(soil,2.62,.16,2.65,x,base+.08,z);
     for(const a of [-1,1]){
       box(masonry,2.83,.21,.17,x,base+.105,z+a*1.35);
       box(masonry,.17,.21,2.83,x+a*1.35,base+.105,z);
     }
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)
       plant((i+j)%3===0?'fern':'meadow',x+(i-1)*.68,z+(j-1)*.65,.42+.10*((i+j)%2),base+.15);
   }
   wall(20,-11.6,-13.6);wall(5.5,4.3,-13.6);
   // West gable of the corridor, seen from the Foculus casement; its roof leans on the kitchen wall.
   const gable=new THREE.Shape([[0,base],[9.5,base],[9.5,5.0],[0,6.6]].map(([a,b])=>new THREE.Vector2(a,b)));
   const side=new THREE.Mesh(new THREE.ShapeGeometry(gable),masonry),sideUv=side.geometry.attributes.uv;
   for(let i=0;i<sideUv.count;i++)sideUv.setXY(i,sideUv.getX(i)/2.7,sideUv.getY(i)/2.7);
   side.position.set(-4.38,0,0);side.rotation.y=Math.PI/2;root.add(side);
   const verge=box(cap,.34,.16,9.8,-4.38,5.86,-4.75);verge.rotation.x=-Math.atan2(1.6,9.5);
   box(cap,.30,.20,9.6,-4.36,base+.5,-4.75);
   // Visible Gothic arcade beyond the walk, with real gaps and a shaded back wall.
   const z=-19.2;
   box(arcadeBack,36,3.8,.4,-7.5,base+1.90,z-1.6);
   box(masonry,36,.58,1.7,-7.5,base+3.99,z-.6);
   box(cap,36.5,.20,1.93,-7.5,base+4.40,z-.6);
   for(let i=-8;i<=3;i++){
     const x=i*3;
     box(masonry,.39,2.65,.44,x,base+1.325,z);
     box(cap,.64,.20,.63,x,base+.10,z);
     box(cap,.60,.21,.61,x,base+2.55,z);
     if(i===3)continue;
     // Segmented pointed arch, with voussoirs falling towards the two columns.
     for(let k=0;k<12;k++){
       const f=(t:number)=>new THREE.Vector3(x+t*3,base+2.52+1.12*(1-Math.abs(t*2-1))**.61,z);
       const a=f(k/12),b=f((k+1)/12),c=a.clone().add(b).multiplyScalar(.5),d=b.clone().sub(a);
       const m=box(masonry,.36,d.length()+.017,.44,c.x,c.y,c.z);
       m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
     }
   }
   for(const [x,z,h] of [[-10.2,-12.3,4.8],[5.3,-10.9,5.6],[-8,-14.5,6.8],[3.6,-15.4,4.8],[-1.9,-16.2,5.4],[8.4,-15.7,5.9],[-14.2,-15.2,6.2],[-19.4,-14.9,5.6]])plant('oak',x,z,h);
   for(let i=0;i<15;i++)plant(i%2?'thorn':'hornbeam',(i-9.5)*3.2,-23-(i%3)*.65,5.6+(i%3));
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
