/** Original small 32px pixel paintings. Transparent cutouts; no collision or
 * inventory objects are created. One shared atlas for crossed props, decals and
 * tiny animated fauna. No external images, no reflection or per-pixel alpha blend.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {foragePixels,type ForageArt} from './forageArt';
import {DETAIL_SPRITES,detailPixels,type DetailSprite} from './dungeonDetails';

export const DUNGEON_SPRITES=['mushroom','glow_mushroom','root','flower','moss','lichen','firefly','frog','snake','spider','beetle','centipede','bat','bat_fold','rat','drop','fire','fire_alt','dripstone','rubble','bone','broken_jar','rotten_boards','wax','web',...DETAIL_SPRITES,'harvest_root','dry_moss','resin_root','rat_carcass','snake_carcass','wolf_carcass','toad_carcass','harvest_stones','harvest_mushrooms','fire_bed','hearth_bed','fire_bed_lit','hearth_bed_lit','focus_fire','focus_fire_alt','camp_bedroll','camp_bundle','cave_stone'] as const;
export type DungeonSprite=typeof DUNGEON_SPRITES[number];
const S=32,COLS=8,ROWS=Math.ceil(DUNGEON_SPRITES.length/COLS),CELL=64,W=CELL*COLS,H=CELL*ROWS;
export const DUNGEON_ATLAS_LAYOUT={cell:CELL,cols:COLS,rows:ROWS,width:W,height:H} as const;
type XY=readonly [number,number];

function paint(kind:DungeonSprite){
 const out=new Uint8Array(S*S*4);
 const dot=(x:number,y:number,color:number)=>{x=Math.round(x);y=Math.round(y);if(x<1||y<1||x>=S-1||y>=S-1)return;const i=(y*S+x)*4;out[i]=color>>16&255;out[i+1]=color>>8&255;out[i+2]=color&255;out[i+3]=255;};
 const rect=(x:number,y:number,w:number,h:number,c:number)=>{for(let v=0;v<h;v++)for(let u=0;u<w;u++)dot(x+u,y+v,c);};
 const ellipse=(x:number,y:number,rx:number,ry:number,c:number)=>{for(let dy=-Math.ceil(ry);dy<=ry;dy++)for(let dx=-Math.ceil(rx);dx<=rx;dx++)if(dx*dx/rx/rx+dy*dy/ry/ry<=1)dot(x+dx,y+dy,c);};
 const line=(a:XY,b:XY,c:number,thick=1)=>{const n=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),1);for(let i=0;i<=n;i++){const x=Math.round(a[0]+(b[0]-a[0])*i/n),y=Math.round(a[1]+(b[1]-a[1])*i/n);rect(x-Math.floor(thick/2),y-Math.floor(thick/2),thick,thick,c);}};
 const path=(p:XY[],c:number,thick=1)=>{for(let i=1;i<p.length;i++)line(p[i-1],p[i],c,thick);};
 const poly=(p:XY[],c:number)=>{for(let y=1;y<S-1;y++)for(let x=1;x<S-1;x++){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside)dot(x,y,c);}};
 const rng=(i:number)=>{let a=Math.imul(i+3,0x45d9f3b);a=Math.imul(a^(a>>>13),0x45d9f3b);return((a^(a>>>16))>>>0)/4294967296;};
 switch(kind){
 case 'mushroom':case 'glow_mushroom':{
  const glow=kind==='glow_mushroom',caps=glow?[0x48665b,0x7f9f88,0xb7ccb0]:[0x604633,0x9a6844,0xc79965];
  for(const [x,y,r] of [[7,19,5],[23,21,5],[16,12,8]]){
   path([[x-1,29],[x,25],[x,y+3]],0x625746,4);
   path([[x-1,28],[x-1,23],[x,y+3]],0xc5b69a,2);line([x+1,28],[x+1,y+4],0x8c7d66);
   ellipse(x,y+3,r,3,0x766750);ellipse(x,y+2,r-1,2,0xd1c19e);
   for(let z=x-r+2;z<x+r-1;z+=2)line([z,y+2],[x,y+4],0xa49679);
   poly([[x-r,y+2],[x-r+1,y-2],[x-r+3,y-5],[x-2,y-7],[x+3,y-6],[x+r-2,y-3],[x+r,y+1],[x+r-1,y+2]],caps[0]);
   poly([[x-r+1,y],[x-r+3,y-3],[x-2,y-6],[x+2,y-5],[x+r-2,y-2],[x+r-1,y]],caps[1]);
   line([x-r+3,y-3],[x-2,y-5],caps[2],2);dot(x+2,y-4,caps[2]);dot(x+4,y-2,caps[2]);dot(x-2,y,caps[0]);
  }break;
 }
 case 'root':{
  const roots:XY[][]=[[[7,1],[9,9],[7,15],[10,23],[8,30]],[[14,1],[13,8],[17,15],[15,21],[17,27]],[[21,1],[23,8],[21,13],[25,20],[24,27]],[[27,1],[26,5],[29,10]]];
  for(const r of roots){path(r,0x392c22,4);path(r.map(([x,y])=>[x-1,y]),0x765437,2);path(r.map(([x,y])=>[x-1,y+1]),0xa28056);for(let i=1;i<r.length-1;i++){const a=r[i];path([a,[a[0]-4,a[1]+4],[a[0]-5,a[1]+7]],0x57412d);}}
  break;
 }
 case 'flower':{
  for(const [x,y] of [[10,12],[22,7]]){
   path([[x-2,30],[x+1,23],[x-1,17],[x,y]],0x465b3f,2);line([x,29],[x,y+3],0x77835b);
   poly([[x,22],[x-6,19],[x-8,20],[x-5,24],[x,24]],0x596a48);line([x-6,20],[x,23],0x919769);
   poly([[x,25],[x+5,20],[x+7,20],[x+5,24],[x,25]],0x71805a);
   for(const [dx,dy] of [[0,-3],[-3,-1],[-2,3],[2,3],[3,-1]]){ellipse(x+dx,y+dy,2.1,2,0xa4a58c);ellipse(x+dx-1,y+dy-1,1.3,1.2,0xe0dcc0);}
   ellipse(x,y,2,2,0xb4a36a);dot(x-1,y-1,0xe0c880);
  }break;
 }
 case 'moss':case 'lichen':{
  const m=kind==='moss',palette=m?[0x34422d,0x596647,0x7b895b,0xa3a877]:[0x565e54,0x848b77,0xb1b5a0,0xced0b2];
  for(let i=0;i<75;i++){const x=3+rng(i*4)*26,y=(m?9:4)+rng(i*4+1)*(m?16:24);if((x-16)**2/175+(y-16)**2/130>1.3)continue;
   const r=1+rng(i*4+2)*2.3;ellipse(x,y,r,r*.75,palette[0]);ellipse(x-.5,y-.5,r*.8,r*.53,palette[1+Math.floor(rng(i*4+3)*3)]);
  }break;
 }
 case 'firefly': ellipse(16,16,2,2,0xb4a66a);rect(15,15,2,2,0xffe6a3);dot(16,14,0xffffc5);break;
 case 'frog':{
  ellipse(16,24,12,4,0x424e32);ellipse(8,21,6,6,0x4c603b);ellipse(24,21,6,6,0x4c603b);
  ellipse(16,19,10,9,0x536d43);ellipse(14,17,8,7,0x839163);
  ellipse(9,11,4,4,0x64774b);ellipse(23,11,4,4,0x64774b);
  ellipse(9,10,2,2,0xb4b47e);ellipse(23,10,2,2,0xb4b47e);dot(9,10,0x252b21);dot(23,10,0x252b21);
  ellipse(16,24,7,3,0xaca37b);line([10,20],[22,20],0x444c34);dot(11,15,0x536d43);dot(19,16,0x536d43);
  break;
 }
 case 'snake':{
  const p:XY[]=[[3,24],[8,20],[15,23],[24,21],[27,16],[22,11],[16,11],[11,15],[15,19],[21,18],[23,13]];
  path(p,0x323d2c,5);path(p,0x687d4d,3);
  for(let i=1;i<p.length;i++){const [x,y]=p[i];dot(x-1,y-1,0xa1ab71);dot(x+1,y+1,0x4c5838);}
  ellipse(23,12,4,4,0x768656);dot(21,11,0xd6c17c);dot(25,11,0x1d2419);line([26,13],[29,13],0x9e5147);break;
 }
 case 'spider':case 'beetle':case 'centipede':{
  if(kind==='centipede'){for(let i=0;i<9;i++){const x=5+i*2.7,y=17+Math.round(Math.sin(i*.8)*3);line([x,y],[x-1,y+4],0x6c4a31);line([x,y],[x+2,y-4],0x775134);ellipse(x,y,2.2,2.2,i%2?0xa17c4d:0x765335);dot(x-1,y-1,0xb89965);}break;}
  const insect=kind==='beetle';
  for(let i=0;i<(insect?3:4);i++)for(const d of [-1,1])path([[16+d*3,11+i*4],[16+d*8,9+i*4],[16+d*13,13+i*4]],0x4c3b2e,1);
  ellipse(16,18,6,8,insect?0x394b31:0x4f4033);ellipse(14,16,4,6,insect?0x788458:0x7d6853);
  ellipse(16,9,4,4,0x463b2e);dot(14,8,0x9b8162);dot(18,8,0x9b8162);
  if(insect)line([16,12],[16,24],0x2d3727);else for(let i=0;i<5;i++)dot(12+i*2,16+i%2,0x968064);
  break;
 }
 case 'bat':case 'bat_fold':{
  const fold=kind==='bat_fold',left:XY[]=fold?[[14,13],[7,4],[4,7],[7,17],[9,19],[12,16],[14,20]]:[[14,13],[9,8],[2,9],[3,16],[6,14],[8,20],[11,17],[14,21]];
  poly(left,0x322c2c);poly(left.map(([x,y])=>[32-x,y]),0x322c2c);
  for(const d of [-1,1]){line([16+d,15],[16+d*(fold?9:12),fold?6:10],0x695447);line([16+d,16],[16+d*7,19],0x59493f);}
  ellipse(16,17,3,6,0x59473d);ellipse(16,11,3,4,0x70594b);poly([[13,10],[13,5],[16,9],[19,5],[19,10]],0x675246);dot(14,11,0xc19a6c);dot(18,11,0xc19a6c);break;
 }
 case 'rat':{
  path([[6,25],[3,24],[2,20],[5,18]],0x927361,2);
  ellipse(14,21,10,6,0x4c4136);ellipse(13,19,8,5,0x82715d);ellipse(23,19,6,5,0x6b5b4b);ellipse(21,14,3,3,0x9c7d69);ellipse(20,14,2,2,0x624b42);
  poly([[25,17],[30,20],[26,22],[23,21]],0x9b8871);dot(25,18,0x201e1a);dot(29,20,0x41332d);rect(10,25,5,2,0x9e856d);rect(22,24,4,2,0x9e856d);break;
 }
 case 'drop': poly([[16,3],[12,17],[11,24],[14,28],[18,28],[21,24],[20,17]],0x668d8f);line([15,12],[14,23],0xb0cccb,2);break;
 case 'fire':case 'fire_alt':{
  const alt=kind==='fire_alt';
  poly([[4,29],[4,21],[8,14],[9,7],[13,13],[16,2+(alt?4:0)],[20,10],[22,4+(alt?6:0)],[24,14],[27,19],[28,29]],0x9f351c);
  poly([[7,29],[7,22],[12,15],[12,9],[16,18],[19,7],[21,17],[24,15],[25,23],[25,29]],0xe66b24);
  poly([[11,29],[10,23],[14,18],[15,13],[18,22],[21,17],[22,23],[22,29]],0xf8b148);
  poly([[14,29],[13,25],[16,20],[18,24],[19,21],[20,29]],0xffe6a4);
  dot(16,6+3*Number(alt),0xffbd63);dot(23,2+3*Number(!alt),0xc86d32);break;
 }
 case 'dripstone':{
  poly([[2,30],[5,26],[8,26],[10,14],[12,17],[14,4],[17,1],[19,10],[22,15],[24,21],[27,26],[30,30]],0x55554d);
  poly([[6,29],[9,24],[11,14],[13,17],[16,3],[16,18],[14,27],[21,30]],0xc0bca7);
  poly([[17,3],[19,12],[21,17],[23,25],[28,29],[19,29],[17,22]],0x888a7c);
  path([[15,9],[14,15],[13,25]],0xd7cfba);path([[19,13],[18,21],[22,27]],0x696b60);
  for(let i=0;i<12;i++){const x=9+rng(i)*13,y=18+rng(i+30)*10;dot(x,y,0x9b9b8a);}break;
 }
 case 'rubble':{
  const stones:XY[][]=[[[2,28],[3,22],[10,19],[15,22],[16,29]],[[10,29],[12,24],[15,15],[22,13],[27,20],[29,29]],[[19,29],[22,23],[29,21],[30,29]]];
  for(const st of stones){poly(st,0x67675f);const a=st[1],b=st[2],c=st[3];poly([a,b,c,[c[0]-2,c[1]+4],[a[0]+1,a[1]+3]],0xa7a494);line(a,b,0xc1bdab);line(st[st.length-2],st[st.length-1],0x4c514a);}
  for(let i=0;i<10;i++)ellipse(2+rng(i)*28,28+rng(i+11)*2,1.5,1,0x858677);break;
 }
 case 'bone':{
  path([[6,25],[25,16]],0x766c56,5);line([6,24],[25,15],0xc6b89a,3);ellipse(6,25,3,3,0xd8c9a9);ellipse(25,16,3,3,0xb2a58b);
  ellipse(16,24,6,5,0x80755e);ellipse(15,22,5,4,0xc6b79b);rect(12,21,2,2,0x504a3d);rect(17,21,2,2,0x504a3d);rect(14,25,4,2,0xa1987e);break;
 }
 case 'broken_jar':{
  poly([[6,27],[4,21],[5,12],[10,9],[10,5],[14,5],[13,11],[17,14],[15,18],[20,16],[18,26],[14,29]],0x714832);
  poly([[7,26],[6,16],[10,12],[11,7],[13,7],[12,13],[15,16],[13,25],[12,28]],0xad7951);
  path([[7,16],[9,14],[11,14]],0xcf9b6b,2);line([5,22],[14,24],0x593a29,2);poly([[18,28],[22,23],[28,24],[30,29]],0x925c3e);line([22,23],[28,24],0xc38d5e);
  break;
 }
 case 'rotten_boards':{
  for(const p of [[[2,24],[24,6],[28,11],[6,29]],[[8,28],[13,24],[26,17],[30,21],[13,30]]] as XY[][]){
   poly(p,0x503b28);path(p.slice(0,3),0x967047);line([p[0][0]+2,p[0][1]],[p[1][0],p[1][1]+2],0x705436,2);dot(p[1][0],p[1][1]+3,0x2d2822);}
  line([15,15],[20,12],0xa68252);line([15,26],[22,22],0x312c23);break;
 }
 case 'wax':{
  poly([[3,28],[5,25],[10,26],[15,19],[16,24],[22,26],[27,25],[30,29]],0x897c55);
  poly([[6,27],[12,25],[14,20],[17,26],[23,27],[26,26],[28,28]],0xc6b47a);
  line([15,22],[15,26],0xe2d6a0);dot(24,28,0xe2d6a0);break;
 }
 case 'web':{
  const origin:XY=[2,2],ends:XY[]=[[30,2],[30,15],[18,23],[8,30],[2,30]];
  for(const e of ends)line(origin,e,0x9a9381);
  for(const k of [.26,.48,.72,.95])for(let i=1;i<ends.length;i++){
   const a=ends[i-1],b=ends[i],x:XY=[origin[0]+(a[0]-origin[0])*k,origin[1]+(a[1]-origin[1])*k],y:XY=[origin[0]+(b[0]-origin[0])*k,origin[1]+(b[1]-origin[1])*k];
   path([x,[(x[0]+y[0])*.5-1,(x[1]+y[1])*.5-1],y],0x79796e);}
  break;
 }
 }
 return out;
}
let bytes:Uint8Array|undefined;
export function dungeonSpritePixels(){
 if(bytes)return bytes;
 bytes=new Uint8Array(W*H*4);
 const detailed=['bone','broken_jar','rotten_boards','wax','web','rubble',...DETAIL_SPRITES] as const;
 DUNGEON_SPRITES.forEach((kind,i)=>{
  const high=detailed.includes(kind as typeof detailed[number]),p=['harvest_root','dry_moss','resin_root','rat_carcass','snake_carcass','wolf_carcass','toad_carcass','harvest_stones','harvest_mushrooms','fire_bed','hearth_bed','fire_bed_lit','hearth_bed_lit','focus_fire','focus_fire_alt','camp_bedroll','camp_bundle','cave_stone'].includes(kind)?foragePixels(kind as ForageArt):high?detailPixels(kind as DetailSprite|'bone'|'broken_jar'|'rotten_boards'|'wax'|'web'|'rubble'):paint(kind);
  const x=(i%COLS)*CELL,y=Math.floor(i/COLS)*CELL;
  for(let row=0;row<CELL;row++)for(let col=0;col<CELL;col++){
   const j=high?(row*CELL+col)*4:((row>>1)*S+(col>>1))*4;
   bytes!.set(p.subarray(j,j+4),((y+row)*W+x+col)*4);
  }
 });
 return bytes;
}
export function spriteCell(kind:DungeonSprite):[number,number]{const index=DUNGEON_SPRITES.indexOf(kind);return [index%COLS,ROWS-1-Math.floor(index/COLS)];}
export class DungeonSpriteAtlas{
 readonly texture:THREE.DataTexture;
 readonly solid:THREE.MeshLambertMaterial;
 readonly lit:THREE.MeshBasicMaterial;
 private readonly variableSolid:THREE.MeshLambertMaterial;
 private readonly variableLit:THREE.MeshBasicMaterial;
 constructor(){
  this.texture=new THREE.DataTexture(dungeonSpritePixels(),W,H,THREE.RGBAFormat);
  this.texture.flipY=true;this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.magFilter=this.texture.minFilter=THREE.NearestFilter;this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
  const props={map:this.texture,alphaTest:.5,side:THREE.DoubleSide};
  this.solid=new THREE.MeshLambertMaterial(props);
  this.lit=new THREE.MeshBasicMaterial(props);
  this.variableSolid=new THREE.MeshLambertMaterial(props);this.variableLit=new THREE.MeshBasicMaterial(props);
  for(const m of [this.variableSolid,this.variableLit]){
   m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 atlasCell;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
     vMapUv=(vMapUv+atlasCell)/vec2(${COLS}.0,${ROWS}.0);`);
   };
   m.customProgramCacheKey=()=> 'subterra-cutout-atlas-v2';
  }
 }
 geometry(cross=false,kind?:DungeonSprite){
  const first=new THREE.PlaneGeometry(1,1);
  let geo:THREE.BufferGeometry=first;
  if(cross){const second=first.clone();second.rotateY(Math.PI/2);geo=mergeGeometries([first,second])!;first.dispose();second.dispose();}
  if(kind){
   const [x,y]=spriteCell(kind),uv=geo.getAttribute('uv');
   for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+x)/COLS,(uv.getY(i)+y)/ROWS);
  }
  return geo;
 }
 batch(kinds:readonly DungeonSprite[],cross=false,glow=false){
  const geo=this.geometry(cross),atlasCells=new Float32Array(kinds.length*2);
  kinds.forEach((k,i)=>atlasCells.set(spriteCell(k),i*2));
  geo.setAttribute('atlasCell',new THREE.InstancedBufferAttribute(atlasCells,2));
  return new THREE.InstancedMesh(geo,glow?this.variableLit:this.variableSolid,kinds.length);
 }
 get materials(){return [this.solid,this.lit,this.variableSolid,this.variableLit] as const;}
 dispose(){this.texture.dispose();for(const m of this.materials)m.dispose();}
}
