/** GOLDEN: a body wound in web (docs/ARANEA.md). Strands round any standing figure; give it its
 * height and width in metres. Pure geometry, no texture. */
import * as THREE from 'three';
export function createWebWrap(height:number,width:number):{mesh:THREE.LineSegments;dispose():void}{
 const points:number[]=[],r=width*.42,turns=7,steps=20;
 const at=(a:number,y:number,k=1)=>[Math.cos(a)*r*k,y,Math.sin(a)*r*k];
 // two counter-wound spirals and a few stays to the floor
 for(const way of [1,-1])for(let i=0;i<turns*steps;i++){
  const t=i/(turns*steps),u=(i+1)/(turns*steps),bulge=(v:number)=>.72+Math.sin(v*Math.PI)*.34;
  points.push(...at(way*t*turns*6.283,t*height*.92+.04,bulge(t)),...at(way*u*turns*6.283,u*height*.92+.04,bulge(u)));
 }
 for(let i=0;i<6;i++){const a=i*1.047+.3;points.push(...at(a,height*.6),...at(a,.02,2.1));}
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 const material=new THREE.LineBasicMaterial({color:0xdfe6dc,transparent:true,opacity:.75});
 const mesh=new THREE.LineSegments(geometry,material);
 return {mesh,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
