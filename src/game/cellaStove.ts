/** Cella: a single, static, late-Gothic tiled stove. No new facility, light or game state. */
import * as THREE from 'three';

export const CELLA_STOVE_TILE = { x: 30, y: 4, dir: 3 } as const;
export const CELLA_STOVE_SIZE = { width: .95, height: 1.75, depth: .75 } as const;
// 17 cm north of the grid centre, leaving the foot of the existing bed untouched.
export const CELLA_STOVE_Z_OFFSET = -.17;
export const CELLA_STOVE_WALL_OFFSET = .04;

type Maps = readonly [string, string, string];
const urls: Record<'green0'|'green1'|'green2'|'stone'|'iron', Maps> = {
  green0: [
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_0_base.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_0_rough.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_0_normal.png', import.meta.url).href,
  ],
  green1: [
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_1_base.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_1_rough.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_1_normal.png', import.meta.url).href,
  ],
  green2: [
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_2_base.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_2_rough.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/ceramic_2_normal.png', import.meta.url).href,
  ],
  stone: [
    new URL('../assets/subterraneum/monastery/cella-stove/stone_base.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/stone_rough.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/stone_normal.png', import.meta.url).href,
  ],
  iron: [
    new URL('../assets/subterraneum/monastery/cella-stove/iron_base.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/iron_rough.png', import.meta.url).href,
    new URL('../assets/subterraneum/monastery/cella-stove/iron_normal.png', import.meta.url).href,
  ],
};

/**
 * The model's back is at z=0, front towards +z, feet at y=0.
 * Ownership of materials and textures is transferred to buildMonasteryLevel's
 * existing disposal arrays. No browser image APIs are needed by headless tests.
 */
