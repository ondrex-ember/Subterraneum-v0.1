/** FONS: what one sees of a spring in the wall, three kinds of it, with its water moving.
 * Local space: the wall is the plane z=0, +z comes out into the passage, x runs along the wall.
 * A few small meshes of its own for each; nothing here belongs to the game state. */
import * as THREE from 'three';
import type {SpringKind} from './caveSprings';

export interface WallSpring{group:THREE.Group;update(timeSec:number):void;dispose():void}
type V=[number,number,number];
const ROCK=0x93836c,CALCITE=0xb3a283,MOSS=0x5d6b40;
/** The bowl and the trough hang high enough to be seen over the hands and what they hold. */
const LIFT:Readonly<Record<SpringKind,number>>={drip:.36,trough:.33,stream:0};

const noise=(x:number,y:number,z:number)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n);};
/** Streaks along the length of the flow, to be scrolled. */
function flowTexture():THREE.DataTexture{
 const w=64,h=4,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){
  let run=0,level=200;
  for(let x=0;x<w;x++){
   if(--run<=0){run=2+((x*17+y*31)%8);level=135+((x*29+y*53)%121);}
   data.set([222,244,247,level],(y*w+x)*4);
  }
 }
 const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
 return t;
}

export function createWallSpring(kind:SpringKind,stone:THREE.Material,onDrip:()=>void=()=>{}):WallSpring{
 const group=new THREE.Group();group.name='wall spring '+kind;
 const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[];
 const lift=LIFT[kind],floor=-lift,body=new THREE.Group();body.position.y=lift;group.add(body);
 const mesh=(geo:THREE.BufferGeometry,mat:THREE.Material,at:V=[0,0,0])=>{
  geometries.push(geo);const m=new THREE.Mesh(geo,mat);m.position.set(...at);body.add(m);return m;
 };
 const own=<M extends THREE.Material>(m:M)=>{materials.push(m);return m;};
 /** The rock material wants a colour for every vertex. */
 const paint=(geo:THREE.BufferGeometry,tint:number)=>{
  const p=geo.getAttribute('position'),base=new THREE.Color(tint),out:number[]=[];
  for(let i=0;i<p.count;i++){const k=.86+.28*noise(p.getX(i),p.getY(i),p.getZ(i));out.push(base.r*k,base.g*k,base.b*k);}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(out,3));
  return geo;
 };
 /** A broken boulder with the given half sizes. */
 const lump=(at:V,rx:number,ry:number,rz:number,tint=ROCK)=>{
  const geo=new THREE.IcosahedronGeometry(1,1),p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.76+.42*noise(x+at[0],y+at[1],z+at[2]);
   p.setXYZ(i,x*rx*k,y*ry*k,z*rz*k);
  }
  geo.computeVertexNormals();
  return mesh(paint(geo,tint),stone,at);
 };
 /** A roughly hewn block. */
 const block=(at:V,w:number,h:number,d:number,tint=ROCK)=>{
  const geo=new THREE.BoxGeometry(w,h,d,Math.max(1,Math.round(w/.2)),1,1),p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),j=(a:number)=>(noise(x*3+a,y*3,z*3)-.5)*.022;
   p.setXYZ(i,x+j(1),y+j(2),z+j(3));
  }
  geo.computeVertexNormals();
  return mesh(paint(geo,tint),stone,at);
 };

 const flow=flowTexture();flow.repeat.set(3,1);
 const still=flowTexture();still.repeat.set(1,1);
 const falling=(opacity:number,glow:number)=>own(new THREE.MeshStandardMaterial({
  color:0xc4ecf2,map:flow,emissive:0x3f7f8c,emissiveIntensity:glow,roughness:.2,metalness:0,transparent:true,opacity,depthWrite:false}));
 const coreMat=falling(.95,.7),sheetMat=falling(.45,.4);
 const surfaceMat=own(new THREE.MeshStandardMaterial({color:0x4f93a1,map:still,emissive:0x17424c,emissiveIntensity:.75,roughness:.14,metalness:.2,transparent:true,opacity:.9}));
 const dropMat=own(new THREE.MeshBasicMaterial({color:0xcdeef5}));

 const tube=(points:readonly V[],radius:number,mat:THREE.Material,segments=28)=>{
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve,segments,radius,6,false),mat);
 };
 const surface=(at:V,rx:number,rz:number,sides=22)=>{
  const geo=new THREE.CircleGeometry(1,sides);geo.rotateX(-Math.PI/2);geo.scale(rx,1,rz);
  return mesh(geo,surfaceMat,at);
 };
 /** The wet, darkened rock the water has been running over for ages. */
 const ringGeo=new THREE.RingGeometry(.82,1,24);ringGeo.rotateX(-Math.PI/2);geometries.push(ringGeo);
 const ripples:{mesh:THREE.Mesh;mat:THREE.MeshBasicMaterial;radius:number;offset:number;rate:number}[]=[];
 const ripple=(at:V,radius:number,count:number,rate:number,offset=0)=>{
  for(let i=0;i<count;i++){
   const mat=own(new THREE.MeshBasicMaterial({color:0xbfe4e9,transparent:true,opacity:0,depthWrite:false}));
   const m=new THREE.Mesh(ringGeo,mat);m.position.set(at[0],at[1]+.006,at[2]);body.add(m);
   ripples.push({mesh:m,mat,radius,offset:offset+i/count,rate});
  }
 };
 const dropGeo=new THREE.OctahedronGeometry(.024);geometries.push(dropGeo);
 const drop=()=>{const m=new THREE.Mesh(dropGeo,dropMat);body.add(m);return m;};
 const drips:{mesh:THREE.Mesh;from:V;to:number;phase:number;rate:number;sounds:boolean;cycle?:number}[]=[];
 const sprays:{mesh:THREE.Mesh;at:V;phase:number;angle:number;reach:number}[]=[];
 const spray=(at:V,count:number,reach:number)=>{for(let i=0;i<count;i++)sprays.push({mesh:drop(),at,phase:i/count,angle:i*2.399,reach});};

 if(kind==='drip'){
  // a pedestal of flowstone carrying a shallow bowl
  lump([0,floor+.06,.20],.44,.20,.28);lump([0,.06,.16],.30,.30,.20);lump([0,.42,.17],.25,.36,.20,CALCITE);
  lump([0,.70,.32],.46,.10,.30,CALCITE);
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2;lump([Math.cos(a)*.45,.80,.36+Math.sin(a)*.27],.13,.075,.10,i%3?ROCK:CALCITE);}
  surface([0,.825,.36],.40,.23);
  // the overhang it drips from, with its teeth
  lump([-.22,1.74,.14],.32,.14,.24);lump([.18,1.81,.12],.36,.17,.22);lump([.02,1.68,.22],.28,.09,.22,CALCITE);
  const tips:readonly V[]=[[.04,1.46,.40],[-.17,1.52,.33],[.21,1.55,.31]];
  for(const [i,t] of tips.entries()){
   const length=1.68-t[1],cone=new THREE.ConeGeometry(.052-i*.006,length,6);cone.rotateX(Math.PI);
   mesh(paint(cone,CALCITE),stone,[t[0],t[1]+length/2,t[2]]);
   drips.push({mesh:drop(),from:t,to:.83,phase:i*.37,rate:.62-i*.09,sounds:i===0});
   ripple([t[0],.825,t[2]],.13,2,.62-i*.09,i*.37);
  }
  lump([-.46,.86,.20],.14,.05,.12,MOSS);lump([.34,1.78,.24],.16,.06,.12,MOSS);
 }else if(kind==='trough'){
  for(const x of [-.56,.56]){lump([x,.56,.14],.14,.20,.17);lump([x,.36,.10],.10,.18,.12);}
  block([0,.70,.23],1.52,.09,.36);
  block([0,.79,.415],1.52,.17,.065,CALCITE);block([0,.79,.065],1.52,.17,.065);
  for(const x of [-.73,.73])block([x,.79,.24],.075,.17,.30);
  const top=new THREE.PlaneGeometry(1.40,.29);top.rotateX(-Math.PI/2);mesh(top,surfaceMat,[0,.845,.24]);
  // the spout: a grooved stone let into the wall
  lump([-.42,1.24,.07],.24,.17,.12);
  block([-.42,1.19,.20],.15,.05,.34,CALCITE);
  for(const x of [-.485,-.355])block([x,1.23,.20],.035,.06,.34,CALCITE);
  const pour:V[]=[[-.42,1.225,.14],[-.42,1.22,.33],[-.42,1.16,.405],[-.42,1.01,.40],[-.42,.85,.375]];
  tube(pour,.024,coreMat,18);tube(pour,.046,sheetMat,18);
  ripple([-.42,.848,.30],.12,3,1.25);spray([-.42,.85,.35],7,.11);
  // the far end runs over and feeds a little patch on the floor
  tube([[.70,.86,.28],[.79,.85,.32],[.82,.60,.34],[.83,.18,.35],[.83,floor+.03,.36]],.013,coreMat,16);
  surface([.80,floor+.028,.38],.27,.20);
  ripple([.83,floor+.03,.37],.17,2,.9);
  lump([.58,floor+.07,.20],.20,.10,.16,MOSS);
 }else{
  // the mouth in the rock
  const hole=new THREE.CircleGeometry(1,12);hole.scale(.14,.075,1);mesh(hole,own(new THREE.MeshBasicMaterial({color:0x05080a})),[-.40,1.76,.10]);
  lump([-.63,1.77,.08],.17,.16,.14);lump([-.36,1.91,.09],.27,.12,.15);lump([-.16,1.76,.06],.12,.14,.11);
  // three steps the water takes on its way down, grown out of one mass of rock
  lump([-.22,1.20,.04],.34,.34,.14);lump([.14,.72,.04],.42,.40,.16);lump([.40,.28,.08],.36,.30,.18);
  lump([-.27,1.45,.16],.30,.10,.21,CALCITE);lump([.10,1.10,.20],.34,.11,.24);lump([.40,.70,.22],.31,.15,.25,CALCITE);
  lump([.62,.30,.16],.22,.28,.16);
  const run:V[]=[[-.40,1.75,.11],[-.37,1.66,.26],[-.24,1.575,.34],[-.09,1.52,.37],[-.03,1.34,.39],[.08,1.235,.42],[.23,1.205,.43],[.31,1.06,.45],[.37,.87,.47],[.49,.835,.48],[.55,.56,.50],[.53,.24,.52],[.50,.05,.55]];
  tube(run,.028,coreMat,56);tube(run,.056,sheetMat,56);
  spray([-.26,1.58,.34],6,.10);spray([.09,1.24,.42],7,.13);spray([.44,.85,.47],7,.13);spray([.50,.06,.55],9,.20);
  // the little pool it leaves along the wall, edged with stones
  surface([.10,.042,.54],.82,.40,30);
  for(let i=0;i<15;i++){const a=i/15*Math.PI*2+.2;lump([.10+Math.cos(a)*.86,.04,.54+Math.sin(a)*.43],.11+.04*noise(i,1,2),.07,.09,i%4?ROCK:MOSS);}
  ripple([.50,.045,.55],.30,3,.8);ripple([-.20,.045,.58],.18,1,.35,.5);
 }

 return {
  group,
  update(time){
   flow.offset.x=-(time*1.7)%1;
   still.offset.x=(time*.09)%1;still.offset.y=Math.sin(time*.5)*.2;
   for(const d of drips){
    // a slow swelling at the tip, then a quick fall
    const turn=time*d.rate+d.phase,cycle=Math.floor(turn),k=turn-cycle,fall=Math.max(0,(k-.72)/.28);
    if(d.sounds&&d.cycle!==undefined&&cycle===d.cycle+1)onDrip();
    d.cycle=cycle;
    d.mesh.position.set(d.from[0],d.from[1]+(d.to-d.from[1])*fall*fall,d.from[2]);
    const size=k<.72?.4+.6*k/.72:1;
    d.mesh.scale.set(size,size*1.6,size);
   }
   for(const r of ripples){
    const t=(time*r.rate+r.offset)%1;
    r.mesh.scale.setScalar(r.radius*(.2+.8*t));r.mat.opacity=.5*(1-t);
   }
   for(const s of sprays){
    const t=(time*1.9+s.phase)%1,out=.015+t*s.reach;
    s.mesh.position.set(s.at[0]+Math.cos(s.angle)*out,s.at[1]+Math.sin(t*Math.PI)*s.reach*.7,s.at[2]+Math.sin(s.angle)*out*.6);
    s.mesh.scale.setScalar((1-t)*.6+.15);
   }
  },
  dispose(){
   group.removeFromParent();
   for(const g of geometries)g.dispose();
   for(const m of materials)m.dispose();
   flow.dispose();still.dispose();
  },
 };
}
