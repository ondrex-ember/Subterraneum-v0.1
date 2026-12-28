import type {DungeonEnemy} from './types';
export const isStoneGiant=(e:Pick<DungeonEnemy,'sprite'>)=>e.sprite==='stone_giant';
export const isDormantStoneGiant=(e:Pick<DungeonEnemy,'sprite'|'roam'>)=>isStoneGiant(e)&&!e.roam?.giantProvoked;
export const GIANT_WAKE_SECONDS=1.93;
export const GIANT_RADIUS_TILES=.84;
/** Continuous collision against the stationary stone mass. A save already inside
 * its footprint may always move out, but never deeper into it. */
export function stoneGiantBlocks(enemies:readonly DungeonEnemy[],floor:number,fx:number,fy:number,tx:number,ty:number,playerRadius:number):boolean{
 const dx=tx-fx,dy=ty-fy,travel=dx*dx+dy*dy;
 if(travel<1e-10)return false;
 return enemies.some(e=>{
  if(e.floor!==floor||e.defeated||!isStoneGiant(e))return false;
  const x=e.x+.5,y=e.y+.5,r=GIANT_RADIUS_TILES+playerRadius;
  const d0=Math.hypot(fx-x,fy-y);
  if(d0<r)return Math.hypot(tx-x,ty-y)<=d0;
  const t=Math.max(0,Math.min(1,((x-fx)*dx+(y-fy)*dy)/travel));
  return Math.hypot(fx+dx*t-x,fy+dy*t-y)<r;
 });
}
