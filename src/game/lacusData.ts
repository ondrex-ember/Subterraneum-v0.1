/** Lacus Quercus is a bounded, authored third-depth location; floor 3 remains
 * exclusively the infinite world. The physical ladder shares one plan position
 * with the (5,6) hatch in the crypt; local coordinates are deliberately offset. */
import data from '../maps/static-floors.json';
import type { StaticFloorBlueprint } from './mapBlueprints';
import type { FloorMap, GameState } from './types';
import { TILE_METERS as S } from './world/coords';

export const LACUS = 6;
export const LACUS_CRYPT = {floor:2,x:5,y:6} as const;
export const LACUS_LADDER = {x:20,y:6,climb:5.8} as const;
export const LACUS_ORIGIN = {dx:LACUS_CRYPT.x-LACUS_LADDER.x,dy:LACUS_CRYPT.y-LACUS_LADDER.y};
export const LACUS_OAK = {x:8*S,z:8*S,height:5.5} as const;
export const LACUS_WATER_Y = 0;
export const LACUS_BLUEPRINT = data.floors.find(f=>f.id===LACUS)! as unknown as StaticFloorBlueprint;
export const LACUS_ENTRY_PORTAL = (data.floors.find(f=>f.id===2) as unknown as StaticFloorBlueprint).tileProps!['5,6'].portal!;
const rows=LACUS_BLUEPRINT.rows;
type FloorTiles = Pick<FloorMap,'width'|'height'|'tiles'>;
const defaultKind = (x:number,y:number)=>rows[y]?.[x]==='P'?'cave_pool':rows[y]?.[x]==='#'||!rows[y]?.[x]?'wall':'floor';
const kindAt = (map:FloorTiles|undefined,x:number,y:number)=>map?map.tiles[y]?.[x]?.kind??'wall':defaultKind(x,y);
const wet=(k:string)=>k==='cave_pool'||k==='water';
const open=(k:string)=>k!=='wall'&&k!=='cave_rock'&&k!=='bush_wall'&&k!=='sealed_deep'&&k!=='secret_wall'&&k!=='breachable_wall'&&k!=='fixture';
export function isLacusMap(map?:{id:number;rooms?:FloorMap['rooms']}):boolean{
 return map?.id===LACUS&&!!map.rooms?.some(r=>r.id==='lacus_hall');
}
export function inLacus(s:Pick<GameState,'floor'>&Partial<Pick<GameState,'floors'>>):boolean{
 return s.floor===LACUS&&(!s.floors||isLacusMap(s.floors[LACUS]));
}
export function lacusDeepAt(s:Pick<GameState,'floor'>&Partial<Pick<GameState,'floors'>>,x:number,y:number):boolean {
 return inLacus(s)&&wet(kindAt(s.floors?.[LACUS],x,y));
}
export function lacusPortalPresent(map:FloorMap):boolean{
 const p=map.tiles[LACUS_CRYPT.y]?.[LACUS_CRYPT.x]?.portal;
 return map.id===2&&p?.targetFloor===LACUS&&p.targetX===LACUS_LADDER.x&&p.targetY===LACUS_LADDER.y;
}
type Edge={x0:number;z0:number;x1:number;z1:number};
function distTo(edges:readonly Edge[],x:number,z:number){
 let best=Infinity;
 for(const e of edges){const dx=Math.max(e.x0-x,0,x-e.x1),dz=Math.max(e.z0-z,0,z-e.z1);best=Math.min(best,dx*dx+dz*dz);}
 return Math.sqrt(best);
}
const smooth=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
/** One continuous terrain sampler for both feet and the rendered bed. Shorelines
 * reach exactly Y=0, including the island, and wet rock continues below it. */
