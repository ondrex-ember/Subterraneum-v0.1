import * as THREE from 'three';

/** Things for the water: the stone basin with its dripping tap, the cellarer's kettle and the ice of Glacies.
 * The back of the basin is at z=0 and it reaches into +z. */
/** How high the basin hangs above the floor; its foot grows by as much. */
export const BASIN_LIFT=.14;
export function createWashBasin(stone:THREE.Material,iron:THREE.Material,water:THREE.Material):{root:THREE.Group;drop:THREE.Mesh}{
 const root=new THREE.Group();root.name='wash_basin';
 const add=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);root.add(m);return m;
 };
 add(new THREE.BoxGeometry(.86,.92,.1),stone,0,1.12,.05);
 add(new THREE.BoxGeometry(.98,.09,.16),stone,0,1.62,.08);
 add(new THREE.CylinderGeometry(.46,.24,.26,16,1,true,-Math.PI/2,Math.PI),stone,0,.82,.09);
 add(new THREE.TorusGeometry(.45,.045,6,18,Math.PI),stone,0,.955,.09).rotation.x=Math.PI/2;
 add(new THREE.CircleGeometry(.41,18,Math.PI,Math.PI),water,0,.93,.09).rotation.x=-Math.PI/2;
 add(new THREE.CylinderGeometry(.1,.16,.7+BASIN_LIFT,10),stone,0,.35-BASIN_LIFT/2,.2);
 // The tap: a plate on the wall, the pipe, its key above and the mouth below
 add(new THREE.CylinderGeometry(.12,.12,.03,12),iron,0,1.34,.115).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(.05,.05,.28,8),iron,0,1.34,.24).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(.042,.032,.13,8),iron,0,1.29,.38);
 add(new THREE.CylinderGeometry(.018,.018,.1,6),iron,0,1.42,.3);
 add(new THREE.TorusGeometry(.055,.019,6,12),iron,0,1.51,.3);
 const drop=add(new THREE.SphereGeometry(.017,8,6),new THREE.MeshBasicMaterial({color:0xbfe6f0}),0,1.22,.38);
 drop.name='basin_drop';drop.scale.y=1.6;
 return {root,drop};
}
export const DROP_TOP=1.22,DROP_BOTTOM=.93;

export function createKettle(iron:THREE.Material,water:THREE.Material):THREE.Group{
 const root=new THREE.Group();root.name='kettle';
 const add=(geo:THREE.BufferGeometry,mat:THREE.Material,y:number)=>{const m=new THREE.Mesh(geo,mat);m.position.y=y;root.add(m);return m;};
 add(new THREE.SphereGeometry(.24,16,12,0,Math.PI*2,Math.PI*.22,Math.PI*.78),iron,.24);
 add(new THREE.TorusGeometry(.155,.024,6,18),iron,.425).rotation.x=Math.PI/2;
 add(new THREE.CircleGeometry(.14,18),water,.41).rotation.x=-Math.PI/2;
 add(new THREE.TorusGeometry(.19,.013,6,18,Math.PI),iron,.4);
 return root;
}

/** A small crazed pane, the same for every square. */
function iceTexture():THREE.DataTexture{
 const n=64,data=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){const v=168+((i*2654435761>>>0)>>27);data.set([v,v+8,v+14,255],i*4);}
 const line=(x0:number,y0:number,x1:number,y1:number)=>{
  for(let k=0;k<=80;k++){const x=Math.round(x0+(x1-x0)*k/80),y=Math.round(y0+(y1-y0)*k/80);if(x>=0&&y>=0&&x<n&&y<n)data.set([252,255,255,255],(y*n+x)*4);}
 };
 line(4,12,26,30);line(26,30,22,54);line(26,30,48,26);line(48,26,61,40);line(48,26,52,4);line(22,54,40,63);
 const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
 return t;
}
export function createIceMaterial():THREE.MeshStandardMaterial{
 return new THREE.MeshStandardMaterial({map:iceTexture(),color:0xd7f0f7,roughness:.16,metalness:.08,emissive:0x2b6377,emissiveIntensity:.42,transparent:true,opacity:.72,depthWrite:false});
}
/** One pane over each frozen square. */
export function createIce(cells:readonly string[],size:number,geo:THREE.BufferGeometry,mat:THREE.Material,
 heightAt:(x:number,y:number)=>number=()=>.045):THREE.Group{
 const root=new THREE.Group();root.name='ice';
 for(const c of cells){
  const [x,y]=c.split(',').map(Number),m=new THREE.Mesh(geo,mat);
  m.rotation.x=-Math.PI/2;m.position.set((x+.5)*size,heightAt(x,y),(y+.5)*size);root.add(m);
 }
 return root;
}
