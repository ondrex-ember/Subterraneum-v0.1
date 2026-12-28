import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CELL_SIZE} from './gothicVaultGeo';
import {HOME_POS} from './monasteryData';
import {makeMatte} from './matteMaterial';

const garden=HOME_POS.garden;
/** West-facing facade behind the east boundary, centred on the real garden portal. */
export const MONASTERY_EXTERIOR={x:(garden.x+2)*CELL_SIZE+.32,z:(garden.y+.5)*CELL_SIZE,width:16.4,depth:6.4} as const;
export function monasteryFootprint(x:number,z:number):boolean{
 return x>=MONASTERY_EXTERIOR.x-.7&&x<=MONASTERY_EXTERIOR.x+MONASTERY_EXTERIOR.depth+1.5&&Math.abs(z-MONASTERY_EXTERIOR.z)<MONASTERY_EXTERIOR.width/2+.75;
}
export function monasteryTreeClearance(x:number,z:number):boolean{
 return x>=(garden.x+1)*CELL_SIZE&&x<=MONASTERY_EXTERIOR.x+MONASTERY_EXTERIOR.depth+1.5&&Math.abs(z-MONASTERY_EXTERIOR.z)<MONASTERY_EXTERIOR.width/2+.75;
}
/** Authored pixel rows of weathered clay/slate, laid in staggered courses. */
export function exteriorRoofMaterial():THREE.MeshStandardMaterial{
 const n=64,rgba=new Uint8Array(n*n*4);
 const colors=[[70,54,49],[98,72,61],[113,82,69],[124,90,73],[141,104,85],[85,62,55]];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const row=Math.floor(y/8),yy=y%8,xx=(x+(row%2)*8)%16,tile=Math.floor((x+(row%2)*8)/16);
  const k=(row*17+tile*13)%3,edge=xx===0||xx===15||yy===0;
  let c=colors[edge?0:yy===1?4:yy===7?5:1+k];
  if(!edge&&yy>1&&yy<7&&(xx===3+(row%3)||xx===4+(row%3)))c=colors[Math.min(4,2+k)];
  const p=(y*n+x)*4;rgba.set([...c,255],p);
 }
 const map=new THREE.DataTexture(rgba,n,n);map.colorSpace=THREE.SRGBColorSpace;
 map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestMipmapNearestFilter;map.generateMipmaps=true;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;
 return makeMatte(new THREE.MeshStandardMaterial({map,color:0xe6d6c5,roughness:1,side:THREE.DoubleSide}));
}
type Materials={wall:THREE.MeshStandardMaterial;trim:THREE.Material;base:THREE.Material;wood:THREE.Material;iron:THREE.Material;roof:THREE.Material};
function arch(w:number,h:number,bottom=0){
 const s=new THREE.Shape(),a=w/2,k=h*.60;
 s.moveTo(-a,bottom);s.lineTo(-a,bottom+k);
 s.quadraticCurveTo(-a*.84,bottom+h*.82,0,bottom+h);
 s.quadraticCurveTo(a*.84,bottom+h*.82,a,bottom+k);
 s.lineTo(a,bottom);s.closePath();return s;
}
function fitBoxUV(g:THREE.BoxGeometry,w:number,h:number,d:number,unit=2.7){
 const uv=g.attributes.uv;
 // Three BoxGeometry: right/left, top/bottom, front/back.
 const dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<uv.count;i++){const [a,b]=dim[Math.floor(i/4)];uv.setXY(i,uv.getX(i)*a/unit,uv.getY(i)*b/unit);}
 uv.needsUpdate=true;return g;
}
/** Actual 3D masonry, entrance and roof. The only playable portal is still HOME_POS.garden.
 * Local +Z points into the grove; the complete building is behind the map boundary. */
