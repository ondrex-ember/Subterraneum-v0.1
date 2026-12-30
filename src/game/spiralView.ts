/** The nosings of a spiral stair: a dark line along the lower edge of each tread. Seen from above the treads of a
 * stair in one stone run into a single floor; the line tells them apart. Takes plain numbers: any spiral will do. */
import * as THREE from 'three';

export interface Nosings{
 newel:readonly [number,number];
 /** The treads reach from this radius to that one. */
 inner:number;outer:number;
 /** The lower edge of each tread, degrees from east towards south, and its height. */
 treads:ReadonlyArray<{deg:number;y:number}>;
}
const WIDE=.04,ABOVE=.004;

export function nosingGeometry({newel:[cx,cz],inner,outer,treads}:Nosings):THREE.BufferGeometry{
 const corners:number[]=[];
 for(const {deg,y} of treads){
  const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180);
  // out along the edge, and a little way onto the tread (towards the rising angle)
  const at=(r:number,on:number)=>[cx+c*r-s*on,y+ABOVE,cz+s*r+c*on];
  const a=at(inner,0),b=at(outer,0),d=at(inner,WIDE),e=at(outer,WIDE);
  corners.push(...a,...d,...e,...a,...e,...b);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
 g.computeVertexNormals();
 return g;
}
