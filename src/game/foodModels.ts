/** GOLDEN: food drawn in the round (docs/JIDLO.md). Loaves in a wicker basket and two wheels of cheese, the upper
 * one cut into. For every table, shelf and pantry that has bread or cheese on it: the pieces are made here and
 * nowhere else, and each brings along the places where something small can sit on it.
 *
 * Metres. The origin is in the middle of the foot, the front is +z. Materials are handed to the caller's list,
 * which disposes of them (a painted skin goes with its material). The skins are painted here, texel by texel: no image
 * files and no browser, so headless tests can build and probe the food. */
import * as THREE from 'three';

/** A place on a piece: the point on its surface, which way the surface looks, and how far one may stray from it. */
export interface FoodSpot {id:string;name:string;at:readonly [number,number,number];n:readonly [number,number,number];r:number}

const BREAD={r:.082,flat:.66,loaves:[[-.070,.085,.045],[.072,.085,.040],[0,.115,-.065]] as const};
const CHEESE={lower:.145,upper:.138,h:.082,gap:1.1} as const;
export const BREAD_HEIGHT=.19, BREAD_RADIUS=.20, CHEESE_HEIGHT=2*CHEESE.h, CHEESE_RADIUS=CHEESE.lower;

const loafTop=(i:number):[number,number,number]=>{const [x,y,z]=BREAD.loaves[i];return [x,y+BREAD.r*BREAD.flat,z];};
export const BREAD_SPOTS:readonly FoodSpot[]=[
 {id:'chleb-1',name:'levý bochník',at:loafTop(0),n:[0,1,0],r:.030},
 {id:'chleb-2',name:'pravý bochník',at:loafTop(1),n:[0,1,0],r:.030},
 {id:'chleb-3',name:'zadní bochník',at:loafTop(2),n:[0,1,0],r:.030},
 {id:'kosik',name:'okraj košíku',at:[0,.122,.188],n:[0,1,0],r:.008},
];
export const CHEESE_SPOTS:readonly FoodSpot[]=[
 {id:'syr-vrch',name:'vrch sýra',at:[-.028,CHEESE_HEIGHT,-.052],n:[0,1,0],r:.045},
 {id:'syr-zarez',name:'zářez v sýru',at:[0,CHEESE.h,.088],n:[0,1,0],r:.020},
];

const standard=(materials:THREE.Material[],hex:number,more:THREE.MeshStandardMaterialParameters={})=>{
 const m=new THREE.MeshStandardMaterial({color:hex,roughness:.87,metalness:0,...more});materials.push(m);return m;
};
const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],x=0,y=0,z=0)=>{
 const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;
};
/** A steady speckle: the same crust every time. */
const speckle=(i:number)=>{const s=Math.sin(i*12.9898)*43758.5453;return s-Math.floor(s);};

/** Smooth noise in space, 0..1, the same every time. */
const noise=(x:number,y:number,z:number)=>{
 const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),ease=(t:number)=>t*t*(3-2*t),fx=ease(x-ix),fy=ease(y-iy),fz=ease(z-iz);
 const at=(a:number,b:number,c:number)=>speckle((ix+a)*1.7+(iy+b)*57.3+(iz+c)*113.1);
 const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
 return mix(mix(mix(at(0,0,0),at(1,0,0),fx),mix(at(0,1,0),at(1,1,0),fx),fy),mix(mix(at(0,0,1),at(1,0,1),fx),mix(at(0,1,1),at(1,1,1),fx),fy),fz);
};

const LOAF_GRID=14,LOAF_TEXELS=32;
/** The cross cut: how far in radians it runs down from the crown, and half its width in metres. */
const CUT={reach:.82,half:.0058,ear:.0042};

/**
 * A loaf is a squashed cube-sphere, so that its crown, where the fly sits, has no pinched pole. Its skin is one strip
 * of six squares, a pixel-art crust: baked darker on top, mottled, dusted with flour, with the cross showing the crumb.
 */
