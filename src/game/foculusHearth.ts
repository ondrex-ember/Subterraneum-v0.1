/** Foculus Maior — a hearth built into the north masonry, not placed in front of it.
 * The dimensions are shared with the roof of the precinct. All values are in metres,
 * in the same X/Z plan as the house (before the precinct's map offset). */
import * as THREE from 'three';

export const FOCULUS_HEARTH={
 x:10.5,wallZ:3,wallWidth:3,wallHeight:5.55,
 width:2.70,opening:1.90,sill:.08,spring:1.36,crown:1.74,
 portalTop:2.12,portalFront:3.28,hearthFront:3.55,back:2.20,
 shoulder:2.12,neck:3.35,shaft:{x:10.5,z:2.45,width:1.30,depth:1.20,flueWidth:.60,flueDepth:.50,top:8.70},
 tools:{x:12.15,z:3.24,width:.42,depth:.362,height:.924},
 corbels:{dx:1.45,foot:2.48,spring:2.80,apex:4.47,mainApex:4.725},
} as const;

/** North slope of the existing Foculus/Coquina gable, with its real overhang. */
export const FOCULUS_NORTH_ROOF={eaveZ:-.15,ridgeZ:10.5,eaveY:5.8,ridgeY:10.6} as const;
export function foculusRoofY(z:number):number{
 const r=FOCULUS_NORTH_ROOF;
 return r.eaveY+(z-r.eaveZ)*(r.ridgeY-r.eaveY)/(r.ridgeZ-r.eaveZ);
}
export function foculusRoofOpening(){
 const {x,z,width,depth}=FOCULUS_HEARTH.shaft;
 return {x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2};
}

