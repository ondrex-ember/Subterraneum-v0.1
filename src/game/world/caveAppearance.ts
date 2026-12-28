/** Rendering metadata only. Never used by movement, loot, combat or save files.
 * World coordinates here are in tiles; the roof sampler returns meters.
 */
import {CHUNK,TILE_METERS,chunkOf,hash32,caveChunk} from './coords';
import {worldLayout} from './worldLayout';
import {RECIPE_VERSION,recipeOf,type Recipe} from './recipe';

export type CaveVisualStyle='limestone'|'wet'|'ochre'|'mine'|'hall'|'entry';
type RGB=readonly [number,number,number];
interface VisualProfile{
 floor:RGB;wall:RGB;roof:RGB;
 ceiling:number; // height gained over the common minimum in wide pockets
 formations:number;
 damp:number;
}
export const CAVE_VISUAL_PROFILES:Readonly<Record<CaveVisualStyle,VisualProfile>>={
 limestone:{floor:[112,105,90],wall:[145,137,118],roof:[124,120,105],ceiling:3.30,formations:.78,damp:.10},
 wet:{floor:[69,93,91],wall:[113,132,126],roof:[88,116,117],ceiling:3.95,formations:.95,damp:.95},
 ochre:{floor:[120,82,57],wall:[146,104,75],roof:[112,79,59],ceiling:2.55,formations:.65,damp:.08},
 mine:{floor:[99,83,66],wall:[128,113,91],roof:[99,90,73],ceiling:1.75,formations:.28,damp:.24},
 hall:{floor:[122,114,94],wall:[159,150,129],roof:[128,126,113],ceiling:3.45,formations:.72,damp:.12},
 entry:{floor:[111,105,88],wall:[153,140,119],roof:[127,122,107],ceiling:3.20,formations:.45,damp:.10},
};
const SECTORS:readonly CaveVisualStyle[]=['limestone','wet','ochre','mine'];
export const caveStyleName:Record<CaveVisualStyle,string>={
 limestone:'Vápencové dutiny',wet:'Mokré jeskyně',ochre:'Rezavý kras',mine:'Staré štoly',hall:'Síň ozvěn',entry:'Útočiště · horní galerie',
};
/** The three first exits show different geology. Further sectors extend in coherent 2×2 areas. */
export function visualStyle(seed:number,cx:number,cy:number,version=1):CaveVisualStyle{
 if(caveChunk(cx,cy))return cx===0?(cy===0?'hall':'entry'):(cy===0?'wet':'mine');
 if(version>=2){const layout=worldLayout(seed,cx,cy,version);if(recipeOf(seed,version).water==='flood'&&(layout==='dome'||layout==='labyrinth'))return 'wet';return layout==='dome'?'limestone':layout==='fissure'||layout==='cistern'?'wet':layout==='mine'||layout==='forge'?'mine':layout==='chapel'||layout==='ossuary'?'hall':'ochre';}
 if(cx===0&&cy===-1)return 'limestone';
 if(cx===2&&cy===0)return 'wet';
 if(cx===1&&cy===2)return 'ochre';
 return SECTORS[hash32(seed,Math.floor(cx/2),Math.floor(cy/2),0x51c4)%SECTORS.length];
}

