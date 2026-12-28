/** Fixed relief experiments in the two authored halls beyond Průlom.
 * This module is shared by map and mesh, with no renderer or game-state dependency.
 * Rectangular cell footprints are conservative collision envelopes around round geometry.
 */
import type {TileKind,DungeonTile} from '../types';
import {CHUNK,TILE_METERS as S} from './coords';

export type CaveReliefKind='cave_pit'|'cave_pool'|'cave_rock';
type Footprint={kind:CaveReliefKind;x0:number;y0:number;x1:number;y1:number};
export const CAVE_PIT={kind:'cave_pit',x0:9,y0:20,x1:11,y1:22,cx:10*S,cz:21*S,depth:9.6,shelf:-2.65} as const;
export const CAVE_POOL={kind:'cave_pool',x0:9,y0:7,x1:11,y1:9,cx:10*S,cz:8*S,depth:3.8,waterY:-.69} as const;
export const CAVE_BUTTRESS={kind:'cave_rock',x0:12,y0:7,x1:13,y1:9,baseX:12.5*S,cz:8*S,upperY:3.63} as const;
/** The camp by the water, under the overhang: an ordinary dry square with a fire of its own. */
export const CAVE_CAMP={x:11,y:8} as const;
/** Where the spring leaves the rock and where its water strikes the pool, in metres. */
export const CAVE_SPRING={mouth:[31.55,2.86,22.55],landing:[30.45,-.69,22.55]} as const;
export const CAVE_RELIEF=[CAVE_PIT,CAVE_POOL,CAVE_BUTTRESS] as const;
export const reliefAt=(x:number,y:number):CaveReliefKind|undefined=>
 CAVE_RELIEF.find(r=>x>=r.x0&&x<r.x1&&y>=r.y0&&y<r.y1)?.kind;
// A runtime authored overlay, deliberately outside the versioned generator and its hashes.
export function withCaveRelief(t:DungeonTile,x:number,y:number):DungeonTile{
 const kind=reliefAt(x,y);return kind?{...t,kind}:t;
}
export const isCaveRelief=(kind:TileKind|undefined):kind is CaveReliefKind=>kind==='cave_pit'||kind==='cave_pool'||kind==='cave_rock';
export const isCaveExcavation=(kind:TileKind|undefined)=>kind==='cave_pit'||kind==='cave_pool';
export function reliefCells(r:Footprint):{x:number;y:number}[]{
 const cells=[];for(let y=r.y0;y<r.y1;y++)for(let x=r.x0;x<r.x1;x++)cells.push({x,y});return cells;
}
export const chunkRelief=(cx:number,cy:number)=>CAVE_RELIEF.filter(r=>Math.floor(r.x0/CHUNK)===cx&&Math.floor(r.y0/CHUNK)===cy);