type Stone={wall:THREE.Material;carved:THREE.Material;trim:THREE.Material;soot:THREE.Material;relief:THREE.Material};
type Pair=readonly [number,number];
const F=FOCULUS_HEARTH,V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const p2=(pts:readonly Pair[])=>pts.map(([x,y])=>new THREE.Vector2(x,y));
const shape=(pts:readonly Pair[])=>new THREE.Shape(p2(pts));
const rect=(x0:number,y0:number,x1:number,y1:number):Pair[]=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const radius=((F.opening/2)**2+(F.crown-F.spring)**2)/(2*(F.crown-F.spring));
const arcY=F.crown-radius;
const arcStart=Math.atan2(F.spring-arcY,F.opening/2);
const arcEnd=Math.PI-arcStart;
const arc=(r:number,a:number):Pair=>[r*Math.cos(a),arcY+r*Math.sin(a)];
export function hearthOpening():Pair[]{
 return [[-F.opening/2,F.sill],[F.opening/2,F.sill],...Array.from({length:33},(_,i)=>arc(radius,arcStart+(arcEnd-arcStart)*i/32))];
}
/** Stone projection is in metres: avoid stretching the entire stone atlas over one voussoir. */
function stoneUV(g:THREE.BufferGeometry,unit=1.70):THREE.BufferGeometry{
 const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(ax>ay&&ax>az)u.setXY(i,z/unit+.41,y/unit+.17);
  else if(ay>az)u.setXY(i,x/unit+.41,z/unit+.17);
  else u.setXY(i,x/unit+.41,y/unit+.17);
 }
 return g;
}
function builder(root:THREE.Group){
 const mesh=(g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0,name='',uv=true)=>{
  const o=new THREE.Mesh(uv?stoneUV(g):g,m);o.position.set(x,y,z);o.name=name;root.add(o);return o;
 };
 const box=(m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,name='')=>mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,name);
 const poly=(m:THREE.Material,pts:readonly Pair[],z:number,depth:number,name='',holes:Pair[][]=[])=>{
  const s=shape(pts);for(const h of holes)s.holes.push(new THREE.Path(p2(h)));
  return mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:12}),m,0,0,z,name);
 };
 const face=(m:THREE.Material,pts:readonly Pair[],z:number,name='')=>mesh(new THREE.ShapeGeometry(shape(pts)),m,0,0,z,name);
 const quad=(m:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3)=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray()],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return mesh(g,m);
 };
 const shaft=(m:THREE.Material,rt:number,rb:number,h:number,x:number,y:number,z:number,n=10)=>mesh(new THREE.CylinderGeometry(rt,rb,h,n),m,x,y,z);
 const tube=(m:THREE.Material,pts:THREE.Vector3[],r:number,closed=false)=>{
  const c=new THREE.CatmullRomCurve3(pts,closed,'centripetal');return mesh(new THREE.TubeGeometry(c,Math.max(8,pts.length*2),r,6,closed),m);
 };
 return {mesh,box,poly,face,quad,shaft,tube};
}
type Build=ReturnType<typeof builder>;
/** A carved leaf with a raised ridge, not just a painted motif. */
function leaf(b:Build,m:THREE.Material,x:number,y:number,z:number,h:number,w:number,angle=0){
 const s=new THREE.Shape();s.moveTo(0,-h/2);s.quadraticCurveTo(-w*.68,-h*.15,-w*.46,h*.13);
 s.quadraticCurveTo(-w*.30,h*.32,0,h*.5);s.quadraticCurveTo(w*.30,h*.32,w*.46,h*.13);
 s.quadraticCurveTo(w*.68,-h*.15,0,-h/2);
 const o=b.mesh(new THREE.ExtrudeGeometry(s,{depth:w*.27,bevelEnabled:true,bevelThickness:w*.15,bevelSize:w*.10,bevelSegments:1,curveSegments:4}),m,x,y,z);
 o.rotation.z=angle;
}
function flower(b:Build,m:THREE.Material,other:THREE.Material,x:number,y:number,z:number,r:number,n=6){
 for(let i=0;i<n;i++){const a=i*Math.PI*2/n;leaf(b,m,x+Math.sin(a)*r*.45,y+Math.cos(a)*r*.45,z,r*.82,r*.48,-a);}
 const o=b.mesh(new THREE.SphereGeometry(r*.29,8,5),other,x,y,z+r*.12);o.scale.z=.55;
}
function foil(b:Build,m:THREE.Material,secondary:THREE.Material,x:number,y:number,z:number,r:number,t=.017){
 const pts=Array.from({length:48},(_,i)=>{const a=i*Math.PI*2/48,rr=r*(.78+.22*Math.cos(4*a));return V(x+rr*Math.cos(a),y+rr*Math.sin(a),z);});
 b.tube(m,pts,t,true);b.tube(secondary,pts.map(p=>V(x+(p.x-x)*.87,y+(p.y-y)*.87,z+.013)),t*.45,true);
}
function lancet(x:number,half:number,spring:number,top:number,z:(y:number)=>number):THREE.Vector3[]{
 // Circular-looking Gothic profile, with a definite point at the crown.
 return Array.from({length:25},(_,i)=>{const u=i/12-1,y=spring+(top-spring)*(1-Math.abs(u))**.61;return V(x+u*half,y,z(y));});
}
function capital(b:Build,m:Stone,x:number,y:number,z:number,scale=1){
 b.box(m.trim,.28*scale,.055*scale,.24*scale,x,y+.095*scale,z);
 b.shaft(m.carved,.135*scale,.080*scale,.16*scale,x,y,z,8);
 b.shaft(m.trim,.091*scale,.063*scale,.04*scale,x,y-.096*scale,z,8);
 for(const i of [-1,0,1])leaf(b,m.relief,x+i*.074*scale,y+.002*scale,z+.092*scale,.135*scale,.065*scale,i*-.33);
}
/** The arch is a continuous stone ring with individual, recessed mortar joints. */
function portal(b:Build,m:Stone){
 const opening=hearthOpening(),half=F.width/2;
 b.poly(m.wall,rect(-half,0,half,F.portalTop),.035,.245,'portal-masonry',[opening]);
 // Arch ring has individual dressed voussoirs in front of the solid stone web.
 for(let i=0;i<13;i++){
  const a=arcStart+(arcEnd-arcStart)*i/13+.004,beta=arcStart+(arcEnd-arcStart)*(i+1)/13-.004;
  const inner=radius+.012,outer=radius+.215;
  const pts:Pair[]=[arc(inner,a),arc(inner,(a+beta)/2),arc(inner,beta),arc(outer,beta),arc(outer,(a+beta)/2),arc(outer,a)];
  b.poly(i===6?m.relief:m.carved,pts,.276,.091,'voussoir-'+i);
 }
 for(const [r,t,z,mat] of [[radius+.010,.023,.379,m.trim],[radius+.055,.014,.390,m.relief],[radius+.226,.023,.356,m.trim]] as const){
  const pts=Array.from({length:33},(_,i)=>{const [x,y]=arc(r,arcStart+(arcEnd-arcStart)*i/32);return V(x,y,z);});b.tube(mat,pts,t);
 }
 for(const s of [-1,1]){
  const x=s*1.10;
  b.box(m.carved,.31,.095,.35,x,.128,.26);b.box(m.trim,.27,.055,.32,x,.20,.27);
  b.box(m.carved,.24,1.08,.14,x,.77,.31);
  b.shaft(m.carved,.056,.075,1.09,x,.77,.42,10);
  b.shaft(m.trim,.025,.037,1.09,x-s*.081,.77,.41,8);
  capital(b,m,x,1.31,.365,1.02);
  b.box(m.trim,.35,.075,.39,x,1.415,.28);
 }
 // Flush hearth slab continues out into the room only 55 cm; it is not a raised stove base.
 b.box(m.wall,2.7,.08,1.70,0,.04,-.30,'hearth-slab');
 b.box(m.carved,2.73,.048,.12,0,.055,.49,'hearth-lip');
}
/** A hollow shaft/hood between two rectangular sections. No face crosses the void. */
type Ring={y:number;half:number;rear:number;front:number;innerHalf:number;innerRear:number;innerFront:number};
function ringPoints(r:Ring,inside:boolean){
 const h=inside?r.innerHalf:r.half,z0=inside?r.innerRear:r.rear,z1=inside?r.innerFront:r.front;
 return [V(-h,r.y,z1),V(h,r.y,z1),V(h,r.y,z0),V(-h,r.y,z0)];
}
function shell(b:Build,outer:THREE.Material,inner:THREE.Material,a:Ring,c:Ring){
 const low=ringPoints(a,false),high=ringPoints(c,false),il=ringPoints(a,true),ih=ringPoints(c,true);
 for(let i=0;i<4;i++){const j=(i+1)%4;b.quad(outer,low[i],low[j],high[j],high[i]);b.quad(inner,il[j],il[i],ih[i],ih[j]);}
}
/** North wall replacing exactly one 3 m segment. The shaft continues behind the
 * vault, the cavity is empty, the adjacent bays remain the original masonry. */