function loafGeometry():THREE.BoxGeometry{
 const g=new THREE.BoxGeometry(2,2,2,LOAF_GRID,LOAF_GRID,LOAF_GRID);
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),v=new THREE.Vector3();
 const face=p.count/6;
 for(let i=0;i<p.count;i++){
  uv.setX(i,(Math.floor(i/face)+uv.getX(i))/6);
  v.fromBufferAttribute(p,i).normalize();
  p.setXYZ(i,v.x*BREAD.r,v.y*BREAD.r*BREAD.flat,v.z*BREAD.r);
  v.y/=BREAD.flat;v.normalize();n.setXYZ(i,v.x,v.y,v.z);
 }
 return g;
}

function crustSkin(loaf:number):THREE.DataTexture{
 const width=6*LOAF_TEXELS,data=new Uint8Array(width*LOAF_TEXELS*4);
 // the corners of each face of the cube, found on a plain box so that the painting and the geometry cannot disagree
 const box=new THREE.BoxGeometry(2,2,2),bp=box.getAttribute('position'),buv=box.getAttribute('uv');
 const corner=(f:number,s:number,t:number)=>{
  for(let i=f*4;i<f*4+4;i++)if(buv.getX(i)===s&&buv.getY(i)===t)return new THREE.Vector3().fromBufferAttribute(bp,i);
  throw new Error('no such corner');
 };
 const top=new THREE.Color(0x6d3a17),side=new THREE.Color(0xa8713a),floor=new THREE.Color(0xc0955c);
 const flour=new THREE.Color(0xd8bd8e),crumb=new THREE.Color(0xd9ab68),deep=new THREE.Color(0xa97a40),ear=new THREE.Color(0x40200c);
 const c=new THREE.Color(),d=new THREE.Vector3(),low=new THREE.Vector3(),high=new THREE.Vector3();
 for(let f=0;f<6;f++){
  const c00=corner(f,0,0),c10=corner(f,1,0),c01=corner(f,0,1),c11=corner(f,1,1);
  for(let row=0;row<LOAF_TEXELS;row++)for(let col=0;col<LOAF_TEXELS;col++){
   const s=(col+.5)/LOAF_TEXELS,t=(row+.5)/LOAF_TEXELS;
   low.copy(c00).lerp(c10,s);high.copy(c01).lerp(c11,s);d.copy(low).lerp(high,t).normalize();
   const up=Math.max(0,d.y),grain=speckle(f*4099+row*67+col+loaf*7919);
   const blot=noise(d.x*3.3+loaf*9,d.y*3.3,d.z*3.3),fine=noise(d.x*11,d.y*11+loaf*5,d.z*11);
   if(d.y<-.25)c.copy(floor);else c.copy(side).lerp(top,Math.min(1,up*1.15+(blot-.5)*.7));
   c.multiplyScalar(.74+.34*blot+.16*fine+.12*grain);
   // flour lies where it was sifted: thick in patches on the upper half, a grain here and there
   if(up>.45&&grain>.985-.11*Math.max(0,noise(d.x*5+3,d.z*5+loaf,d.y*5)-.55)*4)c.lerp(flour,.55);
   // the two cuts, along x=0 and z=0, narrowing to nothing down the sides
   const reach=Math.acos(THREE.MathUtils.clamp(d.y,-1,1))/CUT.reach;
   if(reach<1){
    const taper=1-reach*reach*reach,ragged=(fine-.5)*.0035;
    const from=Math.min(Math.abs(d.x),Math.abs(d.z))*BREAD.r+ragged;
    if(from<CUT.half*taper){
     c.copy(crumb).lerp(deep,THREE.MathUtils.smoothstep(1-from/(CUT.half*taper),.45,1)).multiplyScalar(.86+.2*grain+.1*fine);
    }else if(from<(CUT.half+CUT.ear)*taper)c.lerp(ear,.7);
   }
   const i=(row*width+f*LOAF_TEXELS+col)*4;c.convertLinearToSRGB();
   data[i]=Math.min(255,c.r*255);data[i+1]=Math.min(255,c.g*255);data[i+2]=Math.min(255,c.b*255);data[i+3]=255;
  }
 }
 box.dispose();
 return skin(data,width,LOAF_TEXELS);
}

/** A painted skin as the game draws its walls: in sRGB, with hard texels close by. */
function skin(data:Uint8Array,width:number,height:number):THREE.DataTexture{
 const texture=new THREE.DataTexture(data,width,height);
 texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;
 texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}

