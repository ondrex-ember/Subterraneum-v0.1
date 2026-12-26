/** Original pixel masonry for the static Gothic cellars. Art only, no map data.
 * Diffuse, height and roughness have separate roles: the mortar is recessed,
 * worn stone has a shallow bevel; all surfaces are dry matte.
 */
import * as THREE from 'three';

export const GOTHIC_TORCH_Z = 0.39;
export const GOTHIC_LIGHT_OFFSET = 0.58;
export type GothicStone = 'wall'|'floor'|'vault';
const SIZE=128;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const wrap=(v:number,n:number)=>((v%n)+n)%n;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const hash=(x:number,y:number,s:number)=>{
 let n=Math.imul(x+31,374761393)^Math.imul(y+101,668265263)^Math.imul(s+57,1274126177);
 n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
};
function mottling(x:number,y:number,step:number,seed:number){
 const n=SIZE/step,u=x/step,v=y/step,a=Math.floor(u),b=Math.floor(v);
 const f=(t:number)=>t*t*(3-2*t);
 const h=(i:number,j:number)=>hash(wrap(i,n),wrap(j,n),seed);
 return mix(mix(h(a,b),h(a+1,b),f(u-a)),mix(h(a,b+1),h(a+1,b+1),f(u-a)),f(v-b));
}

export function gothicStonePixels(kind:GothicStone,variant=0,secret=false){
 const color=new Uint8Array(SIZE*SIZE*4),relief=new Float32Array(SIZE*SIZE),rough=new Uint8Array(color.length),normal=new Uint8Array(color.length);
 const floor=kind==='floor',vault=kind==='vault';
 const rows=floor?[0,27,51,78,101,128]:[0,21,42,63,85,106,128];
 const seed=(floor?117:vault?271:41)+variant*37;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,o=i*4;
  // Irregular but genuinely coursed masonry. Courses repeat across UV borders.
  const wave=Math.round((mottling(x,y,8,seed+21)-.5)*(floor?6:3));
  const vy=wrap(y+wave,SIZE);
  const row=rows.findIndex((r,k)=>k>0&&vy<r)-1;
  const top=rows[row],bottom=rows[row+1];
  const offset=Math.floor(hash(row,seed,15)*24)+(row%2)*18;
  const lean=Math.round((mottling(x,y,8,seed+27)-.5)*(floor?7:4));
  const u=wrap(x+offset+lean,SIZE);
  const a=26+Math.floor(hash(row,seed,21)*12),b=a+25+Math.floor(hash(row,seed,23)*18),c=b+27+Math.floor(hash(row,seed,27)*12);
  const cuts=[0,a,b,Math.min(c,110),128];
  const col=cuts.findIndex((r,k)=>k>0&&u<r)-1;
  const broad=mottling(x,y,16,seed),medium=mottling(x,y,8,seed+7),detail=mottling(x,y,4,seed+19);
  const small=mottling(Math.floor(x/2)*2,Math.floor(y/2)*2,4,seed+37);
  const chip=(medium>.77?1:0)+(detail>.84?1:0);
  const dx=Math.min(u-cuts[col],cuts[col+1]-1-u);
  const dy=Math.min(vy-top,bottom-1-vy);
  const edge=Math.min(dx,dy)-chip;
  const mortar=edge<1;
  const bevel=clamp((edge-1)/2.3,0,1);
  // Restrained mineral shades; no white "peeling" patches or single-pixel static.
    const stone=hash(col,row,seed);
  const grain=Math.round(((broad-.5)*28+(medium-.5)*29+(detail-.5)*19+(small-.5)*7)/4)*4;
  const base=(floor?89:vault?83:105)+(stone-.5)*(floor?34:vault?30:40)+grain;
  const edgeLight=!mortar&&(vy-top<=2+chip)?13:!mortar&&(bottom-1-vy<=2+chip)?-14:0;
  let lum=mortar?38+Math.round(broad*12):base+edgeLight-(1-bevel)*8;
  // Fine mineral patches and short, broken hairline fractures.
  const fissure=(!mortar&&stone>.64&&edge>3&&edge<13&&Math.abs(detail-.5)<.055&&medium<.40);
  if(fissure)lum-=12;
  if(!mortar&&broad<.32&&medium>.55)lum-=8;
  if(secret&&row===3&&col===1&&edge>=0&&edge<=2)lum+=mortar?-9:9;
  // Damp lower stonework + subtle mossy olive patina in crevices & damp wall bases.
  const damp=!floor&&!vault&&y>78?clamp((y-78)/50,0,1)*clamp((broad-.24)*1.9,0,1)*(variant%2===1?1.0:0.48):0;
  const moss=damp*(mortar?1.0:clamp((medium-.40)*2.2,0,1)) + (floor&&mortar&&broad>.54?0.45:0);
  lum-=damp*19;
  if(!floor&&!vault){
   if(y>106)lum-=11+Math.round(broad*7);
   if(y<16)lum-=6;
   if(variant%4===2&&detail>.68&&broad>.65)lum-=14;
   if(variant%4===3&&medium>.55&&broad<.32)lum+=9;
  }
  const tint=floor?[-1,0,2]:vault?[-1,0,1]:[0,1,2];
  color[o]=clamp(lum+tint[0]-damp*5-moss*14,0,255);
  color[o+1]=clamp(lum+tint[1]+damp*4+moss*11,0,255);
  color[o+2]=clamp(lum+tint[2]-damp*7-moss*18,0,255);
  color[o+3]=255;
  // Height is not luminance. Wide shallow grain and rounded, recessed joints.
  relief[i]=mortar?0.04:0.22+bevel*.65+(medium-.5)*.17+(detail-.5)*.055-(fissure?.045:0);
  const r=mortar?248:clamp(243+(medium-.5)*8,238,248);
  rough[o]=rough[o+1]=rough[o+2]=r;rough[o+3]=255;
 }
 const get=(x:number,y:number)=>relief[wrap(y,SIZE)*SIZE+wrap(x,SIZE)];
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const dx=(get(x-1,y)-get(x+1,y))*.72,dy=(get(x,y+1)-get(x,y-1))*.72;
  const l=Math.hypot(dx,dy,1),o=(y*SIZE+x)*4;
  normal[o]=128+127*dx/l;normal[o+1]=128+127*dy/l;normal[o+2]=128+127/l;normal[o+3]=255;
 }
 return {size:SIZE,color,normal,rough};
}
export function createGothicStoneTextures(kind:GothicStone,variant:number,anisotropy:number,secret=false){
 const p=gothicStonePixels(kind,variant,secret);
 const tex=(bytes:Uint8Array,srgb=false)=>{
  const t=new THREE.DataTexture(bytes,p.size,p.size,THREE.RGBAFormat);
  t.flipY=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;
  t.minFilter=srgb?THREE.NearestMipmapLinearFilter:THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=anisotropy;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;return t;
 };
 return {map:tex(p.color,true),normalMap:tex(p.normal),roughnessMap:tex(p.rough)};
}

