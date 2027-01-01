/** Golden: how close a place in a loaded model comes to what is built there, and what lies underfoot. For the guard of
 * the floors and stairs: the eye must nowhere come nearer to a wall, rail or beam than the lens cuts (the picture
 * flickers there), whatever model the floor is laid over. No drawing; the model is only read. */
import * as THREE from 'three';

export interface ModelClearance{
 /** Metres from the point to the nearest face of the model; `reach` when there is none nearer. */
 near:(x:number,y:number,z:number)=>number;
 /** The height of the highest face under or over x,z between y-down and y+up; undefined when there is none. */
 under:(x:number,z:number,y:number,down?:number,up?:number)=>number|undefined;
}

/** `roots` hold the model in the numbers it is asked in. Only faces between the heights of `band` are kept. */
export function modelClearance(roots:readonly THREE.Object3D[],band:readonly [number,number],reach=.45,cell=.5):ModelClearance{
 const cells=new Map<string,{t:THREE.Triangle;box:THREE.Box3}[]>();
 for(const root of roots){
  root.updateMatrixWorld(true);
  root.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
   const at=mesh.geometry.getAttribute('position'),index=mesh.geometry.getIndex(),n=index?index.count:at.count;
   for(let i=0;i<n;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(at,index?index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));
    const box=new THREE.Box3().setFromPoints([a,b,c]);
    if(box.max.y<band[0]||box.min.y>band[1])continue;
    const face={t:new THREE.Triangle(a,b,c),box:box.expandByScalar(reach)};
    for(let x=Math.floor(box.min.x/cell);x<=Math.floor(box.max.x/cell);x++)
     for(let z=Math.floor(box.min.z/cell);z<=Math.floor(box.max.z/cell);z++){
      const key=x+','+z,list=cells.get(key);
      if(list)list.push(face);else cells.set(key,[face]);
     }
   }
  });
 }
 const faces=(x:number,z:number)=>cells.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[];
 const p=new THREE.Vector3(),q=new THREE.Vector3(),bary=new THREE.Vector3(),flat=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
 const level=new THREE.Triangle(flat[0],flat[1],flat[2]);
 return {
  near:(x,y,z)=>{
   p.set(x,y,z);let best=reach;
   for(const {t,box} of faces(x,z))if(box.containsPoint(p))best=Math.min(best,t.closestPointToPoint(p,q).distanceTo(p));
   return best;
  },
  under:(x,z,y,down=.2,up=.07)=>{
   let best:number|undefined;
   for(const {t} of faces(x,z)){
    flat[0].set(t.a.x,0,t.a.z);flat[1].set(t.b.x,0,t.b.z);flat[2].set(t.c.x,0,t.c.z);
    // an upright face covers no ground
    if(level.getArea()<1e-9||!level.getBarycoord(p.set(x,0,z),bary)||Math.min(bary.x,bary.y,bary.z)<-1e-6)continue;
    const h=bary.x*t.a.y+bary.y*t.b.y+bary.z*t.c.y;
    if(h>=y-down&&h<=y+up&&(best===undefined||h>best))best=h;
   }
   return best;
  },
 };
}