const painted=(materials:THREE.Material[],map:THREE.Texture)=>{
 const m=standard(materials,0xffffff,{map});m.addEventListener('dispose',()=>map.dispose());return m;
};

/** Three round loaves with a cross cut into each, in a wicker basket with two handles. */
export function createBreadBasket(materials:THREE.Material[]):THREE.Group{
 const basket=new THREE.Group();basket.name='food-bread-basket';
 const wicker=standard(materials,0x8a5a2c),dark=standard(materials,0x61391a),pale=standard(materials,0xb4823f);
  const profile=[[0,0],[.135,0],[.158,.022],[.182,.078],[.190,.110],[.174,.110],[.166,.082],[.142,.030],[0,.022]]
  .map(([r,y])=>new THREE.Vector2(r,y));
 mesh(basket,new THREE.LatheGeometry(profile,28),wicker);
 // the weave: bands round, stakes up
 for(const [r,y,m] of [[.150,.014,dark],[.165,.040,pale],[.176,.066,dark],[.186,.090,pale]] as const){
  mesh(basket,new THREE.TorusGeometry(r,.006,5,32),m,0,y,0).rotation.x=Math.PI/2;
 }
 for(let i=0;i<18;i++){
  const a=i*Math.PI/9,low=new THREE.Vector3(Math.cos(a)*.142,.006,Math.sin(a)*.142),high=new THREE.Vector3(Math.cos(a)*.191,.108,Math.sin(a)*.191);
  const d=high.clone().sub(low),stake=mesh(basket,new THREE.CylinderGeometry(.0055,.0055,d.length(),5),dark);
  stake.position.copy(low).addScaledVector(d,.5);stake.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
 }
 mesh(basket,new THREE.TorusGeometry(.184,.012,6,32),dark,0,.110,0).rotation.x=Math.PI/2;
 for(const s of [-1,1]){
  const handle=new THREE.Group();handle.position.set(s*.186,.108,0);handle.rotation.z=-s*.42;basket.add(handle);
  mesh(handle,new THREE.TorusGeometry(.052,.011,6,14,Math.PI),pale).rotation.y=Math.PI/2;
 }
 const loaf=loafGeometry();
 BREAD.loaves.forEach(([x,y,z],i)=>{
  const bread=mesh(basket,i?loaf.clone():loaf,painted(materials,crustSkin(i)),x,y,z);
  bread.name='loaf';bread.rotation.y=.35+i*.9;
 });
 return basket;
}

/** Cracks in the lid of the upper wheel, clear of the cut: middle x and z, length, turn. */
const CRACKS=[[-.07,-.02,.09,.5],[.055,-.075,.07,-.7],[-.02,-.11,.05,1.3],[.095,-.03,.045,.2]] as const;
/** Holes in the two cut faces: how far from the axis, height from the middle, size. */
const HOLES=[[.045,-.014,.011],[.095,.016,.009],[.112,-.022,.007],[.066,.022,.005],[.026,.004,.004]] as const;

/** A sheet of texels, painted one by one: s and t run across it from 0 to 1. */
function paint(width:number,height:number,colour:(s:number,t:number,grain:number,out:THREE.Color)=>void):THREE.DataTexture{
 const data=new Uint8Array(width*height*4),c=new THREE.Color();
 for(let row=0;row<height;row++)for(let col=0;col<width;col++){
  colour((col+.5)/width,(row+.5)/height,speckle(row*width+col+width),c);
  const i=(row*width+col)*4;c.convertLinearToSRGB();
  data[i]=Math.min(255,c.r*255);data[i+1]=Math.min(255,c.g*255);data[i+2]=Math.min(255,c.b*255);data[i+3]=255;
 }
 return skin(data,width,height);
}

/** The rind round the side: blotched, darker along both edges. */
const rindSide=()=>{const base=new THREE.Color(0xb4813f);return paint(128,16,(s,t,grain,c)=>{
 const a=s*Math.PI*2,blot=noise(Math.cos(a)*9,t*3,Math.sin(a)*9),edge=Math.abs(t-.5)>.4?.8:1;
 c.copy(base).multiplyScalar((.78+.34*blot+.14*grain)*edge);
});};

