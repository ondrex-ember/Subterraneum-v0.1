/** Art Pass 04 decorative, non-colliding geometry for historic crypt and grove.
 * True three-dimensional silhouettes and authored surface materials.
 */
import * as THREE from 'three';
import type { SharedPropMaterials } from './gothicVaultGeo';

function box(g:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);
  g.add(mesh);
  return mesh;
}

/** Golden: a worn mining pick built from shared medieval prop materials, lying along z with its head towards -z.
 * `hooked` bends the two points back towards the haft, as one sees on a pick that hangs or stands. */
export function createAbandonedPickaxe(mats:SharedPropMaterials,hooked=false):THREE.Group {
  const g=new THREE.Group();
  g.name='abandoned mining pick';
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(.040,.055,1.12,8),mats.oakWood);
  handle.rotation.x=Math.PI/2;
  handle.position.set(0,.086,.05);
  g.add(handle);
  // Forged, slightly down-curving pointed head, thickness extruded in the vertical axis.
  const profile=new THREE.Shape();
  profile.moveTo(-.52,-.12);
  profile.lineTo(-.36,-.16);profile.lineTo(-.13,-.09);
  profile.lineTo(.11,-.09);profile.lineTo(.36,-.16);
  profile.lineTo(.52,-.12);profile.lineTo(.38,.035);
  profile.lineTo(.17,.072);profile.lineTo(-.17,.072);
  profile.lineTo(-.38,.035);profile.closePath();
  const head=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:.085,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelSegments:1}),mats.forgedIron);
  if(hooked)head.geometry.rotateZ(Math.PI);
  head.rotation.x=Math.PI/2;head.position.set(0,.146,-.45);
  g.add(head);
  const collar=new THREE.Mesh(new THREE.CylinderGeometry(.082,.082,.14,8),mats.steelBlade);
  collar.rotation.x=Math.PI/2;collar.position.set(0,.095,-.42);g.add(collar);
  return g;
}

/** A shallow irregular patch, feathered at the boundary with vertex alpha. */
export function createPuddleGeometry(width:number,depth:number,seed:number):THREE.BufferGeometry {
  const n=14;
  const pos:number[]=[0,0,0], uv:number[]=[0.5,0.5], col:number[]=[1,1,1,0.82], indices:number[]=[];
  const shape=Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n;
    return {a,r:0.82+0.13*Math.sin(i*2.7+seed*3.1)+0.05*Math.cos(i*4.8+seed)};
  });
  for(const radius of [0.76,1]) {
    shape.forEach(({a,r})=>{
      const x=Math.cos(a)*r*width*radius/2;
      const z=Math.sin(a)*r*depth*radius/2;
      pos.push(x,0,z); uv.push(x/width+0.5,z/depth+0.5); col.push(1,1,1,radius<1?0.76:0);
    });
  }
  for(let i=0;i<n;i++){
    const a=1+i,b=1+(i+1)%n,c=1+n+i,d=1+n+(i+1)%n;
    indices.push(0,b,a,a,b,c,b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,4));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

/** Heavy stone chest tomb, its long dimension parallel to the corridor wall. */
export function createCryptSarcophagus(mats:SharedPropMaterials):THREE.Group{
  const g=new THREE.Group();
  g.name='crypt-sarcophagus';
  box(g,1.66,0.12,0.68,0,0.06,0,mats.stoneDark);
  box(g,1.54,0.40,0.60,0,0.31,0,mats.stoneCarved);
  box(g,1.64,0.10,0.70,0,0.53,0,mats.stoneDark);
  // Slightly pitched beveled slab, extruded in the vertical direction.
  const profile=new THREE.Shape();
  profile.moveTo(-0.80,-0.29); profile.lineTo(-0.69,-0.35); profile.lineTo(0.69,-0.35);
  profile.lineTo(0.80,-0.29); profile.lineTo(0.80,0.29); profile.lineTo(0.69,0.35);
  profile.lineTo(-0.69,0.35); profile.lineTo(-0.80,0.29); profile.closePath();
  const lid=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:0.08,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:0.035,bevelThickness:0.035}),mats.stoneCarved);
  lid.rotation.x=-Math.PI/2; lid.position.y=0.63; g.add(lid);
  // Restrained low relief stone Latin cross on the lid.
  box(g,0.90,0.018,0.065,-0.04,0.755,0,mats.stoneDark);
  box(g,0.065,0.019,0.44,-0.27,0.756,0,mats.stoneDark);
  for(const sx of [-0.62,0.62]){
    box(g,0.07,0.28,0.027,sx,0.32,0.311,mats.stoneDark);
  }
  box(g,1.25,0.048,0.024,0,0.41,0.313,mats.stoneDark);
  box(g,1.25,0.044,0.024,0,0.22,0.313,mats.stoneDark);
  return g;
}

/** Pointed Gothic outline in XY, front side is +Z. */
function archPath(path:THREE.Path,w:number,base:number,shoulder:number,peak:number):void{
  path.moveTo(-w/2,base);path.lineTo(w/2,base);path.lineTo(w/2,shoulder);
  path.quadraticCurveTo(w/2,shoulder+(peak-shoulder)*0.54,0,peak);
  path.quadraticCurveTo(-w/2,shoulder+(peak-shoulder)*0.54,-w/2,shoulder);
  path.lineTo(-w/2,base);path.closePath();
}

