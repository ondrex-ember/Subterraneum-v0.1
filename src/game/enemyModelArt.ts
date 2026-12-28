/** Shared low-poly painting atlas and sculpted geometry for the named bestiary.
 * Original idle paintings are deliberately untouched: front/side projections use
 * their actual pixels, while unseen sides have material swatches sampled from them. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeMatte} from './matteMaterial';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const ease=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
export const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function key(t:number,keys:readonly [number,number][]):number{
 if(t<=keys[0][0])return keys[0][1];
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0])return THREE.MathUtils.lerp(keys[i-1][1],keys[i][1],ease((t-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));
 return keys[keys.length-1][1];
}
export function keyVec(t:number,keys:readonly [number,THREE.Vector3][]):THREE.Vector3{
 if(t<=keys[0][0])return keys[0][1].clone();
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0])return keys[i-1][1].clone().lerp(keys[i][1],ease((t-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));
 return keys[keys.length-1][1].clone();
}
export type PixelSource={width:number;height:number;data:Uint8Array|Uint8ClampedArray};
export type Swatch={key:string;rect:[number,number,number,number];base:number;fold?:number;fur?:boolean;tip?:number;kind?:'cloth'|'leather'|'skin'|'metal'|'wood'};
type RGB=readonly [number,number,number];
const rgb=(hex:number):RGB=>[(hex>>16)&255,(hex>>8)&255,hex&255];
export function readPaint(texture:THREE.Texture,w:number,h:number):PixelSource{
 const im=texture.image as {width:number;height:number;data?:Uint8Array};
 if(!im||im.width!==w||im.height!==h)throw new Error('Named painting has unexpected dimensions');
 if(im.data?.length===w*h*4)return {width:w,height:h,data:im.data};
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Painting canvas unavailable');
 ctx.drawImage(im as unknown as CanvasImageSource,0,0);
 return {width:w,height:h,data:ctx.getImageData(0,0,w,h).data};
}
/** Nearest-neighbor rescale into a canonical reference canvas (e.g. Vít's 336×390 grid). */
export function scalePaintNearest(src:PixelSource,w:number,h:number):PixelSource{
 if(src.width===w&&src.height===h)return src;
 const out=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){
  const sy=Math.min(src.height-1,Math.floor(y*src.height/h));
  for(let x=0;x<w;x++){
   const sx=Math.min(src.width-1,Math.floor(x*src.width/w));
   const sk=(sy*src.width+sx)*4,dk=(y*w+x)*4;
   out[dk]=src.data[sk];out[dk+1]=src.data[sk+1];out[dk+2]=src.data[sk+2];out[dk+3]=src.data[sk+3];
  }
 }
 return {width:w,height:h,data:out};
}
/** Fit opaque content of a sprite into target vertical bounds [topY..bottomY] on a w×h canvas,
 * preventing empty top margins in low-res idle frames from pushing the head down onto the torso. */
