/** The two places in the halls past the Průlom that are not on the ground: the bottom of the pit, down an old
 * rope, and the top of the limestone overhang, up cut steps, with a leap from it into the pool. Plain rules,
 * no drawing and no changes of the state. */
import type {Direction,GameState} from '../types';
import {CAVE_PIT,CAVE_BUTTRESS} from './caveRelief';
import {TILE_METERS as S} from './coords';
import {CAMPANILE_HEIGHT,KROV_HEIGHT,LOFT_HEIGHT,SPECULA_HEIGHT,TRIFORIUM_HEIGHT,clampToFloor,floorCell,floorOf,stairOf,towerCell,type FloorId,type TowerRelief} from '../churchTower';

/** The two of the cave, and those of the church's tower (churchTower.ts): its stairs and floors. */
export type ReliefLevel='pit'|'top'|TowerRelief;
/** The squares one can stand on, the height of the ground there, and the ledge itself in metres for the free view. */
export const LEVELS={
 pit:{x0:9,y0:20,x1:11,y1:22,height:-CAVE_PIT.depth,disc:{x:CAVE_PIT.cx,z:CAVE_PIT.cz,r:1.75}},
 top:{x0:10,y0:7,x1:13,y1:9,height:CAVE_BUTTRESS.upperY,rect:{x0:30.7,x1:38,z0:22.35,z1:25.65}},
 loft:{height:LOFT_HEIGHT},
 triforium:{height:TRIFORIUM_HEIGHT},
 krov:{height:KROV_HEIGHT},
 campanile:{height:CAMPANILE_HEIGHT},
 specula:{height:SPECULA_HEIGHT},
 // on the stairs the height goes by the metres walked (GameState.climb)
 turris:{height:0},
 turris_alta:{height:0},
 turris_tri:{height:0},
 turris_krov:{height:0},
 scala:{height:0},
} as const;
export const levelCell=(level:ReliefLevel,x:number,y:number):boolean=>{
 if(level!=='pit'&&level!=='top'){
  const stair=stairOf(level);
  return stair?towerCell(x,y,stair.id):!!floorOf(level)&&floorCell(level as FloorId,x,y);
 }
 const a=LEVELS[level];return x>=a.x0&&x<a.x1&&y>=a.y0&&y<a.y1;
};
/** The precinct of the abbey, written out: its data stands in a ring of imports with this file. */
const GROUNDS=-2;
export function onLevel(s:Pick<GameState,'floor'|'x'|'y'|'relief'>):ReliefLevel|undefined{
 if(!s.relief)return undefined;
 const floor=s.relief==='pit'||s.relief==='top'?3:GROUNDS;
 return s.floor===floor&&levelCell(s.relief,s.x,s.y)?s.relief:undefined;
}
/** A point of the free view (in squares) held on the ledge of its level. */
export function clampToLevel(level:ReliefLevel,x:number,y:number):{x:number;y:number}{
 if(floorOf(level))return clampToFloor(level as FloorId,x,y);
 if(stairOf(level))return {x,y};
 if(level==='top'){
  const r=LEVELS.top.rect;
  return {x:Math.min(r.x1/S,Math.max(r.x0/S,x)),y:Math.min(r.z1/S,Math.max(r.z0/S,y))};
 }
 const d=LEVELS.pit.disc,dx=x-d.x/S,dy=y-d.z/S,far=Math.hypot(dx,dy),most=d.r/S;
 return far<=most?{x,y}:{x:d.x/S+dx/far*most,y:d.z/S+dy/far*most};
}

export type ReliefActionId='rope_down'|'rope_up'|'climb_up'|'climb_down'|'jump';
export const RELIEF_LABEL:Record<ReliefActionId,string>={
 rope_down:'Slézt po laně do propasti',rope_up:'Vylézt po laně',
 climb_up:'Vylézt po stupech na převis',climb_down:'Slézt z převisu',jump:'Skočit do jezírka',
};
/** What the ground offers right here: the rope at the south lip, the cut steps in the rock's back, the edge. */
export function reliefAction(s:Pick<GameState,'floor'|'x'|'y'|'dir'|'relief'>):ReliefActionId|undefined{
 if(s.floor!==3)return;
 const level=onLevel(s);
 if(level==='pit')return 'rope_up';
 if(level==='top')return s.x===12&&s.dir===1?'climb_down':s.x===10&&s.dir===3?'jump':undefined;
 if(s.x===10&&s.y===22&&s.dir===0)return 'rope_down';
 if(s.x===13&&(s.y===7||s.y===8)&&s.dir===3)return 'climb_up';
}
/** Where each of them ends. */
export function reliefTarget(action:ReliefActionId,y:number):{x:number;y:number;dir:Direction;relief?:ReliefLevel}{
 switch(action){
  case 'rope_down':return {x:10,y:21,dir:0,relief:'pit'};
  case 'rope_up':return {x:10,y:22,dir:0};
  case 'climb_up':return {x:12,y,dir:3,relief:'top'};
  case 'climb_down':return {x:13,y,dir:1};
  case 'jump':return {x:9,y,dir:3};
 }
}
