/** GOLDEN (docs/NABYTEK.md): models of the Gothic armchair and the long trestle table, for any room that wants
 * them. Both stand with their middle at the origin, the floor at y = 0 and the front towards +z, and both are cut
 * from the same two woods so that they belong together. */
import * as THREE from 'three';
import {GOTHIC_FURNITURE,type GothicFurnitureId} from './gothicFurnitureData';

export interface GothicMats {wood:THREE.Material;deep:THREE.Material;iron:THREE.Material}

/** The two dark oaks. Give the oak of the room to keep its grain; `keep` collects what must be disposed. */
export function createGothicMats(oak:THREE.Material|undefined,iron:THREE.Material,keep:THREE.Material[]):GothicMats{
 const grained=oak instanceof THREE.MeshStandardMaterial&&oak.map?oak:undefined;
 const make=(name:string,plain:number,tint:number)=>{
  const mat=grained?grained.clone():new THREE.MeshStandardMaterial({color:plain,roughness:.82,metalness:0});
  if(grained)mat.color.setHex(tint);
  mat.name=name;keep.push(mat);return mat;
 };
 return {wood:make('gothic-oak',0x4a2f20,0x9a755a),deep:make('gothic-oak-deep',0x2f1e14,0x6a4e3d),iron};
}

type P=THREE.Object3D;
function add(g:P,geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number):THREE.Mesh{
 const mesh=new THREE.Mesh(geo,mat);mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
const box=(g:P,mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>add(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
const V=(x:number,y:number,z=0)=>new THREE.Vector3(x,y,z);
const tube=(g:P,mat:THREE.Material,curve:THREE.Curve<THREE.Vector3>,r:number,steps=8)=>add(g,new THREE.TubeGeometry(curve,steps,r,4,false),mat,0,0,0);
/** A carved ring facing +z, and the four-leaved flower within one. */
const ring=(g:P,mat:THREE.Material,r:number,t:number,x:number,y:number,z:number)=>add(g,new THREE.TorusGeometry(r,t,4,14),mat,x,y,z);
function quatrefoil(g:P,mat:THREE.Material,r:number,x:number,y:number,z:number):void{
 ring(g,mat,r,r*.14,x,y,z);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])ring(g,mat,r*.36,r*.10,x+dx*r*.46,y+dy*r*.46,z);
}
/** A pointed arch in relief: two jambs from `foot` to `spring` and two curves meeting `rise` above it. */
function lancet(g:P,mat:THREE.Material,x:number,foot:number,spring:number,half:number,rise:number,z:number,r:number):void{
 for(const s of [-1,1]){
  box(g,mat,r*2,spring-foot,r*2,x+s*half,(foot+spring)/2,z);
  tube(g,mat,new THREE.QuadraticBezierCurve3(V(x+s*half,spring,z),V(x+s*half*.92,spring+rise*.72,z),V(x,spring+rise,z)),r,6);
 }
}

/** The sweep from the arm up to the back post, a flat cheek of wood seen from the side. */
function armBrace(thick:number):THREE.BufferGeometry{
 const s=new THREE.Shape();
 // drawn with x towards the back of the chair: on the arm, against the post, and hollow between
 s.moveTo(.06,.74);s.lineTo(.235,.74);s.lineTo(.235,1.00);s.quadraticCurveTo(.215,.77,.06,.765);s.closePath();
 const geo=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:8});
 geo.translate(0,0,-thick/2);geo.rotateY(Math.PI/2);
 return geo;
}