export function makeLacusTerrain(map?:FloorTiles){
 const width=map?.width??rows[0].length,height=map?.height??rows.length,shore:Edge[]=[],rock:Edge[]=[];
 const kind=(x:number,y:number)=>kindAt(map,x,y);
 const water=(x:number,y:number)=>wet(kind(x,y));
 const opened=(x:number,y:number)=>open(kind(x,y));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(water(x,y)){
  const a=x*S,b=y*S;
  const edges:[number,number,Edge][]=[
   [x-1,y,{x0:a,x1:a,z0:b,z1:b+S}],[x+1,y,{x0:a+S,x1:a+S,z0:b,z1:b+S}],
   [x,y-1,{x0:a,x1:a+S,z0:b,z1:b}],[x,y+1,{x0:a,x1:a+S,z0:b+S,z1:b+S}]];
  for(const [u,v,e] of edges)if(!water(u,v))(opened(u,v)?shore:rock).push(e);
 }
 const wetPoint=(x:number,z:number)=>{
  // On exact cell seams use the wet side; shoreline distance is zero there.
  const a=Math.floor(x/S),b=Math.floor(z/S);
  const xs=Math.abs(x/S-a)<1e-8?[a-1,a]:[a],zs=Math.abs(z/S-b)<1e-8?[b-1,b]:[b];
  return xs.some(i=>zs.some(j=>water(i,j)));
 };
 return {
  water,opened,
  height(x:number,z:number){
   const d=distTo(shore,x,z);
   const texture=.075*Math.sin(x*1.7+z*.51)*Math.cos(z*1.34-x*.27);
   if(wetPoint(x,z)){
    // Water is deep enough to swim at each pool cell centre. The shore itself
    // rises out of it continuously instead of exposing a floating water plane.
    const drain=distTo(rock,x,z),bottom=Math.min(6.4,1.35*d,1.4+drain*.7);
    return bottom<=0?0:-bottom*(1+texture*.55);
   }
   const access=smooth((x-46)/15)*(.72+.42*smooth((27-z)/9));
   return smooth(d/1.6)*(.58+access+texture);
  },
  roof(x:number,z:number){
   // A narrow water-cut arch separating the much higher dome and access cave.
   const main=1-smooth((x-34)/8.5),side=smooth((x-45)/8);
   const dome=smooth((Math.min(x-3,42-x,z-3,42-z))/8);
   return 3.05+main*(2.2+5.25*dome)+side*2.15+.30*Math.sin(x*.48+z*.22)*Math.cos(z*.39);
  }
 };
}
const defaultTerrain=makeLacusTerrain(),cache=new WeakMap<FloorTiles,ReturnType<typeof makeLacusTerrain>>();
export function lacusTerrain(map?:FloorTiles){
 if(!map)return defaultTerrain;
 let t=cache.get(map);if(!t){t=makeLacusTerrain(map);cache.set(map,t);}return t;
}
/** Grid-independent support is evaluated on the same one-metre triangles as the mesh. */
export function lacusGround(x:number,z:number,map?:FloorTiles){
 const t=lacusTerrain(map),ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;
 const a=t.height(ix,iz),b=t.height(ix+1,iz),c=t.height(ix+1,iz+1),d=t.height(ix,iz+1);
 return v>=u?a*(1-v)+d*(v-u)+c*u:a*(1-u)+b*(u-v)+c*v;
}

/** The central trunk stops free-view feet, while every grid centre on the island
 * remains accessible. No collision is added if the island was removed in the editor. */
export function lacusSolids(s:Pick<GameState,'floor'|'floors'>):readonly import('./ground').Solid[]{
 const m=s.floors[LACUS];
 if(!inLacus(s)||!m||![7,8].every(x=>[7,8].every(y=>m.tiles[y]?.[x]?.kind==='floor')))return [];
 return [{x0:LACUS_OAK.x-.33,x1:LACUS_OAK.x+.33,z0:LACUS_OAK.z-.33,z1:LACUS_OAK.z+.33,top:lacusGround(LACUS_OAK.x,LACUS_OAK.z,m)+4.8}];
}
