/** Cella: a single, static, late-Gothic tiled stove. No new facility, light or game state. */
import * as THREE from 'three';

export const CELLA_STOVE_TILE = { x: 30, y: 4, dir: 3 } as const;
export const CELLA_STOVE_SCALE = { x: 1.42, y: 1.50, z: 1.30 } as const;
export const CELLA_STOVE_SIZE = { width: 1.349, height: 2.625, depth: 1.007 } as const;
// Enlarge within the same tile: 40 cm north of its centre, keeping the bed intact.
export const CELLA_STOVE_Z_OFFSET = -.40;
export const CELLA_STOVE_WALL_OFFSET = .04;
// Between the stove and the existing washstand, on the same west wall.
export const CELLA_FIREWOOD = { centerZ: 11.77, wallOffset: .10 } as const;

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

const FIRE_GLOW=0xff9a3c;
/** The fire behind a closed iron door (golden, docs/TOPENI.md): vent slits and the gap under the door.
 * Hidden until somebody lights it; hang it on any door whose outer face is at z≈.032 and width ≈.4. */
export function createStoveFire(materials: THREE.Material[]): THREE.Group {
  const fire=new THREE.Group();
  fire.name='stove-fire';
  fire.visible=false;
  const glow=new THREE.MeshBasicMaterial({color:FIRE_GLOW});
  materials.push(glow);
  const slit=(w:number,h:number,x:number,y:number,z:number)=>{
    const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),glow);
    o.position.set(x,y,z);fire.add(o);
  };
  for(let i=0;i<5;i++)slit(.017,.078-Math.abs(i-2)*.008,-.052+i*.038,-.052,.0325);
  slit(.36,.014,0,-.197,.0125);
  fire.userData.glow=glow;
  return fire;
}
/** The glow breathes; time in seconds. */
export function flickerStoveFire(fire:THREE.Object3D,time:number):void{
  const glow=fire.userData.glow as THREE.MeshBasicMaterial;
  const k=.86+Math.sin(time*8.3)*.09+Math.sin(time*21.7)*.05;
  glow.color.setHex(FIRE_GLOW).multiplyScalar(k);
}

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
  door.add(createStoveFire(materials));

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
  // The original, approved shape and materials; only its dimensions change.
  parent.scale.set(CELLA_STOVE_SCALE.x,CELLA_STOVE_SCALE.y,CELLA_STOVE_SCALE.z);
  return parent;
}

/** Low, oval willow basket filled with split, dry firewood; decoration only.
 * Back at z=0, front +z, like the stove. Individual strands are modelled so
 * the wicker stays readable under Cella's torchlight and coarse pixel filter.
 */
