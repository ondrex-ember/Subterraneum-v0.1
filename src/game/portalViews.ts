/** View-only local scenery behind an actual architectural opening.
 * No game simulation, collision, second renderer, time or weather dependency.
 * All geometry lives in the same scene and is occluded by the real masonry.
 */
import * as THREE from 'three';
import type {FoliageKind,FoliageSet} from './authoredEnvironment';
export interface ExteriorViewArt {
  ground:THREE.MeshStandardMaterial;
  path:THREE.MeshStandardMaterial;
  stone:THREE.MeshStandardMaterial;
  coping:THREE.MeshStandardMaterial;
  foliage:FoliageSet|null;
  sky:THREE.Texture|null;
}
export function createExteriorView(art:ExteriorViewArt,kind:'garden'|'grove'):THREE.Group{
 const root=new THREE.Group();root.name='view-'+kind;
 const raw=(color:number,map:THREE.Texture|null=null)=>new THREE.MeshBasicMaterial({color,map,toneMapped:false,fog:false});
 const ground=raw(0x9ca99e,art.ground.map),pathMat=raw(0xb9b6a7,art.path.map),
       masonry=raw(0x9ca8b7,art.stone.map),cap=raw(0xb9bdc2,art.coping.map),
       arcadeBack=raw(0x586579,art.stone.map),soil=raw(0x777663,art.ground.map),sky=raw(art.sky?0xffffff:0x26374d,art.sky);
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
 plane(ground,38,27,0,base,-14,-Math.PI/2,2.7);
 plane(sky,80,40,0,10,-29);
 const plants=new Map<FoliageKind,THREE.MeshBasicMaterial>();
 const plant=(name:FoliageKind,x:number,z:number,h:number,y=base)=>{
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
   plane(pathMat,15,1.7,0,base+.019,-8.7,-Math.PI/2,2.4);
   for(const sign of [-1,1])for(const z of [-3.6,-6.8,-11.6]){
     const x=sign*3.1;
     box(soil,2.62,.16,2.65,x,base+.08,z);
     for(const a of [-1,1]){
       box(masonry,2.83,.21,.17,x,base+.105,z+a*1.35);
       box(masonry,.17,.21,2.83,x+a*1.35,base+.105,z);
     }
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)
       plant((i+j)%3===0?'fern':'meadow',x+(i-1)*.68,z+(j-1)*.65,.42+.10*((i+j)%2),base+.15);
   }
   wall(5.5,-4.3,-13.6);wall(5.5,4.3,-13.6);
   // Visible Gothic arcade beyond the walk, with real gaps and a shaded back wall.
   const z=-19.2;
   box(arcadeBack,21,3.8,.4,0,base+1.90,z-1.6);
   box(masonry,21,.58,1.7,0,base+3.99,z-.6);
   box(cap,21.5,.20,1.93,0,base+4.40,z-.6);
   for(let i=-3;i<=3;i++){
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
   for(const [x,z,h] of [[-5,-9.6,4.8],[5.3,-10.9,5.6],[-8,-14.5,6.8],[3.6,-15.4,4.8],[-1.9,-16.2,5.4],[8.4,-15.7,5.9]])plant('oak',x,z,h);
   for(let i=0;i<10;i++)plant(i%2?'thorn':'hornbeam',(i-4.5)*3.2,-23-(i%3)*.65,5.6+(i%3));
 }else{
   // A different angle: the grove's stone boundary, path and mature trees.
   plane(pathMat,2.6,23,-.8,base+.02,-12,-Math.PI/2,2.4);
   wall(5.2,-4,-7);wall(5.2,4.4,-7);
   plant('oak',-2.6,-5.4,5.2);plant('hornbeam',3.3,-7.2,5.8);
   for(let i=0;i<10;i++)plant(i%2?'oak':'hornbeam',(i-4.5)*3.1,-13-(i%3)*3.2,5.5+(i%4)*.66);
   for(let i=0;i<10;i++)plant(i%3?'fern':'bramble',(i%2?1:-1)*(2.1+(i%3)*.85),-2.8-i*.8,.5+(i%3)*.15);
 }
 return root;
}
