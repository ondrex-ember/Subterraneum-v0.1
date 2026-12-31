import * as THREE from 'three';

/** Broad phase for static world meshes. Exact Three ray/triangle intersection remains the narrow phase.
 * Build only after updateMatrixWorld, recreate when the static geometry changes. No collision proxies. */
export class StaticRayIndex {
 private readonly bins=new Map<string,number[]>();
 private readonly wide:number[]=[];
 private readonly bounds:THREE.Box3[]=[];
 private readonly scratch=new Set<number>();
 private readonly box=new THREE.Box3();
 private readonly end=new THREE.Vector3();
 private readonly start=new THREE.Vector3();
 constructor(private readonly meshes:THREE.Mesh[],private readonly cell=3){
  meshes.forEach((m,i)=>{
   let b:THREE.Box3;
   if(m instanceof THREE.InstancedMesh||m instanceof THREE.SkinnedMesh){m.computeBoundingBox();b=m.boundingBox!.clone();}
   else{if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();b=m.geometry.boundingBox?.clone()??new THREE.Box3();}
   b.applyMatrix4(m.matrixWorld).expandByScalar(1e-6);this.bounds.push(b);
   if(b.isEmpty())return;
   const x0=Math.floor(b.min.x/cell),x1=Math.floor(b.max.x/cell),z0=Math.floor(b.min.z/cell),z1=Math.floor(b.max.z/cell);
   if(!Number.isFinite(x0+x1+z0+z1)||(x1-x0+1)*(z1-z0+1)>256){this.wide.push(i);return;}
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const k=x+','+z,ids=this.bins.get(k);if(ids)ids.push(i);else this.bins.set(k,[i]);
   }
  });
 }
 intersect(ray:THREE.Raycaster):THREE.Intersection[]{
  // Preserve ordinary Three semantics for arbitrary long or invalid queries.
  if(!Number.isFinite(ray.far)||ray.far<ray.near)return ray.intersectObjects(this.meshes,false);
  ray.ray.at(0,this.start);ray.ray.at(ray.far,this.end);
  this.box.makeEmpty().expandByPoint(this.start).expandByPoint(this.end).expandByScalar(1e-6);
  const b=this.box,c=this.cell,x0=Math.floor(b.min.x/c),x1=Math.floor(b.max.x/c),z0=Math.floor(b.min.z/c),z1=Math.floor(b.max.z/c);
  if(!Number.isFinite(x0+x1+z0+z1)||(x1-x0+1)*(z1-z0+1)>256)return ray.intersectObjects(this.meshes,false);
  const seen=this.scratch;seen.clear();for(const i of this.wide)seen.add(i);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)for(const i of this.bins.get(x+','+z)??[])seen.add(i);
  // Preserve original input ordering for equal-distance hits.
  const candidates=[...seen].sort((a,b)=>a-b).filter(i=>this.bounds[i].intersectsBox(b)&&ray.ray.intersectsBox(this.bounds[i])).map(i=>this.meshes[i]);
  return ray.intersectObjects(candidates,false);
 }
}