export function createFoculusHearth(m:Stone):THREE.Group{
 const root=new THREE.Group();root.name='foculus-maior-masonry';root.position.set(F.x,0,F.wallZ);const b=builder(root);
 // Cut the entire structural silhouette out of this wall tile; side masonry
 // meets the chimney's sides (no hidden wall closing its firebox).
 for(const sign of [-1,1]){
  const pts:Pair[]=[[sign*1.5,0],[sign*1.35,0],[sign*1.35,F.shoulder],[sign*.65,F.neck],[sign*.65,F.wallHeight],[sign*1.5,F.wallHeight]];
  b.face(m.wall,pts,0,'north-wall-pier');
  b.box(m.trim,.15,.18,.16,sign*1.425,.12,.08);
  // Thick masonry of the two lower cheeks, with a soot-darkened interior lining.
  b.box(m.wall,.40,F.shoulder,1.185,sign*1.15,F.shoulder/2,-.558);
  b.box(m.soot,.035,1.96,1.035,sign*.969,1.06,-.282);
 }
 b.box(m.wall,2.7,F.shoulder,.35,0,F.shoulder/2,-.975,'rear-masonry');
 b.box(m.soot,1.9,1.96,.035,0,1.06,-.793,'fireback');
 portal(b,m);
 // Splayed smoke throat leads back into the single vertical flue.
 const lower:Ring={y:F.shoulder,half:1.35,rear:-1.15,front:.28,innerHalf:.91,innerRear:-.80,innerFront:.0};
 const neck:Ring={y:F.neck,half:.65,rear:-1.15,front:.05,innerHalf:.30,innerRear:-.80,innerFront:-.30};
 shell(b,m.wall,m.soot,lower,neck);
 shell(b,m.wall,m.soot,neck,{...neck,y:F.wallHeight});
 // Dark sloping throat behind the arch, joining the hollow hood.
 b.quad(m.soot,V(-.95,1.74,.22),V(-.91,2.12,0),V(.91,2.12,0),V(.95,1.74,.22));
 // True graduated stone shelf and carved foliage frieze, no timber over the flame.
 b.box(m.carved,2.73,.085,.44,0,2.142,.232);
 b.box(m.trim,2.64,.04,.46,0,2.095,.245);
 // The foliage frieze is supported on the upper portal, above its arch.
 b.box(m.trim,2.62,.12,.075,0,2.027,.307);
 const vine=Array.from({length:49},(_,i)=>{const x=-1.27+2.54*i/48;return V(x,2.027+Math.sin(x*11)*.030,.365);});
 b.tube(m.relief,vine,.009);
 for(let i=0;i<19;i++){const x=-1.20+i*.133,y=2.027+Math.sin(x*11)*.026;leaf(b,m.relief,x,y,.370,.075,.038,(i%2?-1:1)*1.06);}
 // Blind tracery follows the slope of the stone breast (carved stone, no glass).
 const z=(y:number)=>.28-(y-F.shoulder)*.23/(F.neck-F.shoulder);
 // Outer pointed profile: keep within the taper, with short engaged stems.
 const outer=lancet(0,1.08,2.23,3.29,y=>z(y)+.042);
 b.tube(m.trim,outer,.047);b.tube(m.relief,outer.map(p=>V(p.x*.958,p.y-.016,p.z+.022)),.019);
 for(const s of [-1,1])b.tube(m.carved,[V(s*1.08,2.19,z(2.19)+.034),V(s*1.08,2.23,z(2.23)+.042)],.045);
 for(const [x,half,peak] of [[-.64,.282,2.73],[0,.308,2.87],[.64,.282,2.73]]){
  const pts=lancet(x,half,2.45,peak,y=>z(y)+.050);
  b.tube(m.trim,pts,.039);b.tube(m.relief,pts.map(p=>V(x+(p.x-x)*.90,p.y-.014,p.z+.028)),.017);
  for(const s of [-1,1]){
   const xx=x+s*half;
   b.tube(m.carved,[V(xx,2.20,z(2.20)+.055),V(xx,2.45,z(2.45)+.05)],.034);
   b.box(m.trim,.105,.047,.085,xx,2.210,z(2.21)+.063);
   capital(b,m,xx,2.425,z(2.425)+.026,.39);
  }
 }
 foil(b,m.carved,m.relief,0,3.033,z(3.033)+.059,.164,.025);
 for(const s of [-1,1])foil(b,m.carved,m.relief,s*.50,2.816,z(2.816)+.056,.113,.020);
 flower(b,m.relief,m.trim,0,3.27,z(3.27)+.072,.061);
 b.box(m.trim,1.40,.085,.23,0,3.37,.038);
 b.box(m.carved,1.30,.23,.09,0,3.565,.067);
 for(let i=-2;i<=2;i++){foil(b,m.relief,m.trim,i*.24,3.565,.124,.08,.013);flower(b,m.relief,m.trim,i*.24,3.565,.135,.027,4);}
 // Two engaged subsidiary vault ribs: their sculpted corbels are in the
 // wall above the shoulders. The original structural piers and vault remain.
 const C=F.corbels;
 for(const s of [-1,1]){
  const x=s*C.dx;
  b.box(m.carved,.33,.09,.26,x,2.745,.088);b.box(m.trim,.28,.05,.22,x,2.805,.092);
  b.poly(m.carved,[[x-.15,2.70],[x+.15,2.70],[x+.10,2.53],[x,C.foot],[x-.10,2.53]],.03,.22,'rib-corbel');
  for(const i of [-1,0,1])leaf(b,m.relief,x+i*.078,2.608,.255,.17,.073,i*-.3);
  const pts=new THREE.CubicBezierCurve3(V(x,C.spring,.15),V(x,3.42,.15),V(s*1.02,4.00,.15),V(0,C.apex,.15)).getPoints(28);
  b.tube(m.trim,pts,.100);b.tube(m.carved,pts.map(p=>V(p.x,p.y,p.z+.044)),.067);b.tube(m.relief,pts.map(p=>V(p.x,p.y,p.z+.092)),.029);
  // The smaller outer branch meets the pre-existing transverse rib.
  const spur=new THREE.CubicBezierCurve3(V(x,2.92,.14),V(s*1.58,3.48,.14),V(s*2.00,3.79,.10),V(s*2.56,4.01,.012)).getPoints(20);
  b.tube(m.carved,spur,.057);b.tube(m.trim,spur.map(p=>V(p.x,p.y,p.z+.028)),.024);
 }
 b.tube(m.carved,[V(0,C.apex,.14),V(0,C.mainApex,.06)],.071);
 const boss=b.mesh(new THREE.SphereGeometry(.138,12,8),m.trim,0,C.apex,.19);boss.scale.z=.46;
 flower(b,m.relief,m.carved,0,C.apex,.257,.122);
 return root;
}