/** Geometry-local baked AO, shared across all tiles for the same adjacent-wall
 * mask. Coordinates and UVs are untouched at the tile boundaries. No new lights. */
export function gothicFloorAO(mask:number,size:number){
 const g=new THREE.PlaneGeometry(size,size,3,3),pos=g.getAttribute('position'),uv=g.getAttribute('uv'),colors:number[]=[];
 const half=size/2,edge=.38,shade=(d:number)=>1-.29*Math.max(0,1-d/edge);
 for(let i=0;i<pos.count;i++){
  const move=(v:number)=>Math.abs(v)<half-.01?Math.sign(v)*(half-edge):v;
  const x=move(pos.getX(i)),y=move(pos.getY(i));pos.setXY(i,x,y);uv.setXY(i,x/size+.5,y/size+.5);
  const a=(mask&1?shade(half-y):1)*(mask&2?shade(half+y):1)*(mask&4?shade(half+x):1)*(mask&8?shade(half-x):1);
  const v=Math.max(.60,a);colors.push(v,v,v);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.rotateX(-Math.PI/2);return g;
}
export function gothicWallAO(width:number,height:number,sideMask=3){
 const g=new THREE.PlaneGeometry(width,height,3,3),p=g.getAttribute('position'),uv=g.getAttribute('uv'),colors:number[]=[];
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i);
  if(Math.abs(x)<width/2-.01)x=Math.sign(x)*(width/2-.24);
  if(Math.abs(y)<height/2-.01)y=y<0?-height/2+.30:height/2-.25;
  p.setXY(i,x,y);uv.setXY(i,x/width+.5,y/height+.5);
  const base=1-.32*Math.max(0,1-(y+height/2)/.30);
  const cornice=1-.27*Math.max(0,1-(height/2-y)/.25);
  const side=1-(((x<0?1:2)&sideMask)? .19:0)*Math.max(0,1-(width/2-Math.abs(x))/.24),a=Math.max(.60,base*cornice*side);
  colors.push(a,a,a);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g;
}

/** Continuous vault contact shadow. Uses real metre distances, not a texture band. */
export function gothicVaultAO(g:THREE.BufferGeometry,width:number,depth:number,edge=.46){
 const p=g.getAttribute('position'),c:number[]=[];
 for(let i=0;i<p.count;i++){
  const dx=Math.max(0,width/2-Math.abs(p.getX(i))),dz=Math.max(0,depth/2-Math.abs(p.getZ(i)));
  const a=Math.max(.60,(1-.26*Math.max(0,1-dx/edge))*(1-.26*Math.max(0,1-dz/edge)));
  c.push(a,a,a);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g;
}