/** The lid: paler rind, a darker ring at the edge, and the cracks. */
const rindLid=()=>{const base=new THREE.Color(0xc89a58),crack=new THREE.Color(0x6e4820);return paint(64,64,(s,t,grain,c)=>{
 // a cylinder's cap lays its texture with s along z and t along x
 const z=(s-.5)*2*CHEESE.upper,x=(t-.5)*2*CHEESE.upper,out=Math.hypot(x,z)/CHEESE.upper;
 const blot=noise(x*38,z*38,2.5);
 c.copy(base).multiplyScalar((.8+.3*blot+.14*grain)*(out>.86?.84:1));
 for(const [cx,cz,length,turn] of CRACKS){
  const dx=Math.cos(turn),dz=-Math.sin(turn),along=THREE.MathUtils.clamp((x-cx)*dx+(z-cz)*dz,-length/2,length/2);
  const wobble=(noise(along*120,cx*40,cz*40)-.5)*.009;
  const off=Math.hypot(x-cx-dx*along-dz*wobble,z-cz-dz*along+dx*wobble);
  if(off<.0026*(1-.6*Math.abs(along*2/length)))c.copy(crack).multiplyScalar(.85+.3*grain);
 }
});};

/** A cut face: pale and waxy, with its holes, and the rind along the top and the outer edge. */
const cutFace=()=>{const pale=new THREE.Color(0xf0d47e),deep=new THREE.Color(0xb98f3c),rind=new THREE.Color(0xc08f4c);
 const w=CHEESE.upper*.985,h=CHEESE.h;return paint(48,28,(s,t,grain,c)=>{
  // s runs from the axis to the edge, t from the bottom up
  const x=s*w,y=(t-.5)*h;
  c.copy(pale).multiplyScalar(.9+.14*noise(x*60,y*60,4)+.08*grain);
  for(const [hx,hy,size] of HOLES){
   const off=Math.hypot(x-hx,(y-hy)*1.25)/size;
   // the far side of a hole catches no light
   if(off<1)c.copy(deep).lerp(pale,Math.max(0,(hy-y)/size)*.55);
  }
  if(t>1-.09||s>1-.035)c.copy(rind).multiplyScalar(.85+.3*grain);
 });
};

/** Two wheels of cheese in their rind, the upper one with a wedge cut out towards the front. */
export function createCheeseWheels(materials:THREE.Material[]):THREE.Group{
 const cheese=new THREE.Group();cheese.name='food-cheese';
 const rind=painted(materials,rindSide()),lid=painted(materials,rindLid());
 // seen from either side, so that no edge of the cut is ever missing
 const inside=painted(materials,cutFace());inside.side=THREE.DoubleSide;
 const {lower,upper,h,gap}=CHEESE;
 mesh(cheese,new THREE.CylinderGeometry(lower,lower*.97,h,36),[rind,lid,rind],0,h/2,0);
 mesh(cheese,new THREE.CylinderGeometry(upper*.97,upper,h,36,1,false,gap/2,Math.PI*2-gap),[rind,lid,rind],0,h*1.5,0);
 for(const side of [1,-1]){
  const a=side*gap/2,along=new THREE.Vector3(Math.sin(a),0,Math.cos(a));
  const face=mesh(cheese,new THREE.PlaneGeometry(upper*.985,h),inside);
  face.position.copy(along).multiplyScalar(upper*.985/2).setY(h*1.5);face.rotation.y=a-Math.PI/2;
 }
 return cheese;
}

/** A few crumbs broken off the loaf, lying within a hand's width of the origin. */
export function createCrumbs(materials:THREE.Material[]):THREE.Group{
 const crumbs=new THREE.Group();crumbs.name='food-crumbs';
 const pale=standard(materials,0xd9ab68),baked=standard(materials,0x8a5426);
 for(let i=0;i<11;i++){
  const size=.0028+.0042*speckle(i+31),a=speckle(i+3)*Math.PI*2,far=.045*Math.sqrt(speckle(i+17));
  const o=mesh(crumbs,new THREE.TetrahedronGeometry(size),i%3?pale:baked,Math.cos(a)*far,size*.45,Math.sin(a)*far);
  o.rotation.set(speckle(i)*3,speckle(i+5)*3,speckle(i+9)*3);
 }
 return crumbs;
}