/** The outside uses the exact same axis and flue. The hollow top is four stone
 * cheeks plus a profiled coping, never a solid cube covering the smoke hole. */
export function createFoculusChimneyTop(wall:THREE.Material,carved:THREE.Material,top:THREE.Material,soot:THREE.Material):THREE.Group{
 const g=new THREE.Group();g.name='foculus-maior-roof-chimney';const b=builder(g),s=F.shaft;
 g.position.set(s.x,0,s.z);
 const ring=(outerW:number,outerD:number,innerW:number,innerD:number,y0:number,y1:number,mat:THREE.Material)=>{
  const w=(outerW-innerW)/2,d=(outerD-innerD)/2,h=y1-y0,y=(y0+y1)/2;
  for(const k of [-1,1]){b.box(mat,w,h,outerD,k*(innerW+w)/2,y,0);b.box(mat,innerW,h,d,0,y,k*(innerD+d)/2);}
 };
 ring(s.width,s.depth,s.flueWidth,s.flueDepth,5.55,8.56,wall);
 ring(1.40,1.30,s.flueWidth,s.flueDepth,8.40,8.48,carved);
 ring(1.50,1.40,s.flueWidth,s.flueDepth,8.56,s.top,top);
 // Soot on the inner cheeks only, leaving the full designed clear passage.
 for(const k of [-1,1]){b.box(soot,.014,.48,s.flueDepth,k*(s.flueWidth/2+.008),8.30,0);b.box(soot,s.flueWidth,.48,.014,0,8.30,k*(s.flueDepth/2+.008));}
 // Blind arcading under the cornice, carved on each face.
 for(const [yaw,w,d] of [[0,s.width,s.depth],[Math.PI,s.width,s.depth],[Math.PI/2,s.depth,s.width],[-Math.PI/2,s.depth,s.width]]){
  const ornament=new THREE.Group();ornament.rotation.y=yaw;g.add(ornament);const ob=builder(ornament),z=d/2+.014;
  ob.box(carved,w-.06,.05,.045,0,8.10,z);
  for(let i=-1;i<=1;i++){const x=i*.28;ob.tube(carved,lancet(x,.106,8.16,8.35,()=>z+.01),.019);for(const side of [-1,1])ob.box(carved,.025,.08,.035,x+side*.106,8.12,z);}
 }
 return g;
}