export function fitPaintToRef(src:PixelSource,w:number,h:number,topY=18,bottomY=383):PixelSource{
 let minX=src.width,maxX=-1,minY=src.height,maxY=-1;
 for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++){
  if(src.data[(y*src.width+x)*4+3]>100){
   if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
  }
 }
 if(maxX<minX||maxY<minY)return scalePaintNearest(src,w,h);
 const sw=maxX-minX+1,sh=maxY-minY+1,th=Math.max(1,bottomY-topY+1);
 const scale=th/sh,tw=Math.max(1,Math.round(sw*scale));
 const leftX=Math.round((w-tw)/2);
 const out=new Uint8Array(w*h*4);
 for(let dy=0;dy<th;dy++){
  const ty=topY+dy;if(ty<0||ty>=h)continue;
  const sy=minY+Math.min(sh-1,Math.floor(dy/scale));
  for(let dx=0;dx<tw;dx++){
   const tx=leftX+dx;if(tx<0||tx>=w)continue;
   const sx=minX+Math.min(sw-1,Math.floor(dx/scale));
   const sk=(sy*src.width+sx)*4,dk=(ty*w+tx)*4;
   out[dk]=src.data[sk];out[dk+1]=src.data[sk+1];out[dk+2]=src.data[sk+2];out[dk+3]=src.data[sk+3];
  }
 }
 return {width:w,height:h,data:out};
}
const AW=768,AH=512,TW=82,TH=94;
export class PaintAtlas{
 readonly texture:THREE.DataTexture;
 readonly width:number;readonly height:number;
 private readonly tiles=new Map<string,number>();
 constructor(src:PixelSource,swatches:readonly Swatch[],label:string){
  this.width=src.width;this.height=src.height;
  const a=new Uint8Array(AW*AH*4),n=src.width*src.height,owner=new Int32Array(n).fill(-1),q=new Int32Array(n);let front=0,tail=0;
  for(let i=0;i<n;i++)if(src.data[i*4+3]>100){owner[i]=i;q[tail++]=i;}
  if(!tail)throw new Error('Empty authored painting');
  while(front<tail){const k=q[front++],x=k%src.width,y=Math.floor(k/src.width);for(const j of [x>0?k-1:-1,x<src.width-1?k+1:-1,y>0?k-src.width:-1,y<src.height-1?k+src.width:-1])if(j>=0&&owner[j]<0){owner[j]=owner[k];q[tail++]=j;}}
  const put=(x:number,y:number,c:RGB)=>{const k=((AH-1-y)*AW+x)*4;a[k]=c[0];a[k+1]=c[1];a[k+2]=c[2];a[k+3]=255;};
  const pixel=(x:number,y:number):RGB=>{const k=4*owner[Math.round(clamp(y,0,src.height-1))*src.width+Math.round(clamp(x,0,src.width-1))];return [src.data[k],src.data[k+1],src.data[k+2]];};
  for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++)put(x,y,pixel(x,y));
  swatches.forEach((s,i)=>{
   this.tiles.set(s.key,i);const X=400+i%4*TW,Y=Math.floor(i/4)*TH,[x0,y0,x1,y1]=s.rect,w=Math.max(1,x1-x0+1),h=Math.max(1,y1-y0+1),base=rgb(s.base),tip=rgb(s.tip??s.base);
   const patchPixels:RGB[]=[];for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){const c=pixel(xx,yy);if(c[0]+c[1]+c[2]>48)patchPixels.push(c);}
   const mean=patchPixels.length?base.map((_,j)=>patchPixels.reduce((sum,c)=>sum+c[j],0)/patchPixels.length):base;
   const noise=(x:number,y:number)=>{const h=Math.imul(x+23,1597334677)^Math.imul(y+57,3812015801)^Math.imul(i+1,95868991);return ((h^(h>>>16))>>>0)/4294967296;};
   for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){
    const u=clamp((x-2)/(TW-5)),v=clamp((y-2)/(TH-5)),qx=Math.floor(x/2),qy=Math.floor(y/2);
    const c=pixel(x0+((qx+Math.floor(qy/7)*3)%w),y0+((qy+Math.floor(qx/8)*2)%h));
    if(s.fur){
      const bend=Math.floor(qy*.30+noise(Math.floor(qx/4),Math.floor(qy/5))*2.4);
      const n=noise(Math.floor((qx+bend)/2),Math.floor(qy/3)),fine=noise(qx+bend,qy);
      const broad=noise(Math.floor(qx/5),Math.floor(qy/8));
      const mix=ease(v),baseCol=base.map((b,j)=>b+(tip[j]-b)*mix);
      const shade=.91+(n-.5)*.26+(broad-.5)*.18+(fine-.5)*.10;
      put(X+x,Y+y,baseCol.map((b,j)=>Math.round(clamp(b*shade+(c[j]-mean[j])*.34,8,238))) as unknown as RGB);
      continue;
    }
    // Pašerák Vít standard: coarse 2×2 pixel-art clusters, bold fold valleys, back seams & worn hems.
    const kind=s.kind??'cloth',grain=noise(qx,qy);
    const fold=s.fold??(kind==='cloth'?.13:kind==='leather'?.065:kind==='metal'?.10:kind==='wood'?.14:.04);
    const phase=u*4+Math.sin(v*5.2)*.24+i;
    const folded=Math.sin(phase*Math.PI*2);
    const valley=Math.max(0,Math.sin((u*4+Math.sin(v*4.2)*.20+i+.23)*Math.PI*2)-.74);
    let bright=(kind==='cloth'?.94+folded*fold-valley*.38:kind==='leather'?.94+folded*fold:kind==='metal'?.89+folded*fold:kind==='wood'?.92+folded*fold:.98)+.05*(grain-.5);
    if(kind==='cloth'&&Math.abs(u-.5)<.015)bright*=.70;
    if(kind==='cloth'&&Math.abs(u-.5)>.017&&Math.abs(u-.5)<.031&&Math.floor(y/4)%2===0)bright*=1.16;
    if(kind==='leather'&&v>.85&&v<.90&&Math.floor(x/5)%2===0)bright*=1.18;
    if(v>.84)bright*=.92-.14*(v-.84)/.16;
    put(X+x,Y+y,[0,1,2].map(j=>Math.round(clamp((base[j]*.48+mean[j]*.26+c[j]*.26)*bright,8,240))) as unknown as RGB);
   }
  });
  this.texture=new THREE.DataTexture(a,AW,AH);this.texture.colorSpace=THREE.SRGBColorSpace;
  this.texture.minFilter=this.texture.magFilter=THREE.NearestFilter;this.texture.generateMipmaps=false;this.texture.needsUpdate=true;this.texture.name=label;
 }
 paint(x:number,y:number):UV{return [(clamp(x,0,this.width-1)+.5)/AW,1-(clamp(y,0,this.height-1)+.5)/AH];}
 material(k:string,u:number,v:number):UV{
  const i=this.tiles.get(k);if(i===undefined)throw new Error('Missing swatch '+k);
  return [(400+i%4*TW+2.5+clamp(u)*(TW-5))/AW,1-(Math.floor(i/4)*TH+2.5+clamp(v)*(TH-5))/AH];
 }
}
export type UV=readonly [number,number];
export type Mapping=(v:THREE.Vector3,normal:THREE.Vector3,s:number,t:number)=>UV;
export type Ring={center:THREE.Vector3;u:THREE.Vector3;v:THREE.Vector3;rag?:number;};
/** Closed loft of cross sections with a genuine thickness. Mapping is selected
 * per surface, not by camera. Jagged hems vary along the axial direction. */
