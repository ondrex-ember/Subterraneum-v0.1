import * as THREE from 'three';
import {StaticRayIndex} from './staticRayIndex';

const BLOCK=3; // metres; split only large, static triangle batches
const MIN_TRIANGLES=2048;
type Bucket={indices:number[];faces:number[];bounds:THREE.Box3};
type Part={source:THREE.Mesh;faces:Uint32Array};

/**
 * The monastery renderer merges architecture by material. Its huge meshes are efficient on the
 * GPU but a single short movement ray would still visit hundreds of thousands of triangles.
 * Split such batches into a collision-only index of the EXACT original triangles. Vertices,
 * UVs, winding, material and world transform are shared; no boxes replace collision geometry.
 * Assign each triangle to one block by centroid; its bounds include all three vertices, even
 * across block edges. The render scene is untouched and the proxies are never added to it.
 * Like StaticRayIndex, build after updateWorldMatrix and discard on a level rebuild.
 */
export class MuscaRayIndex {
 private readonly index:StaticRayIndex;
 private readonly partMap=new Map<THREE.Object3D,Part>();
 private readonly sourceOrder=new Map<THREE.Object3D,number>();
 private readonly splitSources=new Set<THREE.Object3D>();
 constructor(meshes:THREE.Mesh[]){
  const parts:THREE.Mesh[]=[];
  meshes.forEach((source,order)=>{
   this.sourceOrder.set(source,order);
   const g=source.geometry,p=g.attributes.position,ix=g.index,count=ix?.count??p?.count??0;
   // Preserve the stock path for material groups, custom raycasters, deforming geometry,
   // instancing and nontrivial draw ranges. These aren't the giant monastery batches.
   if(!p||count<3*MIN_TRIANGLES||count%3!==0||Array.isArray(source.material)||
    source.raycast!==THREE.Mesh.prototype.raycast||source.getVertexPosition!==THREE.Mesh.prototype.getVertexPosition||
    source instanceof THREE.InstancedMesh||source instanceof THREE.SkinnedMesh||
    Object.keys(g.morphAttributes).length||g.drawRange.start!==0||g.drawRange.count!==Infinity){
    parts.push(source);return;
   }
   const bins=new Map<string,Bucket>(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),center=new THREE.Vector3();
   for(let i=0;i<count;i+=3){
    const ia=ix?ix.getX(i):i,ib=ix?ix.getX(i+1):i+1,ic=ix?ix.getX(i+2):i+2;
    a.fromBufferAttribute(p,ia);b.fromBufferAttribute(p,ib);c.fromBufferAttribute(p,ic);
    center.copy(a).add(b).add(c).multiplyScalar(1/3).applyMatrix4(source.matrixWorld);
    const key=Math.floor(center.x/BLOCK)+','+Math.floor(center.y/BLOCK)+','+Math.floor(center.z/BLOCK);
    let bin=bins.get(key);
    if(!bin){bin={indices:[],faces:[],bounds:new THREE.Box3()};bins.set(key,bin);}
    bin.indices.push(ia,ib,ic);bin.faces.push(i/3);
    bin.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
   }
   // No useful spatial separation. Keep the existing mesh (no extra copies or changes).
   if(bins.size<2){parts.push(source);return;}
   this.splitSources.add(source);
   if(!g.boundingSphere)g.computeBoundingSphere();
   for(const {indices,faces,bounds} of bins.values()){
    const chunk=new THREE.BufferGeometry();
    for(const name of ['position','normal','uv','uv1']){
     const attr=g.attributes[name];if(attr)chunk.setAttribute(name,attr);
    }
    chunk.setIndex(indices);
    chunk.boundingBox=bounds.expandByScalar(1e-6);
    // Keep the source sphere: the same broad check as Mesh.raycast, even under shear.
    // The precise local box and world spatial index still cull all distant blocks.
    chunk.boundingSphere=g.boundingSphere;
    const mesh=new THREE.Mesh(chunk,source.material);
    mesh.matrixWorld.copy(source.matrixWorld);mesh.layers.mask=source.layers.mask;
    this.partMap.set(mesh,{source,faces:Uint32Array.from(faces)});parts.push(mesh);
   }
  });
  this.index=new StaticRayIndex(parts);
 }
 /** Structural QA, independent of CPU speed. */
 get partitionCount():number{return this.partMap.size;}
 intersect(ray:THREE.Raycaster):THREE.Intersection[]{
  const hits=this.index.intersect(ray);
  for(const hit of hits){
   const part=this.partMap.get(hit.object);if(!part)continue;
   hit.object=part.source;
   if(hit.faceIndex!=null)hit.faceIndex=part.faces[hit.faceIndex];
  }
  // Three's stable distance order keeps mesh order and then triangle order at ties.
  // Restore that order as well: contact normals at adjoining facets must not flicker.
  return hits.sort((a,b)=>a.distance-b.distance||
    this.sourceOrder.get(a.object)!-this.sourceOrder.get(b.object)!||
    (this.splitSources.has(a.object)?(a.faceIndex??0)-(b.faceIndex??0):0));
 }
}