export function createMonasteryExterior(m:Materials):THREE.Group{
 const root=new THREE.Group();root.name='Klášter — východní křídlo';root.position.set(MONASTERY_EXTERIOR.x,0,MONASTERY_EXTERIOR.z);root.rotation.y=-Math.PI/2;
 const make=(g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,name='')=>{
  const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);o.name=name;root.add(o);return o;
 };
 const box=(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,name='',unit=2.7)=>
  make(fitBoxUV(new THREE.BoxGeometry(w,h,d),w,h,d,unit),mat,x,y,z,name);
 const basic=(color:number)=>new THREE.MeshBasicMaterial({color,toneMapped:false});
 const recess=basic(0x222029),lead=basic(0x493b32),light=basic(0x927042),glass=basic(0xc29d5e),cold=basic(0x3e4c57),coldLight=basic(0x5d707b);
 light.userData.selfLit='window';glass.userData.selfLit='window';
 const rock=m.wall,cap=m.trim,foot=m.base,d=MONASTERY_EXTERIOR.depth,w=MONASTERY_EXTERIOR.width;
 // Wall mass and stepped water table. Texture density remains in world metres.
 box(rock,w,6.45,d,0,3.225,-d/2-.14,'Kamenné průčelí');
 box(foot,w+.15,.48,.34,0,.24,.055,'Sokl');
 box(cap,w+.21,.16,.50,0,.55,.09);
 box(cap,w+.16,.17,.42,0,3.36,.06,'Římsa mezi patry');
 box(cap,w+.29,.20,.56,0,6.39,.06,'Římsa pod střechou');
 // Lancet portals/windows built out in relief, rather than a flat dark decal.
 const shape=(mat:THREE.Material,sh:THREE.Shape,x:number,y:number,z:number,name='')=>
   make(new THREE.ShapeGeometry(sh,12),mat,x,y,z,name);
 const rim=(x:number,y:number,z:number,a:number,h:number,border:number)=>{
  const outer=arch(a+2*border,h+border,-border),inner=arch(a,h);
  const hole=new THREE.Path(inner.getPoints(12));outer.holes.push(hole);
  const ring=make(new THREE.ExtrudeGeometry(outer,{depth:.15,bevelEnabled:false,curveSegments:10}),cap,x,y,z,'Lomené kamenné ostění');
  // Individual stone voussoirs follow the silhouette, highlighted inner edge.
  const spring=h*.60;
  for(const sign of [-1,1])for(let i=0;i<5;i++){
   const t=(i+.5)/5,u=1-t;
   const xx=sign*(u*u*(a/2+border*.47)+2*u*t*(a/2*.84+border*.35));
   const yy=u*u*spring+2*u*t*h*.82+t*t*h;
   const seam=box(foot,.022,.13,.025,x+xx,y+yy,z+.164);
   seam.rotation.z=sign*(.40+t*.80);
  }
  return ring;
 };
 // Door inset (west-facing) and quiet stone steps entirely within approach.
 shape(recess,arch(2.17,3.22),0,.38,.022,'Vstup do Foculu');
 shape(m.wood,arch(1.69,2.77),0,.40,.038,'Dubové dveře');
 rim(0,.37,.09,1.91,3.04,.23);
 box(cap,2.49,.18,.44,0,.37,.18);
 for(let i=0;i<3;i++){const z=.34+(2-i)*.30;box(i===2?cap:foot,2.35,.13*(i+1),.43,0,.065*(i+1),z,'Kamenný stupeň');}
 for(const side of [-1,1]){
  box(m.iron,.64,.065,.045,side*.42,1.16,.061);
  box(m.iron,.64,.065,.045,side*.42,2.04,.061);
  box(m.iron,.035,1.94,.035,side*.69,1.35,.066);
 }
 box(m.iron,.045,2.35,.04,0,1.58,.079,'Spára dvoukřídlých dubových dveří');
 for(const side of [-1,1])for(const yy of [1.16,2.04])for(let i=0;i<3;i++)
  box(m.iron,.035,.035,.035,side*(.21+i*.19),yy,.095);
 box(m.iron,.08,.08,.06,0,1.38,.095);
 const window=(x:number,y:number,a:number,h:number,warm:boolean)=>{
  shape(recess,arch(a+.12,h+.08),x,y,.026);
  shape(warm?light:cold,arch(a-.05,h-.10,.025),x,y,.033);
  // Two lancets with a central mullion, lead lines and restrained glass highlights.
  for(const side of [-1,1]){
   const offset=side*a*.23;
   shape(warm?glass:coldLight,arch(a*.31,h*.79),x+offset,y+.13,.044);
   // Lozenge leadwork, following the lower straight part of each lancet.
   const ww=a*.31,hh=h*.45;
   const band=(x1:number,y1:number,x2:number,y2:number)=>{
    const dx=x2-x1,dy=y2-y1;
    const bar=box(lead,.022,Math.hypot(dx,dy),.017,x+offset+(x1+x2)/2,y+.15+(y1+y2)/2,.057);
    bar.rotation.z=-Math.atan2(dx,dy);
   };
   for(let j=0;j<4;j++){
    const step=hh/4,by=j*step;
    band(-ww/2,by,ww/2,by+step);band(ww/2,by,-ww/2,by+step);
   }
  }
  box(lead,.052,h*.84,.055,x,y+h*.42,.056);
  rim(x,y,.072,a,h,.13);box(cap,a+.37,.13,.37,x,y-.06,.13);
 };
 for(const x of [-5.9,-3.35,3.35,5.9]){
  window(x,1.18,.82,1.70,x===-3.35||x===5.9);
  window(x,4.0,.98,1.68,x===3.35);
 }
 window(0,4.18,1.16,1.59,true);
 // Projecting buttresses: visible lamination, plinth and weathered coping.
 for(const x of [-7.75,-4.62,-2.03,2.03,4.62,7.75]){
  box(rock,.56,5.75,.56,x,2.875,.25,'Opěrný pilíř');
  box(cap,.78,.28,.84,x,.14,.27);box(cap,.72,.16,.76,x,3.34,.27);
  box(cap,.71,.18,.74,x,5.73,.27);
 }
 // Ridge and real sloping tiled roof polygons. Each face has continuous UVs.
 const roofFace=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,e:THREE.Vector3,name:string)=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray(),...e.toArray()],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,a.distanceTo(b)/2.25,0,a.distanceTo(b)/2.25,b.distanceTo(c)/1.9,0,b.distanceTo(c)/1.9],2));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();make(g,m.roof,0,0,0,name);
 };
 const a=w/2+.35,ze=.46,zr=-d/2-.14,zb=-d-.61,ridge=8.92,eave=6.54;
 const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
 roofFace(v(-a,eave,ze),v(a,eave,ze),v(a,ridge,zr),v(-a,ridge,zr),'Střecha — západní sklon');
 roofFace(v(a,eave,zb),v(-a,eave,zb),v(-a,ridge,zr),v(a,ridge,zr),'Střecha — východní sklon');
 for(const sign of [-1,1]){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([sign*w/2,eave,ze-.22,sign*w/2,eave,zb+.22,sign*w/2,ridge,zr],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d/2.5,0,d/5,1.1],2));g.setIndex(sign===1?[0,1,2]:[0,2,1]);g.computeVertexNormals();make(g,rock,0,0,0,'Štít');
 }
 box(m.roof,w+.45,.15,.25,0,ridge,zr);box(m.wood,w+.56,.15,.21,0,eave-.055,ze-.07);
 // A quiet square bell tower rises beyond the north end of the wing.
 const tx=-5.35,tz=-d+1.1,tw=3.0,th=10.72;
 box(rock,tw,th,tw,tx,th/2,tz,'Klášterní věž');
 for(const y of [8.44,10.55])box(cap,tw+.25,.20,tw+.25,tx,y,tz);
 shape(recess,arch(.85,1.40),tx,8.75,tz+tw/2+.011);
 shape(cold,arch(.59,1.17),tx,8.78,tz+tw/2+.019);
 const spire=make(new THREE.ConeGeometry(2.25,3.3,4),m.roof,tx,th+1.65,tz,'Stanová střecha věže');spire.rotation.y=Math.PI/4;
 const crossMat=m.iron;box(crossMat,.065,.64,.065,tx,th+3.52,tz);box(crossMat,.43,.06,.065,tx,th+3.61,tz);
 // Carved stone at portal and small amber lantern on each side.
 for(const side of [-1,1]){
  const x=side*1.45,y=2.13;
  box(m.iron,.09,.38,.13,x,y-.16,.28);
  box(m.iron,.18,.07,.45,x,y-.03,.39);
  box(light,.16,.27,.15,x,y+.095,.55);
  for(const sx of [-1,1])for(const sz of [-1,1])box(m.iron,.025,.31,.025,x+sx*.087,y+.09,.55+sz*.087);
  box(m.iron,.23,.09,.22,x,y+.28,.55);
  const cover=make(new THREE.ConeGeometry(.19,.13,4),m.iron,x,y+.38,.55);cover.rotation.y=Math.PI/4;
 }
 // Static trim, leadwork, brick seams and lanterns share material batches.
 // Preserve named structural meshes for debugging/inspection and merge the
 // small decorative pieces so a window does not cost dozens of draw calls.
 const byMaterial=new Map<THREE.Material,THREE.Mesh[]>();
 for(const o of [...root.children]){
  if(!(o instanceof THREE.Mesh)||Array.isArray(o.material)||o.name)continue;
  const list=byMaterial.get(o.material)??[];list.push(o);byMaterial.set(o.material,list);
 }
 for(const [mat,meshes] of byMaterial){
  if(meshes.length<2)continue;
  const geometries=meshes.map(o=>{o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);return g;});
  const merged=mergeGeometries(geometries);
  geometries.forEach(g=>g.dispose());
  if(!merged)continue;
  for(const o of meshes){root.remove(o);o.geometry.dispose();}
  make(merged,mat,0,0,0,'Sloučené ozdoby průčelí');
 }
 return root;
}
