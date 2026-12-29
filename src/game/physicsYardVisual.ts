/** Draws the test yard from the same blocks the body bumps into. */
import * as THREE from 'three';
import {DUMMIES,YARD,YARD_SIGNS} from './physicsYard';
import {BUILDS} from './stoneThrow';

function sign(text:string,textures:THREE.Texture[]):THREE.Sprite{
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
 const g=canvas.getContext('2d')!;
 g.fillStyle='rgba(20,16,12,.82)';g.fillRect(0,0,512,96);
 g.fillStyle='#f2e3c2';g.font='bold 52px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;textures.push(map);
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,fog:false}));
 sprite.scale.set(1.2,.225,1);
 return sprite;
}

export function buildPhysicsYard():THREE.Group{
 const group=new THREE.Group();group.name='Physics test yard';
 const stone=new THREE.MeshStandardMaterial({color:0x9c968a,roughness:.95,emissive:0x23211d});
 const wood=new THREE.MeshStandardMaterial({color:0x8a6236,roughness:.9,emissive:0x1d140b});
 const edge=new THREE.LineBasicMaterial({color:0x241c12});
 for(const o of YARD){
  const low=o.bottom??0,box=new THREE.BoxGeometry(o.x1-o.x0,o.top-low,o.z1-o.z0);
  const mesh=new THREE.Mesh(box,o.wood?wood:stone);
  mesh.position.set((o.x0+o.x1)/2,(low+o.top)/2,(o.z0+o.z1)/2);
  const lines=new THREE.LineSegments(new THREE.EdgesGeometry(box),edge);
  mesh.add(lines);group.add(mesh);
 }
 // straw men of the very measures a stone strikes: the post above stands for the legs
 const straw=new THREE.MeshStandardMaterial({color:0xc2a35a,roughness:1,emissive:0x2b220f});
 const sack=new THREE.MeshStandardMaterial({color:0xb08a5e,roughness:1,emissive:0x271c10});
 const [,trunk,head]=BUILDS.man;
 for(const d of DUMMIES){
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(trunk.r,trunk.r*.82,trunk.to-trunk.from,10),straw);
  torso.position.set(d.x,(trunk.from+trunk.to)/2,d.z);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(head.r,10,8),sack);
  skull.position.set(d.x,(head.from+head.to)/2,d.z);
  group.add(torso,skull);
 }
 const textures:THREE.Texture[]=[];
 for(const s of YARD_SIGNS){const label=sign(s.text,textures);label.position.set(s.x,s.y,s.z);group.add(label);}
 group.userData.silvaTextures=textures;
 return group;
}