/** Tall back of three carved panels over three squares, a pierced ogee crown between two finials, a box seat. */
export function createGothicArmchair(m:GothicMats):THREE.Group{
 const g=new THREE.Group();g.name='gothic-armchair';
 const {seat}=GOTHIC_FURNITURE.armchair,X=.33,BACK=-.27,FRONT=.27;
 // four square posts on block feet; the back ones run up to the finials
 for(const s of [-1,1]){
  box(g,m.wood,.085,1.76,.085,s*X,.88,BACK);
  box(g,m.wood,.09,.70,.09,s*X,.35,FRONT);
  for(const z of [BACK,FRONT])box(g,m.deep,.11,.07,.11,s*X,.035,z);
  // finial: cap, neck, bud and point
  box(g,m.deep,.115,.035,.115,s*X,1.777,BACK);
  box(g,m.wood,.05,.04,.05,s*X,1.815,BACK);
  add(g,new THREE.SphereGeometry(.045,8,6),m.wood,s*X,1.865,BACK).scale.y=1.2;
  add(g,new THREE.ConeGeometry(.022,.075,6),m.deep,s*X,1.945,BACK);
  // carved diamonds on the front legs
  for(const y of [.27,.57])box(g,m.deep,.036,.036,.008,s*X,y,FRONT+.047).rotation.z=Math.PI/4;
  // flat arm, and the curved brace that carries it to the back post
  box(g,m.wood,.095,.045,.64,s*X,.722,.025);
  box(g,m.deep,.105,.02,.08,s*X,.69,FRONT);
  add(g,armBrace(.055),m.wood,s*X,0,0);
 }
 // the seat board with its lip
 box(g,m.wood,.76,.055,.62,0,seat-.0275,.01);
 box(g,m.deep,.77,.022,.03,0,seat-.044,.325);
 // front of the box: rails, a recessed panel, two little arches either side of a quatrefoil
 for(const y of [.115,.43])box(g,m.wood,.60,.055,.05,0,y,FRONT);
 box(g,m.deep,.58,.30,.025,0,.27,FRONT-.005);
 for(const x of [-.235,-.140,.140,.235])lancet(g,m.wood,x,.145,.31,.036,.068,FRONT+.014,.0085);
 quatrefoil(g,m.wood,.072,0,.27,FRONT+.014);
 // sides of the box: the same rails and three narrow arches, on each outer face; a plain back panel
 for(const s of [-1,1]){
  const side=new THREE.Group();side.position.set(s*X,0,0);side.rotation.y=s*Math.PI/2;g.add(side);
  for(const y of [.115,.43])box(side,m.wood,.46,.055,.045,0,y,0);
  box(side,m.deep,.46,.30,.022,0,.27,-.006);
  for(const x of [-.14,0,.14])lancet(side,m.wood,x,.145,.31,.05,.08,.010,.0085);
 }
 box(g,m.deep,.58,.30,.025,0,.27,BACK);
 for(const y of [.115,.43])box(g,m.wood,.60,.055,.04,0,y,BACK);
 // the back: a board, its frame and three columns of carving
 const F=BACK+.012,C=F+.012;
 box(g,m.deep,.58,.99,.03,0,1.0,BACK-.005);
 for(const y of [.545,.815,1.465])box(g,m.wood,.58,.045,.03,0,y,F);
 for(const x of [-.28,-.095,.095,.28])box(g,m.wood,.028,.99,.03,x,1.0,F);
 for(const x of [-.187,0,.187]){
  // below: a square with a ring and a flower in it
  quatrefoil(g,m.wood,.066,x,.68,C);
  // above: a lancet full of leaves under a small ring
  lancet(g,m.wood,x,.855,1.29,.064,.125,C,.0085);
  box(g,m.wood,.011,.40,.012,x,1.055,C);
  for(const y of [.93,1.02,1.11,1.20])for(const s of [-1,1])box(g,m.wood,.050,.022,.012,x+s*.026,y,C).rotation.z=s*.62;
  ring(g,m.wood,.022,.006,x,1.31,C);
 }
 // the crown: two ogee ribs to a point, crockets on them, rings pierced between
 box(g,m.wood,.60,.05,.05,0,1.51,BACK);
 for(const s of [-1,1]){
  const rib=new THREE.CubicBezierCurve3(V(s*.29,1.53,BACK),V(s*.28,1.74,BACK),V(s*.05,1.66,BACK),V(0,1.88,BACK));
  tube(g,m.wood,rib,.022,14);
  for(const t of [.16,.36,.60,.80]){const p=rib.getPoint(t);add(g,new THREE.SphereGeometry(.027,6,5),m.wood,p.x+s*.022,p.y+.022,BACK).scale.set(1.1,.8,.7);}
  ring(g,m.wood,.052,.011,s*.155,1.595,BACK);
  tube(g,m.wood,new THREE.QuadraticBezierCurve3(V(s*.205,1.54,BACK),V(s*.10,1.71,BACK),V(0,1.70,BACK)),.012,8);
 }
 quatrefoil(g,m.wood,.068,0,1.62,BACK);
 box(g,m.wood,.022,.14,.022,0,1.76,BACK);
 add(g,new THREE.SphereGeometry(.030,8,6),m.wood,0,1.895,BACK);
 add(g,new THREE.ConeGeometry(.020,.07,6),m.deep,0,1.945,BACK);
 return g;
}

