/** Stable anchors, painted alpha-cutout foliage and fauna. Three-dimensional
 * structure stays in the chunk mesh, while small readable details are sprites.
 */
import * as THREE from 'three';
import {DungeonSpriteAtlas} from '../dungeonSprites';
import type {EcologyAnchor} from './caveEcology';
import type {ForageAnchor} from './caveForage';
type RenderAnchor=EcologyAnchor|ForageAnchor;
export interface EcologyNode{count:number;update(time:number):void;dispose():void;}
const dynamic=new Set(['firefly','frog','snake','spider','beetle','centipede']);
const scales:Record<RenderAnchor['kind'],readonly [number,number]>={
 harvest_mushrooms:[.82,.52],harvest_stones:[.95,.68],harvest_root:[.95,.72],dry_moss:[.94,.72],resin_root:[.8,.85],
 root:[.94,1.22],mushroom:[.84,.56],glow_mushroom:[.76,.50],flower:[.44,.52],moss:[.78,.44],lichen:[.72,.62],
 firefly:[.12,.12],frog:[.42,.28],snake:[.62,.26],spider:[.29,.17],beetle:[.22,.14],centipede:[.38,.13],
};
export class CaveEcologyRenderer{
 private readonly atlas=new DungeonSpriteAtlas();
 private disposed=false;
 create(parent:THREE.Group,anchors:readonly EcologyAnchor[],forage:readonly ForageAnchor[]=[]):EcologyNode|null{
  if(this.disposed||anchors.length+forage.length===0)return null;
  const group=new THREE.Group();group.name='generated cave ecology';parent.add(group);
  const dummy=new THREE.Object3D();
  const batches:{mesh:THREE.InstancedMesh;items:RenderAnchor[];animated:boolean}[]=[];
  const add=(name:string,items:RenderAnchor[],cross:boolean,glow:boolean,animated:boolean)=>{
   if(!items.length)return;
   const mesh=this.atlas.batch(items.map(i=>i.kind),cross,glow);
   mesh.name=name;if(animated)mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   group.add(mesh);batches.push({mesh,items,animated});
  };
  add('flora/cross',[...anchors.filter(a=>['root','mushroom','flower'].includes(a.kind)),...forage.filter(a=>a.kind!=='dry_moss'&&a.kind!=='harvest_stones')],true,false,false);
  add('flora/decals',[...anchors.filter(a=>a.kind==='moss'||a.kind==='lichen'),...forage.filter(a=>a.kind==='dry_moss'||a.kind==='harvest_stones')],false,false,false);
  add('flora/pale-fungi',anchors.filter(a=>a.kind==='glow_mushroom'),true,false,false);
  add('wildlife/cards',anchors.filter(a=>dynamic.has(a.kind)&&a.kind!=='firefly'),true,false,true);
  // Four tiny independent points per existing cluster, still no lights or halos.
  const flyers=anchors.filter(a=>a.kind==='firefly').flatMap(a=>Array.from({length:4},(_,i)=>({...a,phase:a.phase+i*1.71})));
  add('wildlife/fireflies',flyers,true,true,true);
  const update=(time:number,initial=false)=>{
   for(const {mesh,items,animated} of batches){
    if(!initial&&!animated)continue;
    for(let i=0;i<items.length;i++){
     const a=items[i],{kind,phase}=a,[sx,sy]=scales[kind],t=time*.46+phase;
     const growth='growth' in a?(a.growth??1):1;
     let x=a.x,y=a.y,z=a.z,h=sy*growth,w=sx*growth,yaw=a.angle,rx=0;
     if(kind==='root')y-=h*.5;
     else if(kind==='moss'||kind==='dry_moss'||kind==='harvest_stones'){rx=-Math.PI/2;y+=.008;}
     else if(kind==='lichen')y+=.02;
     else if(kind==='firefly'){x+=Math.sin(t*1.13)*.45;z+=Math.cos(t*1.31)*.42;y+=Math.sin(t*.85+phase)*.24;w=h=.09+.055*Math.pow(Math.max(0,Math.sin(time*1.7+phase)),2);}
     else if(animated){
      const radius=kind==='snake'?.26:.19;x+=Math.sin(t)*radius;z+=Math.cos(t*.9)*radius;y+=h*.38;
      if(kind==='frog')y+=Math.pow(Math.max(0,Math.sin(t*2.2)),10)*.10;
      yaw=t;w*=1+.04*Math.sin(time*5+phase);
     }else y+=h*.45;
     dummy.position.set(x,y,z);dummy.rotation.set(rx,yaw,0);dummy.scale.set(w,h,w);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(initial){mesh.computeBoundingSphere();if(animated&&mesh.boundingSphere)mesh.boundingSphere.radius+=1;}
   }
  };
  update(0,true);
  return {count:anchors.length+forage.length,update,dispose:()=>{parent.remove(group);for(const {mesh} of batches){mesh.geometry.dispose();mesh.dispose();}}};
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.atlas.dispose();}
}