export function createCellaStove(materials: THREE.Material[], textures: THREE.Texture[]): THREE.Group {
  const parent = new THREE.Group();
  parent.name = 'cella-gothic-tiled-stove';
  const loader = typeof document === 'undefined' ? null : new THREE.TextureLoader();
  const mat = (hex:number, roughness:number, metalness=0, source?:Maps) => {
    const m = new THREE.MeshStandardMaterial({color:hex,roughness,metalness});
    materials.push(m);
    if (loader && source) {
      // Asynchronous arrival is safe: fallback colours remain until each map arrives.
      const [base, rough, normal] = source;
      const load = (u:string, colour:boolean, ready:(t:THREE.Texture)=>void) => {
        const t = loader.load(u, loaded=>{ready(loaded);m.needsUpdate=true;},undefined,()=>{});
        t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 4;
        textures.push(t);
      };
      load(base,true,t=>{m.map=t;m.color.set(0xffffff);});
      load(rough,false,t=>{m.roughnessMap=t;m.roughness=1;});
      load(normal,false,t=>{m.normalMap=t;});
      m.normalScale.set(.38,.38);
    }
    return m;
  };
  const glaze=[mat(0x303d23,.43,0,urls.green0),mat(0x39462c,.45,0,urls.green1),mat(0x28361e,.41,0,urls.green2)];
  const mortar=mat(0x29251b,.94),rebate=mat(0x424929,.45),relief=mat(0x58613a,.43);
  const lip=mat(0x68704a,.44),chips=mat(0x816341,.88);
  const stone=mat(0x766550,.92,0,urls.stone),iron=mat(0x3a3028,.77,.32,urls.iron);
  const darkIron=mat(0x201c19,.83,.3),rivet=mat(0x514235,.68,.38);
  const group=(p:THREE.Object3D,x=0,y=0,z=0,yaw=0)=>{
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=yaw;p.add(g);return g;
  };
  const mesh=(p:THREE.Object3D,geometry:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0)=>{
    const o=new THREE.Mesh(geometry,m);o.position.set(x,y,z);p.add(o);return o;
  };
  const box=(p:THREE.Object3D,m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>
    mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const bead=(p:THREE.Object3D,m:THREE.Material,r:number,x:number,y:number,z:number)=>
    mesh(p,new THREE.SphereGeometry(r,8,6),m,x,y,z);
  const ring=(p:THREE.Object3D,m:THREE.Material,r:number,t:number,x:number,y:number,z:number)=>
    mesh(p,new THREE.TorusGeometry(r,t,5,20),m,x,y,z);
  const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const line=(p:THREE.Object3D,m:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,r=.0035)=>{
    const delta=b.clone().sub(a);
    const len=delta.length();if(len<1e-6)return;
    const o=mesh(p,new THREE.CylinderGeometry(r,r,len,5),m,
      (a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
    o.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());
  };
  const path=(p:THREE.Object3D,m:THREE.Material,pts:THREE.Vector3[],r=.0035)=>{
    for(let i=1;i<pts.length;i++)line(p,m,pts[i-1],pts[i],r);
  };
  const trim=(p:THREE.Object3D,x:number,y:number,w:number,h:number,z:number,m:THREE.Material)=>{
    for(const s of [-1,1]){
      box(p,m,w,.006,.007,x,y+s*h/2,z);
      box(p,m,.006,h,.007,x+s*w/2,y,z);
    }
  };

  // Slightly irregular joint and proud moulded edges on each separately made tile.
  function tile(face:THREE.Group,x:number,y:number,w:number,h:number,index:number,kind:'plain'|'rose'|'arch') {
    const q=group(face,x,y,.003);
    box(q,mortar,w,h,.016,0,0,0);
    box(q,glaze[index%3],w-.004,h-.004,.018,0,0,.009);
    trim(q,0,0,w-.017,h-.017,.0185,rebate);
    if(kind!=='plain'){
      trim(q,0,0,w-.035,h-.033,.024,relief);
      if(kind==='rose'){
        const r=Math.min(w,h)*.365;
        ring(q,rebate,r,.0035,0,0,.024);
        // Four lobes of the Gothic rosette, each formed by an opposed leaf contour.
        for(let k=0;k<4;k++){
          const a=k*Math.PI/2,dir=(s:number,t:number)=>v(s*Math.cos(a)-t*Math.sin(a),s*Math.sin(a)+t*Math.cos(a),.028);
          for(const s of [-1,1]){
            const pts=Array.from({length:10},(_,i)=>{
              const t=i/9;return dir(r*(.10+.91*t),s*Math.sin(t*Math.PI)*r*.35);
            });
            path(q,relief,pts,.004);
          }
        }
        bead(q,lip,.011,0,0,.030);
      }else{
        const a=w*.39, bottom=-h*.38, spring=-h*.03, peak=h*.41;
        for(const s of [-1,1]){
          const pts=[v(s*a,bottom,.027),v(s*a,spring,.027)];
          for(let i=1;i<=16;i++){const t=i/16;pts.push(v(s*a*(1-t),spring+(peak-spring)*Math.sin(t*Math.PI/2),.027));}
          path(q,relief,pts,.004);
          const inner=Array.from({length:11},(_,i)=>{const t=i/10;return v(s*a*.60*Math.sin(t*Math.PI),spring+(peak-spring)*(.05+.72*t),.029);});
          path(q,relief,inner,.0035);
        }
        ring(q,rebate,Math.min(w,h)*.118,.003,0,-h*.02,.028);
        bead(q,lip,.006,0,h*.29,.029);
      }
    }
    // A few restrained abrasions on corners, independent of the glaze maps.
    if(index%5===1)box(q,chips,.012,.004,.002,-w*.45,-h*.45,.020);
    if(index%7===2)box(q,chips,.004,.013,.002,w*.46,h*.36,.020);
  }

  // Squat dressed-stone footing; no new floor opening or masonry.
  box(parent,stone,.95,.115,.75,0,.0575,.375);
  box(parent,stone,.925,.035,.725,0,.1325,.375);
  for(const x of [-.157,.157])box(parent,mortar,.003,.112,.002,x,.056,.751);
  const lowerZ=.365,lowerD=.63,lowerW=.86,lowerFront=lowerZ+lowerD/2;
  box(parent,mortar,lowerW,.815,lowerD,0,.5625,lowerZ);
  const front=group(parent,0,0,lowerFront);
  for(let row=0;row<4;row++)for(let col=0;col<3;col++)
    tile(front,(col-1)*.282,.255+row*.203,.278,.199,col+row*3,row>=2?'rose':'plain');
  for(const s of [-1,1]){
    const face=group(parent,s*lowerW/2,0,lowerZ,s*Math.PI/2);
    for(let row=0;row<4;row++)for(let col=0;col<2;col++)
      tile(face,(col-.5)*.303,.255+row*.203,.299,.199,row+col*2+(s>0?1:0),row>=1?'rose':'plain');
  }
  // Firebox: closed wrought-iron door, frame, rivets, straps, ring pull.
  const door=group(front,0,.366,.036);
  box(door,darkIron,.445,.414,.022,0,0,0);
  box(door,iron,.398,.373,.027,0,0,.018);
  trim(door,0,0,.372,.348,.034,rivet);
  for(const x of [-.205,.205])for(const y of [-.174,-.087,0,.087,.174])bead(door,rivet,.0065,x,y,.033);
  for(const y of [-.112,.108]){
    box(door,rivet,.287,.025,.012,.056,y,.041);
    for(const x of [-.07,.05,.17])bead(door,darkIron,.0064,x,y,.049);
    const hinge=mesh(door,new THREE.CylinderGeometry(.013,.013,.054,8),iron,.205,y,.042);
    hinge.rotation.z=0;
  }
  bead(door,rivet,.015,-.132,.014,.042);
  ring(door,rivet,.032,.006,-.132,-.023,.053);

  // The deep cornice separates the slightly inset upper tower from the firebox.
  const step=(w:number,h:number,d:number,y:number,z=lowerZ,m=glaze[1])=>box(parent,m,w,h,d,0,y,z);
  step(.884,.034,.675,.981);
  step(.918,.047,.706,1.021);
  step(.95,.030,.74,1.059,.375);
  step(.83,.045,.663,1.096);
  step(.75,.025,.585,1.130);
  const upperW=.69,upperD=.50,upperZ=.36,upperFront=upperZ+upperD/2;
  box(parent,mortar,upperW,.472,upperD,0,1.382,upperZ);
  for(const [x,z,yaw,faceW] of [[0,upperFront,0,upperW],[upperW/2,upperZ,Math.PI/2,upperD],[-upperW/2,upperZ,-Math.PI/2,upperD]] as const){
    const face=group(parent,x,0,z,yaw);
    for(let col=0;col<2;col++){
      const tx=(col-.5)*faceW*.49;
      tile(face,tx,1.217,faceW*.485,.151,col,'plain');
      tile(face,tx,1.451,faceW*.485,.311,col+2,'arch');
    }
  }
  // Crown: four layered, subtly worn ceramic mouldings.
  step(.72,.035,.55,1.628,upperZ);
  step(.76,.035,.59,1.663,upperZ);
  step(.81,.037,.635,1.699,upperZ);
  step(.765,.032,.59,1.734,upperZ);
  return parent;
}