/** The rock of a world colours everything beyond the two halls. */
const ROCK:Readonly<Record<Recipe['stone'],RGB>>={limestone:[1,1,1],rust:[1.10,.86,.70],slate:[.68,.86,1.13],calcite:[1.36,1.38,1.40],basalt:[.56,.55,.60]};
const stained=(c:RGB,k:RGB):RGB=>[Math.min(235,c[0]*k[0]),Math.min(235,c[1]*k[1]),Math.min(235,c[2]*k[2])];
const profiles=new Map<string,VisualProfile>();
function profileAt(seed:number,cx:number,cy:number,version:number):VisualProfile{
 const style=visualStyle(seed,cx,cy,version),plain=CAVE_VISUAL_PROFILES[style];
 if(version!==RECIPE_VERSION||caveChunk(cx,cy))return plain;
 const {stone}=recipeOf(seed,version);if(stone==='limestone')return plain;
 const key=style+stone,known=profiles.get(key);if(known)return known;
 const k=ROCK[stone],p={...plain,floor:stained(plain.floor,k),wall:stained(plain.wall,k),roof:stained(plain.roof,k)};
 profiles.set(key,p);return p;
}
/** Roofs hang low in narrow worlds and high in the great halls; eased in from the chunk border. */
const ROOF:Readonly<Record<Recipe['shape'],number>>={domes:1,tight:.45,halls:1.3,rifts:1.15,works:.7};
export const smooth01=(n:number)=>{const a=Math.max(0,Math.min(1,n));return a*a*(3-2*a);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const blendRGB=(a:RGB,b:RGB,t:number):RGB=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
function blendProfile(a:VisualProfile,b:VisualProfile,t:number):VisualProfile{
 if(t===0||a===b)return a;if(t===1)return b;
 return {floor:blendRGB(a.floor,b.floor,t),wall:blendRGB(a.wall,b.wall,t),roof:blendRGB(a.roof,b.roof,t),ceiling:lerp(a.ceiling,b.ceiling,t),formations:lerp(a.formations,b.formations,t),damp:lerp(a.damp,b.damp,t)};
}
const TRANSITION=2.25;
function axis(v:number):[number,number,number]{
 const c=chunkOf(v),local=v-c*CHUNK;
 if(local<TRANSITION)return [c-1,c,smooth01((local+TRANSITION)/(2*TRANSITION))];
 if(local>CHUNK-TRANSITION)return [c,c+1,smooth01((local-(CHUNK-TRANSITION))/(2*TRANSITION))];
 return [c,c,0];
}
/** Shared world-position blend at biome boundaries; negative coordinates work the same way. */
export function visualProfile(seed:number,x:number,y:number,version=1):VisualProfile{
 const [x0,x1,u]=axis(x),[y0,y1,v]=axis(y);
 const p=(a:number,b:number)=>profileAt(seed,a,b,version);
 return blendProfile(blendProfile(p(x0,y0),p(x1,y0),u),blendProfile(p(x0,y1),p(x1,y1),u),v);
}

/** Two high rooms at the authored entrance, feathered out before the portal boundary.
 * These are visual roof heights, never collision or a navigable upper floor.
 */
export function authoredHallLift(x:number,y:number):number{
 const peak=(cy:number)=>smooth01(Math.min(x,CHUNK-x,y-cy*CHUNK,(cy+1)*CHUNK-y)/2.5);
 return Math.max(peak(0)*4.70,peak(1)*4.45);
}
/** Each integer vertex samples the same 4×4 occupancy neighborhood in world coordinates.
 * Bilinear interpolation of those heights keeps wall/ceiling edges perfectly joined.
 * Build-local memoization is bounded by the current chunk and its two-tile halo.
 */
export function makeRoofSampler(seed:number,openAt:(x:number,y:number)=>boolean,version=1):(xMeters:number,zMeters:number)=>number{
 const memo=new Map<string,number>();
 const vertex=(x:number,y:number)=>{
  const key=x+','+y,old=memo.get(key);if(old!==undefined)return old;
  let n=0;
  for(let dy=-2;dy<2;dy++)for(let dx=-2;dx<2;dx++)if(openAt(x+dx,y+dy))n++;
  const broad=smooth01((n/16-.28)/.72);
  const cx=chunkOf(x),cy=chunkOf(y),lx=x-cx*CHUNK,ly=y-cy*CHUNK;
  const layout=version>=2&&!caveChunk(cx,cy)?worldLayout(seed,cx,cy,version):null;
  const lift=layout==='dome'?3.2:layout==='chapel'?1.65:0;
  const inner=smooth01(Math.min(lx,CHUNK-lx,ly,CHUNK-ly)/4),extra=lift*inner*broad;
  const stretch=layout&&version===RECIPE_VERSION?1+(ROOF[recipeOf(seed,version).shape]-1)*inner:1;
  const height=2.90+broad*visualProfile(seed,x,y,version).ceiling*stretch+authoredHallLift(x,y)+extra;
  memo.set(key,height);return height;
 };
 return (mx,mz)=>{
  const x=mx/TILE_METERS,y=mz/TILE_METERS,ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
  const h=lerp(lerp(vertex(ix,iy),vertex(ix+1,iy),u),lerp(vertex(ix,iy+1),vertex(ix+1,iy+1),u),v);
  return h+.24*Math.sin(mx*.41)*Math.cos(mz*.33)+.11*Math.sin((mx+mz)*.76);
 };
}

/** Inexpensive, world-coordinate contact occlusion for the cave mesh only.
 * Four identical occupancy samples on both sides of any chunk border keep
 * seams consistent. No new collision checks are introduced into gameplay.
 */
export function caveContactShade(kind:'floor'|'roof'|'wall'|'water'|'ledge',mx:number,y:number,mz:number,openAt:(x:number,z:number)=>boolean):number{
 if(kind==='floor'||kind==='roof'){
  let solid=0;
  for(const dx of [-.6,.6])for(const dz of [-.6,.6]){
   if(!openAt(Math.floor((mx+dx)/TILE_METERS),Math.floor((mz+dz)/TILE_METERS)))solid++;
  }
  return (1-solid*.115)*(kind==='roof'?.80:1);
 }
 if(kind==='wall')return .70+.30*smooth01(y/1.2);
 return 1;
}
