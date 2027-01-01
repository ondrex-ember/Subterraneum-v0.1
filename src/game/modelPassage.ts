/** Golden: a way cut through a wall, rail or balustrade of a loaded model, without going back to its author. What lies
 * inside the boxes is taken out of the meshes, triangle by triangle, cut clean at the faces of the box; a stone post
 * closes an end left standing. Boxes are in the metres of the model (x0,x1,y0,y1,z0,z1). */
import * as THREE from 'three';

export type Box=readonly [number,number,number,number,number,number];

/** A corner of a piece: where it is in the model and how much of each corner of the triangle it was cut from. */
interface Corner{p:number[];w:number[]}

/** The part of a polygon where `side*(p[axis]-at)` is not below nothing, and the rest of it. */
function split(poly:readonly Corner[],axis:number,at:number,side:1|-1):[Corner[],Corner[]]{
 const out:Corner[]=[],rest:Corner[]=[];
 poly.forEach((a,i)=>{
  const b=poly[(i+1)%poly.length],da=side*(a.p[axis]-at),db=side*(b.p[axis]-at);
  (da>=0?out:rest).push(a);
  if((da>=0)!==(db>=0)){
   const t=da/(da-db),mid=(u:number[],v:number[])=>u.map((x,k)=>x+(v[k]-x)*t),c={p:mid(a.p,b.p),w:mid(a.w,b.w)};
   out.push(c);rest.push(c);
  }
 });
 return [out,rest];
}
/** What is left of a polygon outside the box, in convex pieces. */
function outside(poly:Corner[],box:Box):Corner[][]{
 const pieces:Corner[][]=[];let rest=poly;
 for(let axis=0;axis<3&&rest.length>2;axis++)for(const [at,side] of [[box[axis*2],-1],[box[axis*2+1],1]] as const){
  const [out,inner]=split(rest,axis,at,side);
  if(out.length>2)pieces.push(out);
  rest=inner;
  if(rest.length<3)break;
 }
 return pieces;
}
const touches=(poly:readonly Corner[],box:Box):boolean=>[0,1,2].every(axis=>
 poly.some(c=>c.p[axis]>box[axis*2])&&poly.some(c=>c.p[axis]<box[axis*2+1]));

/** The mesh's geometry with the boxes taken out of it, or null when none of it is in them. `place` takes the mesh's
 * points into the model. The given geometry stays as it was. */
export function cutGeometry(geometry:THREE.BufferGeometry,place:THREE.Matrix4,boxes:readonly Box[]):THREE.BufferGeometry|null{
 const at=geometry.getAttribute('position'),index=geometry.getIndex(),count=index?index.count:at.count;
 const bounds=new THREE.Box3().setFromBufferAttribute(at as THREE.BufferAttribute),back=place.clone().invert();
 // the boxes in the mesh's own numbers, so that the many triangles far from them cost next to nothing
 const own=boxes.map(([x0,x1,y0,y1,z0,z1])=>new THREE.Box3(new THREE.Vector3(x0,y0,z0),new THREE.Vector3(x1,y1,z1)).applyMatrix4(back));
 const near=boxes.filter((_,i)=>bounds.intersectsBox(own[i])),reach=own.filter(b=>bounds.intersectsBox(b));
 if(!near.length)return null;
 const indices:number[]=[],added:{from:number[];w:number[]}[]=[],v=new THREE.Vector3(),span=new THREE.Box3(),p=new THREE.Vector3();
 let changed=false;
 for(let i=0;i<count;i+=3){
  const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
  span.makeEmpty();
  for(const n of [a,b,c])span.expandByPoint(p.fromBufferAttribute(at,n));
  if(!reach.some(box=>box.intersectsBox(span))){indices.push(a,b,c);continue;}
  const from=[a,b,c];
  const whole:Corner[]=from.map((n,k)=>({p:v.fromBufferAttribute(at,n).applyMatrix4(place).toArray(),w:[+(k===0),+(k===1),+(k===2)]}));
  if(!near.some(box=>touches(whole,box))){indices.push(a,b,c);continue;}
  changed=true;
  let pieces=[whole];
  for(const box of near)pieces=pieces.flatMap(piece=>touches(piece,box)?outside(piece,box):[piece]);
  for(const piece of pieces){
   const ids=piece.map(c=>{added.push({from,w:c.w});return at.count+added.length-1;});
   for(let k=2;k<ids.length;k++)indices.push(ids[0],ids[k-1],ids[k]);
  }
 }
 if(!changed)return null;
 const cut=new THREE.BufferGeometry(),total=at.count+added.length;
 for(const [name,old] of Object.entries(geometry.attributes)){
  const source=(old as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute?(old as THREE.InterleavedBufferAttribute).data.array:(old as THREE.BufferAttribute).array;
  const Kind=source.constructor as new (n:number)=>THREE.TypedArray;
  const next=new THREE.BufferAttribute(new Kind(total*old.itemSize),old.itemSize,old.normalized);
  // the old points are taken over as they are stored, the new ones mixed from the corners they were cut from
  if(!(old as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)next.array.set(source);
  else for(let c=0;c<old.itemSize;c++)for(let i=0;i<at.count;i++)next.setComponent(i,c,old.getComponent(i,c));
  for(let c=0;c<old.itemSize;c++)added.forEach(({from,w},i)=>next.setComponent(at.count+i,c,w[0]*old.getComponent(from[0],c)+w[1]*old.getComponent(from[1],c)+w[2]*old.getComponent(from[2],c)));
  cut.setAttribute(name,next);
 }
 cut.setIndex(indices);
 return cut;
}

/** Cuts the boxes out of every mesh under `root`, whose own frame is the model's; with `of`, only out of the meshes
 * of that stuff (by the name of the material). Gives the new geometries that the meshes carry from now on. */
export function cutModel(root:THREE.Object3D,boxes:readonly Box[],of?:(stuff:string)=>boolean):THREE.BufferGeometry[]{
 root.updateMatrixWorld(true);
 const back=root.matrixWorld.clone().invert(),made:THREE.BufferGeometry[]=[];
 root.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh||of&&!of((mesh.material as THREE.Material).name))return;
  const cut=cutGeometry(mesh.geometry,back.clone().multiply(mesh.matrixWorld),boxes);
  if(cut){mesh.geometry=cut;made.push(cut);}
 });
 return made;
}

/** A post of dressed stone with its cap, standing on nothing's height at 0, for the end of a cut rail. Its texture
 * runs by the metre. */
export function endPost(height:number,wide:number,deep:number):THREE.BufferGeometry[]{
 const block=(w:number,h:number,d:number,y:number)=>{
  const g=new THREE.BoxGeometry(w,h,d),uv=g.getAttribute('uv'),n=g.getAttribute('normal');
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(Math.abs(n.getX(i))>.5?d:w),uv.getY(i)*(Math.abs(n.getY(i))>.5?d:h));
  return g.translate(0,y+h/2,0);
 };
 return [block(wide,height-.08,deep,0),block(wide+.06,.08,deep+.06,height-.08)];
}