/** Low-detail fallback while the authored, independently modelled utensils load.
 * Same footprint, four distinct tools; no dependency on the texture/model loader. */
export function createHearthToolFallback(iron:THREE.Material,wood:THREE.Material):THREE.Group{
 const g=new THREE.Group();g.name='foculus-hearth-tools-fallback';const b=builder(g);
 for(const s of [-1,1]){b.box(iron,.024,.84,.025,s*.18,.44,0);b.box(iron,.037,.036,.34,s*.18,.025,0);}
 b.box(iron,.40,.027,.025,0,.85,0);
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.084,bottom=.15;
  b.tube(i===3?wood:iron,[V(x,bottom,.04),V(x,.78,.04)],.012);
  b.mesh(new THREE.TorusGeometry(.025,.007,5,12),iron,x,.805,.045);
 }
 b.box(iron,.10,.106,.019,-.042,.16,.043);
 b.tube(iron,[V(-.126,.20,.04),V(-.126,.12,.04),V(-.090,.12,.04)],.013);
 b.tube(iron,[V(.042,.70,.04),V(.016,.16,.04),V(.047,.14,.04)],.010);
 for(let i=0;i<9;i++)b.tube(wood,[V(.126,.27,.04),V(.126+(i-4)*.009,.12,.04)],.004);
 return g;
}
