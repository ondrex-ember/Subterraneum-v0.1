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
  const glow=kind==='glow_mushroom';
  const outline=glow?0x1f3330:0x2d2119;
  const caps=glow?[0x497367,0x87b49b,0xcfe6cf]:[0x634530,0x9e6a45,0xd2a26c];
  for(const [x,y,r] of [[7,19,5],[23,21,5],[16,12,8]]){
   path([[x-1,29],[x,25],[x,y+3]],outline,5);
   path([[x-1,28],[x,25],[x,y+3]],0x695c4a,4);
   path([[x-1,28],[x-1,23],[x,y+3]],glow?0xcad6c5:0xc9ba9d,2);line([x+1,28],[x+1,y+4],0x8c7d66);
   ellipse(x,y+3,r+1,3.4,outline);ellipse(x,y+3,r,3,0x766750);ellipse(x,y+2,r-1,2,glow?0xc2d8c5:0xd6c6a2);
   for(let z=x-r+2;z<x+r-1;z+=2)line([z,y+2],[x,y+4],glow?0x7e9e8e:0xa49679);
   poly([[x-r-1,y+2],[x-r,y-3],[x-r+2,y-6],[x-2,y-8],[x+3,y-7],[x+r-1,y-4],[x+r+1,y+1],[x+r,y+3]],outline);
   poly([[x-r,y+2],[x-r+1,y-2],[x-r+3,y-5],[x-2,y-7],[x+3,y-6],[x+r-2,y-3],[x+r,y+1],[x+r-1,y+2]],caps[0]);
   poly([[x-r+1,y],[x-r+3,y-3],[x-2,y-6],[x+2,y-5],[x+r-2,y-2],[x+r-1,y]],caps[1]);
   line([x-r+3,y-3],[x-2,y-5],caps[2],2);dot(x+2,y-4,caps[2]);dot(x+4,y-2,caps[2]);dot(x-2,y,caps[0]);
  }break;
 }
 case 'root':{
  const roots:XY[][]=[[[7,1],[9,9],[7,15],[10,23],[8,30]],[[14,1],[13,8],[17,15],[15,21],[17,27]],[[21,1],[23,8],[21,13],[25,20],[24,27]],[[27,1],[26,5],[29,10]]];
  for(const r of roots){path(r,0x33261d,4);path(r.map(([x,y])=>[x-1,y]),0x765437,2);path(r.map(([x,y])=>[x-1,y+1]),0xa88459);for(let i=1;i<r.length-1;i++){const a=r[i];path([a,[a[0]-4,a[1]+4],[a[0]-5,a[1]+7]],0x57412d);}}
  break;
 }
 case 'flower':{
  for(const [x,y] of [[10,12],[22,7]]){
   path([[x-2,30],[x+1,23],[x-1,17],[x,y]],0x3b4e34,2);line([x,29],[x,y+3],0x77835b);
   poly([[x,22],[x-6,19],[x-8,20],[x-5,24],[x,24]],0x596a48);line([x-6,20],[x,23],0x919769);
   poly([[x,25],[x+5,20],[x+7,20],[x+5,24],[x,25]],0x71805a);
   for(const [dx,dy] of [[0,-3],[-3,-1],[-2,3],[2,3],[3,-1]]){ellipse(x+dx,y+dy,2.2,2.1,0x8f927a);ellipse(x+dx-1,y+dy-1,1.3,1.2,0xe4e0c4);}
   ellipse(x,y,2,2,0xb4a36a);dot(x-1,y-1,0xe4cc82);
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
  ellipse(16,25,13,4.2,0x22291c);ellipse(8,21,6.8,6.5,0x262f1f);ellipse(24,21,6.8,6.5,0x262f1f);
  ellipse(16,19,11,9.8,0x262f1f);
  ellipse(16,24,12,3.6,0x435133);ellipse(8,21,5.6,5.6,0x4c613b);ellipse(24,21,5.6,5.6,0x4c613b);
  ellipse(16,19,9.6,8.6,0x577043);ellipse(14,17,7.6,6.6,0x869864);ellipse(13,15,4.2,3.2,0xb2bc84);
  ellipse(9,11,4.6,4.6,0x262f1f);ellipse(23,11,4.6,4.6,0x262f1f);
  ellipse(9,11,3.6,3.6,0x697e4e);ellipse(23,11,3.6,3.6,0x697e4e);
  ellipse(9,10,2,2,0xd4c97e);ellipse(23,10,2,2,0xd4c97e);rect(8,10,2,1,0x1d2219);rect(22,10,2,1,0x1d2219);
  ellipse(16,24,7,2.8,0xb8ae84);line([10,20],[22,20],0x3c452e);dot(11,15,0x4c613b);dot(19,16,0x4c613b);dot(16,13,0x4c613b);
  break;
 }
 case 'snake':{
  const p:XY[]=[[3,24],[8,20],[15,23],[24,21],[27,16],[22,11],[16,11],[11,15],[15,19],[21,18],[23,13]];
  path(p,0x232b1e,7);path(p,0x4c5a39,5);path(p,0x788c56,3);
  for(let i=1;i<p.length;i++){const [x,y]=p[i];dot(x-1,y-1,0xb3bd80);dot(x+1,y+1,0x3f4c2f);}
  ellipse(23,12,4.6,4.4,0x232b1e);ellipse(23,12,3.6,3.4,0x7c9059);ellipse(22,11,2.2,1.8,0xa6b376);
  dot(24,11,0xe2ca7e);dot(25,11,0x1b2117);line([27,12],[30,12],0xb5574c);dot(30,11,0xb5574c);dot(30,13,0xb5574c);break;
 }
 case 'spider':case 'beetle':case 'centipede':{
  if(kind==='centipede'){
   for(let i=0;i<9;i++){
    const x=5+i*2.7,y=16+Math.round(Math.sin(i*.8)*3);
    line([x,y],[x-1,y+5],0x302218,2);line([x,y],[x+1,y-5],0x302218,2);
    line([x,y],[x-1,y+4],0x855b39);line([x,y],[x+1,y-4],0x855b39);
   }
   for(let i=0;i<9;i++){
    const x=5+i*2.7,y=16+Math.round(Math.sin(i*.8)*3);
    ellipse(x,y,2.8,2.8,0x2a1d15);ellipse(x,y,2.1,2.1,i%2?0xba8b54:0x8c603b);dot(x-1,y-1,0xd8b478);
   }
   line([27,15],[30,12],0x8c603b);line([27,17],[30,20],0x8c603b);
   break;
  }
  const insect=kind==='beetle';
  for(let i=0;i<(insect?3:4);i++)for(const d of [-1,1]){
   path([[16+d*3,11+i*4],[16+d*8,9+i*4],[16+d*13,13+i*4]],0x241d17,2);
   path([[16+d*3,11+i*4],[16+d*8,9+i*4],[16+d*13,13+i*4]],insect?0x5c5342:0x6e5947,1);
  }
  ellipse(16,18,7,9,0x201a16);ellipse(16,18,6,8,insect?0x485b3c:0x594739);
  ellipse(14,16,4,6,insect?0x849564:0x8d765f);
  ellipse(16,9,4.8,4.6,0x201a16);ellipse(16,9,3.8,3.6,insect?0x46543a:0x5a483a);
  dot(14,8,0xc4a982);dot(18,8,0xc4a982);
  if(insect){line([16,12],[16,25],0x283222);dot(13,14,0xb7c28c);dot(14,15,0xb7c28c);}
  else{dot(15,15,0xb69c79);dot(17,15,0xb69c79);dot(16,18,0xb69c79);dot(15,21,0x9e8465);dot(17,21,0x9e8465);}
  break;
 }
 case 'bat':case 'bat_fold':{
  const fold=kind==='bat_fold';
  const left:XY[]=fold?[[14,13],[7,4],[3,7],[6,17],[9,20],[12,17],[14,21]]:[[14,13],[9,7],[2,9],[3,17],[6,15],[9,21],[12,18],[14,22]];
  const right:XY[]=left.map(([x,y])=>[32-x,y]);
  const outlineWing=(p:XY[])=>{for(let i=0;i<p.length;i++)line(p[i],p[(i+1)%p.length],0x1c1718,2);};
  outlineWing(left);outlineWing(right);
  poly(left,0x4c3e39);poly(right,0x4c3e39);
  // Lighter inner membrane fold so wing silhouette reads clearly against dark slate fog.
  const innerL:XY[]=fold?[[13,14],[8,7],[5,9],[8,16],[12,16]]:[[13,14],[9,9],[4,11],[5,15],[9,18],[12,17]];
  poly(innerL,0x625048);poly(innerL.map(([x,y])=>[32-x,y]),0x625048);
  for(const d of [-1,1]){
   line([16+d,15],[16+d*(fold?9:13),fold?6:10],0x9e836d);
   line([16+d,16],[16+d*(fold?8:11),fold?14:15],0x856d5b);
   line([16+d,16],[16+d*7,19],0x786252);
  }
  ellipse(16,17,4,6.6,0x1c1718);ellipse(16,17,3.2,5.8,0x6e584a);ellipse(16,17,1.8,3.8,0x8a705d);
  ellipse(16,11,4,4.5,0x1c1718);ellipse(16,11,3.2,3.8,0x7e6555);
  poly([[12,10],[12,4],[16,9],[20,4],[20,10]],0x1c1718);
  poly([[13,10],[13,5],[16,9],[19,5],[19,10]],0x856a58);
  dot(14,11,0xeab96c);dot(18,11,0xeab96c);dot(14,10,0xffe4a8);dot(18,10,0xffe4a8);break;
 }
 case 'rat':{
  // Grounded shadow strip under paws, crisp 1px dark silhouette, arched furry back & pale catchlight.
  ellipse(16,26,11,2.2,0x211b17);
  path([[7,24],[3,23],[2,19],[5,17]],0x261f1a,4);
  path([[7,24],[3,23],[2,19],[5,17]],0xa68370,2);dot(3,20,0xc09b86);
  ellipse(14,20,10.8,6.8,0x261f1a);ellipse(23,19,6.8,5.6,0x261f1a);
  poly([[24,16],[30,19],[29,22],[23,22]],0x261f1a);
  ellipse(14,20,9.6,5.8,0x52453a);ellipse(13,18,8,4.6,0x887662);ellipse(13,16,5.6,2.4,0xa9967c);
  ellipse(23,19,5.6,4.5,0x766554);ellipse(21,14,3.4,3.4,0x261f1a);ellipse(21,14,2.5,2.5,0xa88672);ellipse(20,14,1.5,1.5,0x5c453c);
  poly([[25,17],[29,19],[26,21],[23,20]],0xa38f78);
  dot(25,18,0x191714);dot(24,17,0xe2d5bb);dot(29,19,0x45322c);
  rect(9,24,5,2,0xa88d74);rect(21,23,4,2,0xa88d74);break;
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
  poly([[2,30],[5,26],[8,26],[10,14],[12,17],[14,4],[17,1],[19,10],[22,15],[24,21],[27,26],[30,30]],0x3e3e38);
  poly([[6,29],[9,24],[11,14],[13,17],[16,3],[16,18],[14,27],[21,30]],0xc2bea9);
  poly([[17,3],[19,12],[21,17],[23,25],[28,29],[19,29],[17,22]],0x858779);
  path([[15,9],[14,15],[13,25]],0xdcd4be);path([[19,13],[18,21],[22,27]],0x606258);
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

/** Soft upward+camera-facing normal & Bayer pixel-art shading for thin cutout sprites. */
function patchSpriteFragment(fragmentShader:string):string{
 return fragmentShader
  .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   vec3 spriteUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
   normal = normalize( spriteUp * 0.82 + vec3( 0.0, 0.0, 0.57 ) );`)
  .replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   vec3 spCol = gl_FragColor.rgb;
   float spLum = dot(spCol, vec3(0.2126, 0.7152, 0.0722));
   vec2 spP4 = mod(floor(gl_FragCoord.xy), 4.0);
   vec2 spLo = mod(spP4, 2.0);
   vec2 spHi = floor(spP4 * 0.5);
   float spBayer = (4.0 * mod(spLo.x * 2.0 + spLo.y * 3.0, 4.0) + mod(spHi.x * 2.0 + spHi.y * 3.0, 4.0) + 0.5) / 16.0 - 0.5;
   float spLevels = 24.0;
   float spBand = floor(spLum * spLevels + 0.5 + spBayer * 0.90) / spLevels;
   vec3 spGraded = spCol * mix(1.0, spBand / max(spLum, 0.025), 0.56);
   float spShadow = smoothstep(0.26, 0.03, spLum);
   spGraded = mix(spGraded, spGraded * vec3(0.86, 0.94, 1.14), spShadow * 0.42);
   gl_FragColor.rgb = clamp(spGraded, 0.0, 1.0);`);
}

export class DungeonSpriteAtlas{
 readonly texture:THREE.DataTexture;
 readonly solid:THREE.MeshLambertMaterial;
 readonly lit:THREE.MeshBasicMaterial;
 private readonly variableSolid:THREE.MeshLambertMaterial;
 private readonly variableGlow:THREE.MeshLambertMaterial;
 private readonly variableLit:THREE.MeshBasicMaterial;
 constructor(){
  this.texture=new THREE.DataTexture(dungeonSpritePixels(),W,H,THREE.RGBAFormat);
  this.texture.flipY=true;this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.magFilter=this.texture.minFilter=THREE.NearestFilter;this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
  const props={map:this.texture,alphaTest:.5,side:THREE.DoubleSide};
  this.solid=new THREE.MeshLambertMaterial(props);
  this.solid.onBeforeCompile=shader=>{shader.fragmentShader=patchSpriteFragment(shader.fragmentShader);};
  this.solid.customProgramCacheKey=()=>'subterra-cutout-solid-v3';
  this.lit=new THREE.MeshBasicMaterial(props);
  this.variableSolid=new THREE.MeshLambertMaterial(props);
  this.variableGlow=new THREE.MeshLambertMaterial({...props,emissive:0x244a3e,emissiveIntensity:.58});
  this.variableLit=new THREE.MeshBasicMaterial(props);
  const atlasUv=(vertexShader:string)=>'attribute vec2 atlasCell;\n'+vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   vMapUv=(vMapUv+atlasCell)/vec2(${COLS}.0,${ROWS}.0);`);
  this.variableSolid.onBeforeCompile=shader=>{shader.vertexShader=atlasUv(shader.vertexShader);shader.fragmentShader=patchSpriteFragment(shader.fragmentShader);};
  this.variableSolid.customProgramCacheKey=()=>'subterra-cutout-atlas-solid-v3';
  this.variableGlow.onBeforeCompile=shader=>{shader.vertexShader=atlasUv(shader.vertexShader);shader.fragmentShader=patchSpriteFragment(shader.fragmentShader);};
  this.variableGlow.customProgramCacheKey=()=>'subterra-cutout-atlas-glow-v3';
  this.variableLit.onBeforeCompile=shader=>{shader.vertexShader=atlasUv(shader.vertexShader);};
  this.variableLit.customProgramCacheKey=()=>'subterra-cutout-atlas-lit-v2';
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
 batch(kinds:readonly DungeonSprite[],cross=false,glow:boolean|'soft'=false){
  const geo=this.geometry(cross),atlasCells=new Float32Array(kinds.length*2);
  kinds.forEach((k,i)=>atlasCells.set(spriteCell(k),i*2));
  geo.setAttribute('atlasCell',new THREE.InstancedBufferAttribute(atlasCells,2));
  const mat=glow===true?this.variableLit:glow==='soft'?this.variableGlow:this.variableSolid;
  return new THREE.InstancedMesh(geo,mat,kinds.length);
 }
 get materials(){return [this.solid,this.lit,this.variableSolid,this.variableGlow,this.variableLit] as const;}
 dispose(){this.texture.dispose();for(const m of this.materials)m.dispose();}
}
