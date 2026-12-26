/** Stable anchors, painted alpha-cutout foliage and fauna. Three-dimensional
 * structure stays in the chunk mesh, while small readable details are sprites.
 */
import * as THREE from 'three';
import {DungeonSpriteAtlas} from '../dungeonSprites';
import type {EcologyAnchor} from './caveEcology';
import type {ForageAnchor} from './caveForage';
type RenderAnchor=EcologyAnchor|ForageAnchor;
export interface EcologyNode{count:number;update(time:number,camX?:number,camZ?:number):void;dispose():void;}
const uprightWildlife=new Set(['frog','snake']);
const crawlerWildlife=new Set(['spider','beetle','centipede']);
const scales:Record<RenderAnchor['kind'],readonly [number,number]>={
 harvest_mushrooms:[.82,.52],harvest_stones:[.95,.68],harvest_root:[.95,.72],dry_moss:[.94,.72],resin_root:[.8,.85],
 root:[.94,1.22],mushroom:[.84,.56],glow_mushroom:[.76,.50],flower:[.44,.52],moss:[.78,.44],lichen:[.72,.62],
 firefly:[.12,.12],frog:[.42,.28],snake:[.62,.26],spider:[.30,.30],beetle:[.22,.22],centipede:[.38,.24],
};
export class CaveEcologyRenderer{
 private readonly atlas=new DungeonSpriteAtlas();
 private disposed=false;
 create(parent:THREE.Group,anchors:readonly EcologyAnchor[],forage:readonly ForageAnchor[]=[]):EcologyNode|null{
  if(this.disposed||anchors.length+forage.length===0)return null;
  const group=new THREE.Group();group.name='generated cave ecology';parent.add(group);
  const dummy=new THREE.Object3D();
  const batches:{mesh:THREE.InstancedMesh;items:RenderAnchor[];animated:boolean}[]=[];
  const add=(name:string,items:RenderAnchor[],cross:boolean,glow:boolean|'soft',animated:boolean)=>{
   if(!items.length)return;
   const mesh=this.atlas.batch(items.map(i=>i.kind),cross,glow);
   mesh.name=name;if(animated)mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   group.add(mesh);batches.push({mesh,items,animated});
  };
  add('flora/cross',[...anchors.filter(a=>['root','mushroom','flower'].includes(a.kind)),...forage.filter(a=>a.kind!=='dry_moss'&&a.kind!=='harvest_stones')],true,false,false);
  add('flora/decals',[...anchors.filter(a=>a.kind==='moss'||a.kind==='lichen'),...forage.filter(a=>a.kind==='dry_moss'||a.kind==='harvest_stones')],false,false,false);
  add('flora/pale-fungi',anchors.filter(a=>a.kind==='glow_mushroom'),true,'soft',false);
  add('wildlife/upright',anchors.filter(a=>uprightWildlife.has(a.kind)),false,false,true);
  add('wildlife/crawlers',anchors.filter(a=>crawlerWildlife.has(a.kind)),false,false,true);
  // Four tiny independent points per existing cluster, still no lights or halos.
  const flyers=anchors.filter(a=>a.kind==='firefly').flatMap(a=>Array.from({length:4},(_,i)=>({...a,phase:a.phase+i*1.71})));
  add('wildlife/fireflies',flyers,true,true,true);
  const update=(time:number,camX?:number,camZ?:number,initial=false)=>{
   const hasCam=camX!==undefined&&camZ!==undefined;
   const localCamX=hasCam?camX-parent.position.x:0;
   const localCamZ=hasCam?camZ-parent.position.z:0;
   for(const {mesh,items,animated} of batches){
    if(!initial&&!animated)continue;
    for(let i=0;i<items.length;i++){
     const a=items[i],{kind,phase}=a,[sx,sy]=scales[kind],t=time*.46+phase;
     const growth='growth' in a?(a.growth??1):1;
     let x=a.x,y=a.y,z=a.z,h=sy*growth,w=sx*growth,yaw=a.angle,rx=0;
     if(kind==='root')y-=h*.5;
     else if(kind==='moss'||kind==='dry_moss'||kind==='harvest_stones'){rx=-Math.PI/2;y+=.008;}
     else if(kind==='lichen')y+=.02;
     else if(kind==='firefly'){
      x+=Math.sin(t*1.13)*.45;z+=Math.cos(t*1.31)*.42;y+=Math.sin(t*.85+phase)*.24;
      w=h=.09+.055*Math.pow(Math.max(0,Math.sin(time*1.7+phase)),2);
     }else if(crawlerWildlife.has(kind)){
      const radius=.19,dx=Math.cos(t)*radius,dz=-Math.sin(t*.9)*radius*.9;
      x+=Math.sin(t)*radius;z+=Math.cos(t*.9)*radius;y+=.024;
      rx=-Math.PI/2;
      yaw=kind==='centipede'?Math.atan2(-dz,dx):Math.atan2(-dx,-dz);
      w*=1+.04*Math.sin(time*8+phase);
     }else if(uprightWildlife.has(kind)){
      const radius=kind==='snake'?.26:.19,dx=Math.cos(t)*radius,dz=-Math.sin(t*.9)*radius*.9;
      x+=Math.sin(t)*radius;z+=Math.cos(t*.9)*radius;y+=h*.42;
      if(kind==='frog')y+=Math.pow(Math.max(0,Math.sin(t*2.2)),10)*.10;
      yaw=hasCam?Math.atan2(localCamX-x,localCamZ-z):t;
      w*=1+.035*Math.sin(time*5+phase);
      if(kind==='snake'&&dx*Math.cos(yaw)-dz*Math.sin(yaw)<0)w=-w;
     }else y+=h*.45;
     dummy.position.set(x,y,z);dummy.rotation.set(rx,yaw,0,'YXZ');dummy.scale.set(w,h,Math.abs(w));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(initial){mesh.computeBoundingSphere();if(animated&&mesh.boundingSphere)mesh.boundingSphere.radius+=1;}
   }
  };
  update(0,undefined,undefined,true);
  return {count:anchors.length+forage.length,update:(time:number,camX?:number,camZ?:number)=>update(time,camX,camZ,false),dispose:()=>{parent.remove(group);for(const {mesh} of batches){mesh.geometry.dispose();mesh.dispose();}}};
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.atlas.dispose();}
}