/** Real stone arch, iron plated closed portal, riveted straps, central seal. */
export function createSealedCryptGate(mats:SharedPropMaterials,iron:THREE.Material):THREE.Group{
  const g=new THREE.Group(); g.name='crypt-sealed-portal';
  const outer=new THREE.Shape();archPath(outer,2.32,0.02,1.64,2.61);
  const hole=new THREE.Path();archPath(hole,1.76,0.075,1.61,2.31);
  outer.holes.push(hole);
  const surround=new THREE.Mesh(new THREE.ExtrudeGeometry(outer,{depth:0.19,bevelEnabled:true,bevelThickness:0.035,bevelSize:0.035,bevelSegments:1,steps:1}),mats.stoneCarved);
  g.add(surround);
  const doorShape=new THREE.Shape();archPath(doorShape,1.78,0.07,1.63,2.34);
  const door=new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape,{depth:0.13,bevelEnabled:false}),iron);
  door.position.z=0.015;g.add(door);
  box(g,0.05,1.95,0.04,0,1.04,0.16,mats.forgedIron);
  for(const y of [0.48,1.18,1.78]){
    box(g,1.68,0.12,0.065,0,y,0.20,mats.forgedIron);
    for(const x of [-0.73,-0.42,0.42,0.73]){
      const rivet=new THREE.Mesh(new THREE.SphereGeometry(0.035,7,5),mats.forgedIron);
      rivet.scale.z=0.65;rivet.position.set(x,y,0.25);g.add(rivet);
    }
  }
  // Old seal in a bronze bezel; no bright emissive gem.
  const bezel=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.045,12),mats.brassGold);
  bezel.rotation.x=Math.PI/2;bezel.position.set(0,1.34,0.24);g.add(bezel);
  const sealMat=new THREE.MeshStandardMaterial({color:0x55221c,roughness:0.8,emissive:0x542019,emissiveIntensity:0.13});
  const seal=new THREE.Mesh(new THREE.CylinderGeometry(0.115,0.115,0.045,10),sealMat);
  seal.rotation.x=Math.PI/2;seal.position.set(0,1.34,0.277);g.add(seal);
  box(g,0.025,0.15,0.026,0,1.34,0.308,mats.brassGold);
  box(g,0.13,0.025,0.026,0,1.34,0.309,mats.brassGold);
  return g;
}

/** Low flush oak access hatch with hinge bands. */
export function createOutdoorHatch(mats:SharedPropMaterials):THREE.Group {
  const g=new THREE.Group();g.name='grove-hatch';
  box(g,1.64,0.10,1.38,0,0.018,0,mats.stoneDark);
  for(let i=0;i<5;i++){
    const pl=box(g,0.274,0.085,1.13,-0.57+i*0.285,0.084,0,mats.oakWood);
    pl.rotation.y=i%2===0?0.002:-0.002;
  }
  for(const z of [-0.40,0.38]){
    box(g,1.43,0.031,0.10,0,0.135,z,mats.forgedIron);
    for(const x of [-0.60,-0.28,0.28,0.60]){
      const r=new THREE.Mesh(new THREE.SphereGeometry(0.025,6,4),mats.forgedIron);
      r.scale.y=0.55;r.position.set(x,0.16,z);g.add(r);
    }
  }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.092,0.018,6,12),mats.forgedIron);
  ring.rotation.x=Math.PI/2; ring.position.set(0,0.152,0.23);g.add(ring);
  return g;
}

/** Small wayside lantern shrine with open four-sided miniature Gothic arcade. */
export function createGroveShrine(mats:SharedPropMaterials):THREE.Group{
  const g=new THREE.Group();g.name='grove-shrine';
  box(g,0.94,0.15,0.94,0,0.075,0,mats.stoneDark);
  box(g,0.73,0.11,0.73,0,0.205,0,mats.stoneCarved);
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.21,1.24,8),mats.stoneCarved);
  shaft.position.y=0.88;g.add(shaft);
  box(g,0.56,0.14,0.56,0,1.56,0,mats.stoneDark);
  box(g,0.63,0.10,0.63,0,1.66,0,mats.stoneCarved);
  for(const x of [-0.25,0.25])for(const z of [-0.25,0.25]){
    box(g,0.11,0.47,0.11,x,1.94,z,mats.stoneCarved);
  }
  box(g,0.63,0.13,0.63,0,2.19,0,mats.stoneDark);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(0.52,0.48,4),mats.stoneCarved);
  roof.rotation.y=Math.PI/4;roof.position.y=2.49;g.add(roof);
  box(g,0.05,0.30,0.05,0,2.87,0,mats.forgedIron);
  box(g,0.23,0.045,0.045,0,2.91,0,mats.forgedIron);
  // Wax candle remains inside the arcade, not a solid yellow cube.
  const wax=new THREE.MeshStandardMaterial({color:0xc3a36a,roughness:.88});
  const candle=new THREE.Mesh(new THREE.CylinderGeometry(0.047,0.055,0.20,8),wax);
  candle.position.y=1.81;g.add(candle);
  return g;
}

/** Mathematical crescent, so the sky shows through its curved inner edge. */
export function createCrescentGeometry(radius=1.04):THREE.ShapeGeometry{
  const d=radius*0.62, theta=Math.acos(d/(2*radius));
  const s=new THREE.Shape();
  s.absarc(0,0,radius,theta,2*Math.PI-theta,false);
  s.absarc(d,0,radius,Math.PI+theta,Math.PI-theta,true);
  s.closePath();
  return new THREE.ShapeGeometry(s,32);
}