/** The foot of a trestle, seen end on: flat on the floor, its shoulders swept up to the upright in an ogee. */
function soleFoot(half:number,thick:number):THREE.BufferGeometry{
 const s=new THREE.Shape();
 s.moveTo(-half,0);s.lineTo(-half+.13,0);s.quadraticCurveTo(-half+.19,.045,-.19,.045);
 s.lineTo(.19,.045);s.quadraticCurveTo(half-.19,.045,half-.13,0);s.lineTo(half,0);s.lineTo(half,.065);
 s.bezierCurveTo(half-.13,.07,.25,.08,.18,.17);s.lineTo(-.18,.17);s.bezierCurveTo(-.25,.08,-half+.13,.07,-half,.065);s.closePath();
 const geo=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:5});
 // drawn across z, its thickness along x
 geo.translate(0,0,-thick/2);geo.rotateY(Math.PI/2);
 return geo;
}

/** A thick top of four planks on two broad trestles, tied by a stretcher wedged outside each. */
export function createTrestleTable(m:GothicMats):THREE.Group{
 const g=new THREE.Group();g.name='gothic-trestle-table';
 const {width:L,depth:D,height:H}=GOTHIC_FURNITURE.bigTable,TOP=.095,GAP=.004,PLANK=(D-GAP*3)/4,END=.82;
 for(let i=0;i<4;i++){
  const z=-D/2+PLANK/2+i*(PLANK+GAP),short=i%2?.012:0;
  box(g,m.wood,L-short,TOP,PLANK,0,H-TOP/2,z);
 }
 // the dark of the joints, seen from above between the planks; high enough never to count as a seat
 box(g,m.deep,L-.06,.012,D-.04,0,H-.03,0);
 // the ends of the planks are pegged
 for(const x of [-L/2+.09,L/2-.09])for(let i=0;i<4;i++)box(g,m.iron,.028,.006,.028,x,H+.001,-D/2+PLANK/2+i*(PLANK+GAP));
 for(const s of [-1,1]){
  const x=s*END;
  add(g,soleFoot(.47,.15),m.wood,x,0,0);
  box(g,m.wood,.105,H-TOP-.17-.07,.36,x,.17+(H-TOP-.17-.07)/2,0);
  // swept shoulders under the bolster
  for(const k of [-1,1])tube(g,m.wood,new THREE.QuadraticBezierCurve3(V(x,.50,k*.17),V(x,.64,k*.19),V(x,.66,k*.36)),.032,7);
  box(g,m.deep,.17,.075,.86,x,H-TOP-.037,0);
  for(const z of [-.08,.08])box(g,m.iron,.012,.026,.026,x+s*.056,.58,z);
  // the stretcher comes through, and a wedge keeps it there
  box(g,m.wood,.15,.15,.085,s*(END+.125),.34,0);
  const wedge=add(g,new THREE.CylinderGeometry(.018,.030,.24,4),m.deep,s*(END+.115),.355,0);wedge.rotation.y=Math.PI/4;
 }
 box(g,m.wood,END*2,.15,.085,0,.34,0);
 return g;
}

export const createGothicFurniture=(id:GothicFurnitureId,m:GothicMats):THREE.Group=>
 id==='armchair'?createGothicArmchair(m):createTrestleTable(m);