export function createCellaFirewoodBasket(materials: THREE.Material[]): THREE.Group {
  const parent=new THREE.Group();
  parent.name='cella-wicker-firewood-basket';
  const mat=(color:number,roughness=.91)=>{
    const m=new THREE.MeshStandardMaterial({color,roughness});
    materials.push(m);return m;
  };
  const reed=[mat(0x81613b),mat(0x947149),mat(0x705032),mat(0xa17b51)];
  const rim=mat(0x765333),baseMat=mat(0x4e3724);
  const bark=[mat(0x51402d),mat(0x66513a),mat(0x3c3023)];
  const wood=[mat(0xb28b5e),mat(0xc4a071),mat(0x9c774e)];
  const end=mat(0xc6a270),grain=mat(0x8e6945);
  const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0)=>{
    const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;
  };
  const tube=(p:THREE.Object3D,pts:THREE.Vector3[],r:number,m:THREE.Material,closed=false,segments=40)=>{
    const curve=new THREE.CatmullRomCurve3(pts,closed,'centripetal');
    return mesh(p,new THREE.TubeGeometry(curve,segments,r,5,closed),m);
  };
  const D=.335,H=.42,TAU=Math.PI*2;
  const radius=(y:number)=>{const t=THREE.MathUtils.clamp((y-.035)/(H-.035),0,1);return [.315+.085*t,.215+.080*t] as const;};
  const oval=(y:number,a:number,offset=0)=>{
    const [rx,rz]=radius(y);
    return v((rx+offset)*Math.cos(a),y,D+(rz+offset)*Math.sin(a));
  };
  // Strong oval base; tightly wound lower hoop and the alternating over/under wicker.
  const base=mesh(parent,new THREE.CylinderGeometry(1,1,.036,28),baseMat,0,.018,D);
  base.scale.set(.32,1,.22);
  for(const [yy,rr] of [[.046,.018],[.071,.013]] as const)
    tube(parent,Array.from({length:64},(_,i)=>oval(yy,i/64*TAU)),rr,rim,true,64);
  const ribs=24,rows=13;
  for(let j=0;j<rows;j++){
    const y=.085+j*.0255;
    const points=Array.from({length:ribs*4},(_,i)=>{
      const a=i/(ribs*4)*TAU;
      // The strand alternates around each upright; the following row reverses.
      return oval(y+Math.sin(a*3+j*.8)*.0018,a,Math.cos(a*ribs/2+j*Math.PI)*.009);
    });
    tube(parent,points,.0121,reed[(j*3)%reed.length],true,ribs*4);
  }
  for(let i=0;i<ribs;i++){
    const a=TAU*i/ribs;
    const pts=Array.from({length:18},(_,j)=>{
      const y=.045+j*(H-.045)/17;
      return oval(y,a+.012*Math.sin(j*.7+i),Math.cos((y-.085)/.0255*Math.PI+i*Math.PI)*.005);
    });
    tube(parent,pts,.0105,reed[(i+2)%reed.length],false,18);
  }
  // Rounded binding and two short loop handles, not a fragile tall arch.
  for(const [yy,rr] of [[.412,.019],[.437,.018]] as const)
    tube(parent,Array.from({length:64},(_,i)=>oval(yy,i/64*TAU)),rr,rim,true,64);
  for(const s of [-1,1]){
    const pts=Array.from({length:13},(_,i)=>{
      const a=i/12*Math.PI;
      return v(s*(.381+.025*Math.sin(a)),.416+.135*Math.sin(a),D+.10*Math.cos(a));
    });
    tube(parent,pts,.022,reed[1],false,20);
    for(const z of [D-.102,D+.102])
      tube(parent,[v(s*.365,.372,z),v(s*.405,.405,z),v(s*.401,.444,z)],.014,rim,false,6);
  }

  // Split logs use separate bark, split surfaces and end grain, not uniformly
  // coloured cylinders. Shape each by a different deterministic cross section.
  const faceGeo=(vertices:number[],uvs:number[])=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.computeVertexNormals();return g;
  };
  const log=(index:number,r:number,len:number,x:number,y:number,z:number,rx:number,ry:number,rz:number)=>{
    const q=new THREE.Group();q.name='cella-firewood-log-'+index;q.position.set(x,y,z);q.rotation.set(rx,ry,rz);parent.add(q);
    const shape=[
      [0,-.64*r],[-.83*r,-.09*r],[-.74*r,.38*r],
      [-.23*r,.65*r],[.32*r,.62*r],[.78*r,.29*r],[.85*r,-.06*r],
    ];
    const zz=len/2;
    const push=(p:number[],a:number[],b:number[],c:number[])=>p.push(...a,...b,...c);
    const at=(i:number,side:number)=>[shape[i][0],shape[i][1],side*zz];
    // CW cross section: each side is outward, with the narrow split faces lighter.
    for(let i=0;i<shape.length;i++){
      const j=(i+1)%shape.length,a=at(i,-1),b=at(j,-1),c=at(j,1),d=at(i,1);
      const vertices:number[]=[];
      push(vertices,a,c,b);push(vertices,a,d,c);
      const split=i===0||i===shape.length-1;
      mesh(q,faceGeo(vertices,[0,0,1,1,1,0,0,0,0,1,1,1]),split?wood[(index+i)%wood.length]:bark[(index+i)%bark.length]);
      // Long bark ridges on two broad outer facets.
      if(!split&&i%2===0){
        const ax=(a[0]+b[0])/2,ay=(a[1]+b[1])/2;
        tube(q,[v(ax*1.012,ay*1.012,-zz+.014),v(ax*1.012,ay*1.012,-zz*.20),v(ax*1.012,ay*1.012,zz-.014)],.0035,bark[2],false,5);
      }
    }
    for(const side of [-1,1]){
      const vertices:number[]=[],uvs:number[]=[];
      const center=[0,.10*r,side*zz];
      for(let i=0;i<shape.length;i++){
        const j=(i+1)%shape.length,a=at(i,side),b=at(j,side);
        const tri=side>0?[center,b,a]:[center,a,b];
        for(const v0 of tri){vertices.push(...v0);uvs.push(v0[0]/(2*r)+.5,v0[1]/(2*r)+.5);}
      }
      mesh(q,faceGeo(vertices,uvs),end);
      // A few restrained curved grain lines on each split end.
      for(const k of [.14,.39]){
        const pts=Array.from({length:7},(_,i)=>{
          const a=i/6*2-1;
          return v(a*r*.50,r*(k+.12*(1-a*a)),side*(zz+.001));
        });
        tube(q,pts,.0017,grain,false,8);
      }
    }
  };
  // Bottom layer and a cross-laid top layer with visible cut grain and bark.
  const pieces=[
    [-.19,.128,.335,.070,.26, .03,-.05,.05],
    [-.065,.13,.335,.076,.36,-.03,.04,-.06],
    [ .082,.135,.335,.076,.35, .02,-.04,.04],
    [ .205,.13,.335,.066,.24,-.03,.05,-.05],
    [-.15,.275,.335,.081,.33,-.03,-.10,.07],
    [ .015,.28,.335,.086,.41,.035,.06,-.06],
    [ .18,.265,.335,.075,.29,-.06,-.08,.04],
    [-.11,.455,.335,.094,.42,-.10,.16,.12],
    [ .115,.43,.335,.095,.40,.08,-.16,-.10],
  ];
  pieces.forEach(([x,y,z,r,len,rx,ry,rz],i)=>log(i,r,len,x,y,z,rx,ry,rz));
  return parent;
}
