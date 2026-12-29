import * as THREE from 'three';
import {CELL_SIZE as C} from './gothicVaultGeo';
import {PONDS,RIVER_LEVEL,SLUICES,basinOf,flowing,fullPonds,pondAt,slope,type PondState} from './ponds';
import {ICE_HOLES,SUNKEN} from './swim';
import {PLAN} from './precinctData';

/** The dug ponds, the banks of the river and the sluices between them, in 3D. The levels come from the game (ponds.ts);
 * what is shown glides towards them. */
const wx=(u:number)=>(u-PLAN.x0)*C,wz=(v:number)=>(v-PLAN.y0)*C;
const hash=(x:number,y:number,s=0)=>{let n=Math.imul(x+211,374761393)^Math.imul(y+619,668265263)^Math.imul(s+17,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
/** Crest of the near bank of the Morava and foot of the far one. */
export const BANK_Z=wz(-17),FAR_Z=-22;
/** Height of the near bank at `z`: from the crest it drops under the water. */
export const bankY=(z:number)=>z>=BANK_Z?-.03:Math.max(RIVER_LEVEL-.2,-.03-(BANK_Z-z)*1.58);
const SIDES=48;
const oval=(i:number)=>{const p=PONDS[i],b=basinOf(p);return {cx:wx(b.cx),cz:wz(b.cy),rx:b.rx*C,rz:b.ry*C,p};};
const heightAt=(i:number,x:number,z:number)=>{const o=oval(i);return o.p.bed*slope(Math.hypot((x-o.cx)/o.rx,(z-o.cz)/o.rz));};

/** A flat piece of ground from `x0,z0` to `x1,z1`, open where the ponds are dug. `uv` says what picture lies where. */
export function openGround(x0:number,z0:number,x1:number,z1:number,uv?:(x:number,z:number)=>readonly [number,number]):THREE.BufferGeometry{
 const shape=new THREE.Shape([new THREE.Vector2(x0,-z1),new THREE.Vector2(x1,-z1),new THREE.Vector2(x1,-z0),new THREE.Vector2(x0,-z0)]);
 PONDS.forEach((_,i)=>{
  const o=oval(i);if(o.cx<x0||o.cx>x1||o.cz<z0||o.cz>z1)return;
  shape.holes.push(new THREE.Path(Array.from({length:SIDES},(_,k)=>{const a=k/SIDES*Math.PI*2;return new THREE.Vector2(o.cx+Math.cos(a)*o.rx,-(o.cz+Math.sin(a)*o.rz));})));
 });
 const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);
 const at=g.attributes.position,t=g.attributes.uv;
 for(let i=0;i<at.count;i++){const [u,v]=uv?uv(at.getX(i),at.getZ(i)):[at.getX(i)/9,at.getZ(i)/9];t.setXY(i,u,v);}
 return g;
}

export interface PondKit {
 root:THREE.Group;snow:boolean;water:THREE.DataTexture;
 own:<M extends THREE.Material>(m:M)=>M;grows:<M extends THREE.Material>(m:M,as:'tree'|'ground')=>M;textures:THREE.Texture[];
 wood:THREE.Material;pale:THREE.Material;iron:THREE.Material;stone:THREE.Material;white:THREE.Material;straw:THREE.Material;
 box:(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,ry?:number,rx?:number,rz?:number)=>void;
 stick:(mat:THREE.Material,a:readonly [number,number,number],b:readonly [number,number,number],r?:number)=>void;
}
export interface PondVisual {update:(time:number,ponds:PondState|undefined,sunk?:readonly string[],frost?:boolean)=>void}

/** Grain for the earth and the banks: their colour comes from the corners of the mesh. */
function grain():THREE.DataTexture{
 const n=32,d=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const h=hash(x,y,3),v=h>.9?255:h>.55?232:h>.2?214:188;d.set([v,v,v,255],(y*n+x)*4);}
 const t=new THREE.DataTexture(d,n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function coloured(points:number[],colours:number[],index:number[]):THREE.BufferGeometry{
 const g=new THREE.BufferGeometry(),uv:number[]=[];
 for(let i=0;i<points.length;i+=3)uv.push(points[i]/2.4,(points[i+2]+points[i+1])/2.4);
 g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(index);g.computeVertexNormals();return g;
}

export function buildPonds(kit:PondKit):PondVisual{
 const {root,snow,own,textures,box,stick,wood,pale,iron,stone,white,straw}=kit;
 const soil=grain();textures.push(soil);
 const earth=kit.grows(own(new THREE.MeshLambertMaterial({map:soil,vertexColors:true})),'ground');
 const tone=(hex:number,x:number,z:number,snowed:number)=>{
  const c=new THREE.Color(hex).multiplyScalar(.88+hash(Math.round(x*3),Math.round(z*3),9)*.24);
  if(snow&&hash(Math.round(x*.9),Math.round(z*.9),12)<snowed)c.lerp(new THREE.Color(0xc3cede),.78);
  return [c.r,c.g,c.b];
 };
 const mesh=(g:THREE.BufferGeometry,m:THREE.Material)=>{const o=new THREE.Mesh(g,m);root.add(o);return o;};

 // ---- The banks of the Morava and the ramp of the ford ----
 const strip=(rows:readonly (readonly [number,number,number,number])[],x0:number,x1:number)=>{
  const n=Math.max(1,Math.round((x1-x0)/3)),points:number[]=[],colours:number[]=[],index:number[]=[];
  rows.forEach(([z,y,hex,snowed],j)=>{for(let i=0;i<=n;i++){
   const x=x0+(x1-x0)*i/n,wob=j&&j<rows.length-1?(hash(i,j,21)-.5)*.3:0;
   points.push(x,y,z+wob);colours.push(...tone(hex,x,z,snowed));
  }});
  for(let j=0;j+1<rows.length;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;index.push(a,a+1,b,a+1,b+1,b);}
  mesh(coloured(points,colours,index),earth);
 };
 const mid=wx(9.5),wide=280;
 // rows run from the landward edge towards the far one
 strip([[BANK_Z+.02,-.03,0x747052,.9],[BANK_Z-.45,bankY(BANK_Z-.45),0x6d5d44,.7],[BANK_Z-1.0,bankY(BANK_Z-1.0),0x55452f,.4],[BANK_Z-1.75,RIVER_LEVEL-.3,0x30291f,0]],mid-wide,mid+wide);
 strip([[FAR_Z+.2,RIVER_LEVEL-.3,0x30291f,0],[FAR_Z-.6,-1.2,0x5d4e37,.5],[FAR_Z-1.6,-.12,0x6c6a4a,.9]],mid-wide,mid+wide);
 strip([[9.7,-.02,0x857459,.6],[7.6,-1.1,0x74634a,.45],[5.1,RIVER_LEVEL-.03,0x55462f,.15],[4.2,RIVER_LEVEL-.3,0x30291f,0]],wx(-2)+.25,wx(1)-.25);

 // ---- The basins ----
 const RINGS=[1,.965,.93,.89,.84,.79,.73,.68,.46,.23];
 PONDS.forEach((p,i)=>{
  const o=oval(i),points:number[]=[],colours:number[]=[],index:number[]=[];
  const put=(x:number,y:number,z:number)=>{
   // Above the water line the bank takes snow; what the water covered is wet mud, with a pale mark where it stood
   const dry=y>p.full+.04,hex=y>-.05?0x666a45:dry?0x6d5a40:y>p.full-.2?0x9a865f:y>p.bed+.45?0x655035:y>p.bed+.08?0x534129:0x473823;
   points.push(x,y,z);colours.push(...tone(hex,x,z,dry?.6:0));
  };
  RINGS.forEach((r,j)=>{for(let k=0;k<SIDES;k++){
   const a=k/SIDES*Math.PI*2,y=j?Math.min(-.04,p.bed*slope(r))+(hash(k,j,i+31)-.5)*.05:-.03;
   put(o.cx+Math.cos(a)*o.rx*r,y,o.cz+Math.sin(a)*o.rz*r);
  }});
  put(o.cx,p.bed,o.cz);
  const centre=points.length/3-1;
  for(let j=0;j+1<RINGS.length;j++)for(let k=0;k<SIDES;k++){const a=j*SIDES+k,b=j*SIDES+(k+1)%SIDES,c=a+SIDES,d=b+SIDES;index.push(a,c,b,b,c,d);}
  for(let k=0;k<SIDES;k++){const a=(RINGS.length-1)*SIDES+k,b=(RINGS.length-1)*SIDES+(k+1)%SIDES;index.push(a,centre,b);}
  mesh(coloured(points,colours,index),earth);
  // What lies on the bottom: stones, stumps of reed, a sunken branch
  const on=(n:number,seed:number,far=.66)=>{const a=hash(n,i,seed)*6.3,r=Math.sqrt(hash(n,i,seed+1))*far;return [o.cx+Math.cos(a)*o.rx*r,o.cz+Math.sin(a)*o.rz*r] as const;};
  for(let n=0;n<6+i*4;n++){const [x,z]=on(n,41),q=.18+hash(n,i,43)*.34;box(stone,q*1.6,q*.7,q*1.1,x,p.bed+q*.18,z,hash(n,i,44)*6.3,.12);}
  for(let n=0;n<9+i*5;n++){const [x,z]=on(n,51,.8),y=heightAt(i,x,z);for(let k=0;k<3;k++)stick(straw,[x+k*.09,y,z],[x+k*.09+(hash(n,k,52)-.5)*.3,y+.14+hash(n,k,53)*.22,z+(hash(n,k,54)-.5)*.2],.018);}
  if(i>0){const [x,z]=on(1,61,.4);stick(wood,[x-1.1,p.bed+.08,z-.3],[x+1.0,p.bed+.22,z+.5],.09);stick(wood,[x+.2,p.bed+.15,z+.1],[x+.7,p.bed+.55,z-.3],.05);}
 });

 // ---- Water, ice, puddles and what is left in them ----
 const surface=(o:ReturnType<typeof oval>,mat:THREE.Material)=>{
  const g=new THREE.CircleGeometry(1,SIDES);g.rotateX(-Math.PI/2);g.scale(o.rx*.995,1,o.rz*.995);
  const at=g.attributes.position,uv=g.attributes.uv;for(let k=0;k<at.count;k++)uv.setXY(k,(at.getX(k)+o.cx)/9,(at.getZ(k)+o.cz)/9);
  const m=mesh(g,mat);m.position.set(o.cx,o.p.full,o.cz);return m;
 };
 // both sides: a diver sees the surface from below
 const water=own(new THREE.MeshLambertMaterial({map:kit.water,color:0xc8d6de,transparent:true,opacity:.87,side:THREE.DoubleSide}));
 const sheet=own(new THREE.MeshLambertMaterial({color:0x8fa6b8,transparent:true,opacity:.94}));
 const floe=own(new THREE.MeshLambertMaterial({color:0xb4c6d4,side:THREE.DoubleSide}));
 const puddle=own(new THREE.MeshLambertMaterial({color:0x4d6167,transparent:true,opacity:.85}));
 const scales=own(new THREE.MeshLambertMaterial({color:0xa9955f,emissive:0x1c180d})),fin=own(new THREE.MeshLambertMaterial({color:0x8a6a46,side:THREE.DoubleSide}));
 /** The cut in the ice: its ragged outline round the middle of the square, in the oval's own coordinates. */
 const outline=(i:number,hx:number,hz:number,grow=1)=>Array.from({length:11},(_,k)=>{
  const a=k/11*Math.PI*2,r=1.3*(.86+hash(k,i,141)*.26)*grow;return [hx+Math.cos(a)*r,hz+Math.sin(a)*r] as const;
 });
 const path=<T extends THREE.Path>(to:T,pts:readonly (readonly [number,number])[])=>{pts.forEach(([x,z],k)=>k?to.lineTo(x,-z):to.moveTo(x,-z));to.closePath();return to;};
 /** The sheet of one pond, with a real opening where a hole was cut. */
 const iceSheet=(o:ReturnType<typeof oval>,cut:readonly (readonly [number,number])[])=>{
  const shape=path(new THREE.Shape(),Array.from({length:SIDES},(_,k)=>{const a=k/SIDES*Math.PI*2;return [Math.cos(a)*o.rx*.995,Math.sin(a)*o.rz*.995] as const;}));
  shape.holes.push(path(new THREE.Path(),cut));
  const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);
  const at=g.attributes.position,uv=g.attributes.uv;for(let k=0;k<at.count;k++)uv.setXY(k,(at.getX(k)+o.cx)/9,(at.getZ(k)+o.cz)/9);
  return g;
 };
 // seen from below the sheet is a dim roof and the hole the one bright way out
 const roof=own(new THREE.MeshBasicMaterial({map:kit.water,color:0x86b4bd,side:THREE.BackSide}));
 const black=own(new THREE.MeshLambertMaterial({map:kit.water,color:0x9fc0d0,emissive:0x0d1c24,transparent:true,opacity:.95}));
 const daylight=own(new THREE.MeshBasicMaterial({color:0xd4f1f4,side:THREE.BackSide,fog:false}));
 const unit=new THREE.Matrix4(),turn=new THREE.Quaternion(),lean=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),norm=new THREE.Vector3(),place=new THREE.Vector3(),size=new THREE.Vector3();
 const ponds=PONDS.map((p,i)=>{
  const o=oval(i),top=surface(o,water);
  const ice=new THREE.Group();root.add(ice);
  let floes:THREE.InstancedMesh|null=null;
  if(snow){
   const hole=ICE_HOLES.find(h=>h.pond===i),hx=hole?wx(hole.px+.5)-o.cx:0,hz=hole?wz(hole.py+.5)-o.cz:0;
   if(hole){
    const cut=outline(i,hx,hz),g=iceSheet(o,cut);
    for(const m of [new THREE.Mesh(g,sheet),new THREE.Mesh(g,roof)]){m.position.set(o.cx,0,o.cz);ice.add(m);}
    // black water in the cut, and from under it the daylight
    const well=new THREE.ShapeGeometry(path(new THREE.Shape(),outline(i,hx,hz,1.04)));well.rotateX(-Math.PI/2);
    for(const m of [new THREE.Mesh(well,black),new THREE.Mesh(well,daylight)]){m.position.set(o.cx,-.06,o.cz);ice.add(m);}
    // the broken edge, thick enough to be seen
    cut.forEach(([x,z],k)=>{const [x2,z2]=cut[(k+1)%cut.length],m=new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x2-x,z2-z)+.06,.1,.12),floe);
     m.position.set(o.cx+(x+x2)/2,-.02,o.cz+(z+z2)/2);m.rotation.y=-Math.atan2(z2-z,x2-x);ice.add(m);});
    const block=new THREE.BoxGeometry(.7,.35,.5);for(let n=0;n<4;n++){const m=new THREE.Mesh(block,floe);m.position.set(o.cx+hx+1.8+n*.22,.18+n%2*.3,o.cz+hz+.9+n*.45);m.rotation.y=n*.4;ice.add(m);}
   }else{
    const plate=surface(o,sheet);plate.position.set(o.cx,0,o.cz);ice.add(plate);
    const under=new THREE.Mesh(plate.geometry,roof);under.position.copy(plate.position);ice.add(under);
   }
   const drift=new THREE.BoxGeometry(1,.03,1);
   for(let n=0;n<9;n++){const a=hash(n,p.w,74)*6.3,q=Math.sqrt(hash(n,p.w,75))*.72,m=new THREE.Mesh(drift,white);m.scale.set(1+hash(n,3,75)*1.8,1,.4+hash(n,4,75)*.8);m.position.set(o.cx+Math.cos(a)*o.rx*q,.03,o.cz+Math.sin(a)*o.rz*q);m.rotation.y=a;
    if(!hole||Math.hypot(m.position.x-o.cx-hx,m.position.z-o.cz-hz)>2.9)ice.add(m);}
   const shard=new THREE.CircleGeometry(1,7);shard.rotateX(-Math.PI/2);
   {const at=shard.attributes.position;for(let k=1;k<at.count;k++){const f=.7+hash(k%7,i,81)*.45;at.setXYZ(k,at.getX(k)*f,0,at.getZ(k)*f);}}
   floes=new THREE.InstancedMesh(shard,floe,10+i*9);floes.frustumCulled=false;root.add(floes);
  }
  const puddles=new THREE.Group(),round=new THREE.CircleGeometry(1,16);round.rotateX(-Math.PI/2);root.add(puddles);
  for(let n=0;n<3+i*2;n++){const a=hash(n,i,91)*6.3,r=Math.sqrt(hash(n,i,92))*.55,q=.55+hash(n,i,93)*.9,m=new THREE.Mesh(round,puddle);m.position.set(o.cx+Math.cos(a)*o.rx*r,p.bed+.035+n*.002,o.cz+Math.sin(a)*o.rz*r);m.scale.set(q*1.3,1,q*.7);m.rotation.y=a;puddles.add(m);}
  // Carp left behind when their pond has run dry
  const fish:THREE.Group[]=[];
  if(i>0){
   const body=new THREE.SphereGeometry(1,10,6);body.scale(.34,.075,.13);const tail=new THREE.ConeGeometry(.12,.2,3);tail.rotateZ(Math.PI/2);tail.scale(1,.15,1);
   for(let n=0;n<(i===2?6:3);n++){
    const f=new THREE.Group(),a=hash(n,i,91)*6.3+hash(n,i,95)*.5,r=Math.sqrt(hash(n,i,92))*.55+.04;
    const b=new THREE.Mesh(body,scales),t=new THREE.Mesh(tail,fin);t.position.x=-.4;f.add(b,t);
    f.position.set(o.cx+Math.cos(a)*o.rx*r,p.bed+.11,o.cz+Math.sin(a)*o.rz*r);f.rotation.y=hash(n,i,96)*6.3;f.scale.setScalar(.8+hash(n,i,97)*.5);root.add(f);fish.push(f);
   }
  }
  return {p,o,i,top,ice,floes,puddles,fish,level:p.full,laid:NaN};
 });
 /** Broken ice rides on the water and comes to rest on the banks. */
 const lay=(q:typeof ponds[number],level:number)=>{
  const {floes,o,p,i}=q;if(!floes)return;
  for(let n=0;n<floes.count;n++){
   const a=hash(n,i,101)*6.3,r=Math.sqrt(hash(n,i,102))*.9,x=o.cx+Math.cos(a)*o.rx*r,z=o.cz+Math.sin(a)*o.rz*r,ground=heightAt(i,x,z),wide=.55+hash(n,i,103)*.85;
   turn.setFromAxisAngle(up,hash(n,i,104)*6.3);
   if(ground>level){norm.set(heightAt(i,x-.3,z)-heightAt(i,x+.3,z),.6,heightAt(i,x,z-.3)-heightAt(i,x,z+.3)).normalize();lean.setFromUnitVectors(up,norm);}
   else lean.setFromAxisAngle(norm.set(Math.cos(a),0,Math.sin(a)),(hash(n,i,105)-.5)*(level<p.full-.3?.22:.06));
   unit.compose(place.set(x,Math.max(level,ground)+.045+(n%3)*.006,z),lean.multiply(turn),size.set(wide,1,wide*.75));floes.setMatrixAt(n,unit);
  }
  floes.instanceMatrix.needsUpdate=true;
 };

 // ---- Sluices: a board in a frame with a windlass over it, and where the water comes out ----
 const fall=kit.water.clone();fall.needsUpdate=true;textures.push(fall);
 const jet=own(new THREE.MeshLambertMaterial({map:fall,color:0xdcebf5,emissive:0x2a3a44,transparent:true,opacity:.85,side:THREE.DoubleSide}));
 const foam=own(new THREE.MeshBasicMaterial({color:0xcfdde6,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));
 const hollow=own(new THREE.MeshBasicMaterial({color:0x14100c}));
 /** Where the board stands, along which axis the water runs, and the mouth of the pipe below. */
 const mouthIn=(j:number,z:number)=>{const o=oval(j),r=.885,dz=(z-o.cz)/o.rz;return {x:o.cx+o.rx*Math.sqrt(Math.max(.05,r*r-dz*dz)),y:o.p.bed*slope(r),z,dx:-1,dz:0};};
 const works=SLUICES.map((s,i)=>{
  const X=wx(s.x),Z=wz(s.y);
  if(i===0){
   // A plank race from the east; its end hangs over the fry pond
   const z=Z+.45,o=oval(0),dz=(z-o.cz)/o.rz,end=o.cx+o.rx*Math.sqrt(Math.max(.05,1-dz*dz))-.45,start=X+5.2,len=start-end,cx=(start+end)/2;
   box(wood,len,.07,.5,cx,.34,z);for(const k of [-1,1])box(pale,len,.22,.07,cx,.46,z+k*.27);
   for(let x=end+1.1;x<start;x+=1.5)for(const k of [-1,1])stick(wood,[x,0,z+k*.34],[x,.58,z+k*.3],.05);
   box(stone,1.1,.7,1.0,start+.3,.3,z);box(hollow,.05,.2,.4,start-.26,.47,z);
   return {x:X+1.5,z,axis:0,low:.38,mouth:{x:end,y:.4,z,dx:-1,dz:0},into:0};
  }
  if(i===3){
   // Under the ground and out of the bank by a spout that reaches over the river, so that it is seen from above
   const x=X+1.5,z=Z+2.45;
   return {x,z,axis:1,low:.08,mouth:{x,y:-.45,z:BANK_Z-3.4,dx:0,dz:-1},into:null};
  }
  const x=X+2.55,z=Z+1.5;
  return {x,z,axis:0,low:.08,mouth:mouthIn(s.to!,z),into:s.to};
 }).map((w,i)=>{
  const {x,z,axis}=w,side=(k:number)=>axis?[x+k*.56,z] as const:[x,z+k*.56] as const,yaw=axis?0:Math.PI/2;
  // The frame: two posts on stone feet, a beam, an iron band
  for(const k of [-1,1]){const [px,pz]=side(k);box(stone,.34,.16,.34,px,.08,pz);box(wood,.15,1.75,.15,px,.88,pz);box(iron,.19,.06,.19,px,1.45,pz);if(snow)box(white,.2,.05,.2,px,1.78,pz);}
  box(wood,1.4,.15,.17,x,1.68,z,yaw);if(snow)box(white,1.4,.05,.2,x,1.78,z,yaw);
  box(stone,axis?1.0:.2,.07,axis?.2:1.0,x,.035,z);
  // The pipe: a bored trunk, its mouth dark
  const {mouth}=w;
  if(i===3){
   const from=BANK_Z-.2,end=mouth.z,len=from-end,cz=(from+end)/2;
   box(wood,.5,.07,len,mouth.x,mouth.y-.07,cz);for(const k of [-1,1])box(pale,.07,.22,len,mouth.x+k*.27,mouth.y+.05,cz);
   for(const k of [-1,1])stick(wood,[mouth.x+k*.42,RIVER_LEVEL-.4,end+.4],[mouth.x+k*.32,mouth.y+.18,end+.4],.07);
   box(stone,1.3,.3,.55,mouth.x,0,BANK_Z+.15);
  }else if(i){const bx=mouth.x-mouth.dx*.35,bz=mouth.z-mouth.dz*.35;box(wood,mouth.dx?.9:.36,.3,mouth.dz?.9:.36,bx,mouth.y,bz);box(hollow,mouth.dx?.03:.2,.17,mouth.dz?.03:.2,mouth.x+mouth.dx*.11,mouth.y,mouth.z+mouth.dz*.11);box(iron,mouth.dx?.06:.4,.34,mouth.dz?.06:.4,mouth.x,mouth.y,mouth.z);}
  // What moves: the board on its stem and the drum with its crank
  const gate=new THREE.Group();gate.position.set(x,w.low,z);gate.rotation.y=yaw;root.add(gate);
  const plank=new THREE.BoxGeometry(.9,.2,.08);for(let k=0;k<4;k++){const m=new THREE.Mesh(plank,k%2?pale:wood);m.position.y=.1+k*.205;gate.add(m);}
  const stem=new THREE.Mesh(new THREE.BoxGeometry(.09,1.1,.09),wood);stem.position.y=1.3;gate.add(stem);
  for(const y of [.25,.62]){const m=new THREE.Mesh(new THREE.BoxGeometry(.92,.05,.11),iron);m.position.y=y;gate.add(m);}
  const drum=new THREE.Group();drum.position.set(x,1.9,z);drum.rotation.y=yaw;root.add(drum);const spin=new THREE.Group();drum.add(spin);
  const barrel=new THREE.CylinderGeometry(.11,.11,1.2,8);barrel.rotateZ(Math.PI/2);spin.add(new THREE.Mesh(barrel,pale));
  for(const k of [0,1,2,3]){const m=new THREE.Mesh(new THREE.BoxGeometry(.05,.5,.05),iron);m.position.x=.68;m.rotation.x=k*Math.PI/4;spin.add(m);}
  // The falling water: a narrow curved ribbon and a ring of foam where it lands
  const g=new THREE.PlaneGeometry(1,1,1,8),stream=mesh(g,jet);stream.visible=false;stream.frustumCulled=false;
  const ring=new THREE.RingGeometry(.22,.42,16);ring.rotateX(-Math.PI/2);const splash=mesh(ring,foam);splash.visible=false;
  return {...w,gate,spin,stream,splash,land:NaN,lift:0};
 });
 /** Bends the ribbon from the mouth down to `y`. */
 const pour=(w:typeof works[number],y:number)=>{
  const {mouth}=w,drop=Math.max(0,mouth.y-y),reach=.25+Math.sqrt(drop)*.45,at=w.stream.geometry.attributes.position,uv=w.stream.geometry.attributes.uv;
  for(let k=0;k<=8;k++){
   const t=k/8,x=mouth.x+mouth.dx*(.1+reach*t),z=mouth.z+mouth.dz*(.1+reach*t),h=mouth.y-drop*t*t;
   for(const [j,s] of [[0,-1],[1,1]] as const){const half=(.15+t*.07)*s;at.setXYZ(k*2+j,x+(mouth.dz?half:0),h,z+(mouth.dx?half:0));uv.setXY(k*2+j,j*.35,1-t*(.3+drop*.25));}
  }
  at.needsUpdate=true;uv.needsUpdate=true;w.stream.geometry.computeVertexNormals();
  w.splash.position.set(mouth.x+mouth.dx*(.1+reach),y+.02,mouth.z+mouth.dz*(.1+reach));w.land=y;
 };

 // ---- What lies on the bottom to be brought up (swim.ts) ----
 const leather=own(new THREE.MeshLambertMaterial({color:0x6b4426,emissive:0x140c06})),gold=own(new THREE.MeshLambertMaterial({color:0xd8a83c,emissive:0x3a2806})),silver=own(new THREE.MeshLambertMaterial({color:0xd5dbe2,emissive:0x2c3036}));
 const part=(group:THREE.Group,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,ry=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;group.add(o);return o;};
 const finds=SUNKEN.map((f,n)=>{
  const i=pondAt(f.px+.5,f.py+.5)!.index,x=wx(f.px+.5),z=wz(f.py+.5),y=heightAt(i,x,z),thing=new THREE.Group();thing.position.set(x,y,z);root.add(thing);
  if(f.id==='mesec'){
   const sack=new THREE.SphereGeometry(.2,9,7);sack.scale(1,.72,1);part(thing,sack,leather,0,.13,0);part(thing,new THREE.CylinderGeometry(.06,.09,.1,7),leather,0,.3,0);
   const coin=new THREE.CylinderGeometry(.07,.07,.018,10);for(let k=0;k<5;k++)part(thing,coin,gold,.24+hash(k,n,7)*.22,.04+k*.004,-.14+hash(k,n,8)*.3);
  }else if(f.id==='brasna'){
   part(thing,new THREE.BoxGeometry(.46,.16,.3),leather,0,.1,0,.5);part(thing,new THREE.BoxGeometry(.48,.04,.16),leather,0,.2,.05,.5);
   for(let k=0;k<3;k++)part(thing,new THREE.BoxGeometry(.32,.022,.022),silver,.34,.05,-.1+k*.09,.2+k*.3);
  }else{
   const ring=new THREE.TorusGeometry(.12,.032,7,18);ring.rotateX(-Math.PI/2.4);part(thing,ring,silver,0,.11,0);part(thing,new THREE.OctahedronGeometry(.045),gold,0,.17,-.1);
  }
  const shine=own(new THREE.MeshBasicMaterial({color:0xfff0bd,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  const spark=part(thing,new THREE.OctahedronGeometry(.055),shine,0,.45,0);
  // and a twinkle on the surface above it, or nobody would know where to dive
  const star=new THREE.Group();star.position.set(x,0,z);root.add(star);
  const ray=new THREE.PlaneGeometry(.5,.035);ray.rotateX(-Math.PI/2);part(star,ray,shine,0,0,0);part(star,ray,shine,0,0,0,Math.PI/2);
  return {id:f.id,i,y,n,thing,spark,star,shine};
 });

 const calm=fullPonds();let before=NaN,first=true,running=flowing(calm),seen:PondState|undefined;
 return {update:(time,state,sunk,frost)=>{
  // The sheet lies exactly where one can stand on it (swim.ts); snow alone does not freeze the water
  const icy=snow&&!!frost;
  const dt=Number.isFinite(before)?Math.min(.25,Math.max(0,time-before)):0;before=time;
  const now=state??calm;if(now!==seen){seen=now;running=flowing(now);}
  fall.offset.set(0,(time*1.9)%1);
  for(const q of ponds){
   const to=now.level[q.i];q.level=first?to:q.level+(to-q.level)*Math.min(1,dt*3.5);
   const y=q.level,deep=y-q.p.bed,whole=y>=q.p.full-.1;
   q.top.position.y=y;q.top.visible=deep>.05&&!(icy&&whole);
   q.ice.visible=icy&&whole;q.ice.position.y=y+.012;
   if(q.floes){q.floes.visible=!whole;if(!whole&&!(Math.abs(q.laid-y)<.006)){lay(q,y);q.laid=y;}}
   q.puddles.visible=deep<.25;
   q.fish.forEach((f,n)=>{f.visible=deep<.16;if(!f.visible)return;const beat=(time*.8+n*1.9)%5.5;f.rotation.x=beat<.6?Math.sin(beat*34)*.7*(1-beat/.6):0;});
  }
  for(const f of finds){
   const there=!sunk?.includes(f.id),level=ponds[f.i].level,covered=level>f.y+.3,iced=icy&&level>=ponds[f.i].p.full-.1;
   f.thing.visible=there;
   const flash=Math.pow(Math.max(0,Math.sin(time*1.6+f.n*2.1)),6);
   f.shine.opacity=.15+flash*.75;f.spark.rotation.y=time*1.3;f.spark.scale.setScalar(.7+flash*.9);
   f.star.visible=there&&covered&&!iced;f.star.position.y=level+.02;f.star.rotation.y=.4+f.n;f.star.scale.setScalar(.45+flash*.75);
  }
  works.forEach((w,i)=>{
   const want=now.open[i]?.74:0,step=first?want-w.lift:Math.sign(want-w.lift)*Math.min(Math.abs(want-w.lift),dt*.8);
   w.lift+=step;w.gate.position.y=w.low+w.lift;w.spin.rotation.x+=step*9;
   const water=w.into===null?RIVER_LEVEL:Math.max(ponds[w.into].level,heightAt(w.into,w.mouth.x+w.mouth.dx*.7,w.mouth.z+w.mouth.dz*.7));
   const falls=running[i]&&w.lift>.3&&water<w.mouth.y-.04;
   w.stream.visible=falls;if(falls&&!(Math.abs(w.land-water)<.01))pour(w,water);
   // a mouth under water only stirs the surface above it
   w.splash.visible=running[i]&&w.lift>.3;
   if(w.splash.visible){if(!falls)w.splash.position.set(w.mouth.x+w.mouth.dx*.5,water+.03,w.mouth.z+w.mouth.dz*.5);w.splash.scale.setScalar(.75+((time*2.3+i)%1)*.7);}
  });
  first=false;
 }};
}