export function loft(rings:readonly Ring[],map:Mapping,n=12,openEnd=false,exponent=.84):THREE.BufferGeometry{
 const points=rings.map((r,j)=>Array.from({length:n},(_,i)=>{
  const a=i/n*Math.PI*2,s=Math.sin(a),c=Math.cos(a),e=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),exponent);
  const p=r.center.clone().addScaledVector(r.u,e(s)).addScaledVector(r.v,e(c));
  if(r.rag)p.y+=r.rag*[.9,-.6,.35,-1,.25,-.2,.9,-.5,.4,-.9,.15,-.3][i%12];
  return p;
 }));
 const pos:number[]=[],uv:number[]=[];
 const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,coords:readonly [number,number][],out:THREE.Vector3)=>{
  const norm=b.clone().sub(a).cross(c.clone().sub(a));const vv=[a,b,c],cc=[...coords];
  if(norm.dot(out)<0){[vv[1],vv[2]]=[vv[2],vv[1]];[cc[1],cc[2]]=[cc[2],cc[1]];norm.negate();}
  norm.normalize();for(let i=0;i<3;i++){pos.push(...vv[i].toArray());uv.push(...map(vv[i],norm,cc[i][0],cc[i][1]));}
 };
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  const k=(i+1)%n,A=points[j][i],B=points[j][k],C=points[j+1][k],D=points[j+1][i],t=j/(rings.length-1),t1=(j+1)/(rings.length-1),s=i/n,s1=(i+1)/n;
  const o=A.clone().add(B).add(C).add(D).multiplyScalar(.25).sub(rings[j].center.clone().lerp(rings[j+1].center,.5));
  tri(A,B,C,[[s,t],[s1,t],[s1,t1]],o);tri(A,C,D,[[s,t],[s1,t1],[s,t1]],o);
 }
 for(const j of [0,rings.length-1]){
  if(j===rings.length-1&&openEnd)continue;
  const r=rings[j],out=r.center.clone().sub(rings[j===0?1:j-1].center);
  for(let i=0;i<n;i++)tri(r.center,points[j][i],points[j][(i+1)%n],[[.5,j?1:0],[i/n,j?1:0],[(i+1)/n,j?1:0]],out);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
export const ringY=(y:number,x:number,z:number,rx:number,rz:number,rag=0):Ring=>({center:V(x,y,z),u:V(rx,0,0),v:V(0,0,rz),rag});
export const ringZ=(z:number,x:number,y:number,rx:number,ry:number):Ring=>({center:V(x,y,z),u:V(rx,0,0),v:V(0,ry,0)});
export const sample=(a:PaintAtlas,k:string):Mapping=>(_p,_n,s,t)=>a.material(k,s,t);
 /** Organic lofts can keep a soft normal field across their pixel-painted
 * facets. Weld normals by position rather than UV, without merging vertices. */
export function softenOrganic(g:THREE.BufferGeometry){
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),sums=new Map<string,THREE.Vector3>();
 const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(',');
 for(let i=0;i<p.count;i++){const k=key(i),v=sums.get(k)??V();v.add(V(n.getX(i),n.getY(i),n.getZ(i)));sums.set(k,v);}
 for(let i=0;i<p.count;i++){const a=sums.get(key(i))!.clone().normalize();n.setXYZ(i,a.x,a.y,a.z);}
 return g;
}
export function mapGeo(g:THREE.BufferGeometry,atlas:PaintAtlas,k:string){
 const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,...atlas.material(k,uv.getX(i),1-uv.getY(i)));return g;
}
export function rod(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,atlas:PaintAtlas,k:string,sides=8){
 const d=b.clone().sub(a),g=mapGeo(new THREE.CylinderGeometry(r2,r1,d.length(),sides),atlas,k);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate(...a.clone().lerp(b,.5).toArray());return g;
}
export function solid(parent:THREE.Object3D,name:string,mat:THREE.Material,pivot:THREE.Vector3,gs:THREE.BufferGeometry[]){
 const pieces=gs.map(g=>{const q=g.index?g.toNonIndexed():g;if(q!==g)g.dispose();q.translate(-pivot.x,-pivot.y,-pivot.z);if(!q.hasAttribute('normal'))q.computeVertexNormals();return q;});
 const merged=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());if(!merged)throw new Error('Failed to merge '+name);
 merged.computeBoundingSphere();const m=new THREE.Mesh(merged,mat);m.name=name;m.castShadow=true;parent.add(m);return m;
}
export function joint(parent:THREE.Object3D,pivot:THREE.Vector3,parentPivot=V(),name='joint'){
 const g=new THREE.Group();g.name=name;g.position.copy(pivot).sub(parentPivot);parent.add(g);return g;
}
export const paintedMaterial=(atlas:PaintAtlas,emission=.13)=>makeMatte(new THREE.MeshStandardMaterial({map:atlas.texture,emissiveMap:atlas.texture,emissive:0xffffff,emissiveIntensity:emission,roughness:1,metalness:0}));
export type Limb={upper:THREE.Group;lower:THREE.Group;upperRest:THREE.Vector3;lowerRest:THREE.Vector3};
export const limb=(upper:THREE.Group,lower:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3):Limb=>({upper,lower,upperRest:b.clone().sub(a),lowerRest:c.clone().sub(b)});
/** Fixed lengths; independently posed paws or hands. */
export function solveLimb(l:Limb,target:THREE.Vector3,pole:THREE.Vector3){
 const a=l.upper.position,L1=l.upperRest.length(),L2=l.lowerRest.length(),delta=target.clone().sub(a),distance=clamp(delta.length(),Math.abs(L1-L2)+.001,L1+L2-.0001),axis=delta.lengthSq()>1e-8?delta.normalize():V(0,-1,0);
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));if(bend.lengthSq()<1e-8)bend.copy(V(1,0,0)).addScaledVector(axis,-axis.x);bend.normalize();
 const along=(L1*L1-L2*L2+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,L1*L1-along*along));
 const j=axis.clone().multiplyScalar(along).addScaledVector(bend,height),end=axis.clone().multiplyScalar(distance).sub(j);
 l.upper.quaternion.setFromUnitVectors(l.upperRest.clone().normalize(),j.normalize());
 l.lower.quaternion.setFromUnitVectors(l.lowerRest.clone().normalize(),end.applyQuaternion(l.upper.quaternion.clone().invert()).normalize());
}
export function tintMaterial(mat:THREE.MeshStandardMaterial,c:THREE.Color,e:THREE.Color,emission:number,opacity=1){
 mat.color.copy(c);mat.emissive.copy(e);mat.emissiveIntensity=emission;
 const fade=opacity<.999;if(fade!==mat.transparent){mat.transparent=fade;mat.depthWrite=!fade;mat.needsUpdate=true;}mat.opacity=clamp(opacity);
}
export function disposeActor(root:THREE.Group,materials:THREE.Material[],atlas:PaintAtlas,disposeTexture=true){
 root.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});materials.forEach(m=>m.dispose());if(disposeTexture)atlas.texture.dispose();root.removeFromParent();
}
