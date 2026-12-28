import {BREACH,SANCTUM} from './world/caveData';
import type {DungeonTile,FloorMap,GameState} from './types';

/** The chamber of the statue: a split wall in the passage under the crypt, a small room behind it and in its south wall
 * a portal. The way down to Subterra leads through the portal, and it opens only to one who gave himself to the gods. */

/** Only the crypt of the shipped shape carries the chamber; an own map from the editor keeps to itself. */
const SHAPE={width:11,height:29} as const;

export const splitWall=():DungeonTile=>({kind:'breachable_wall',note:{title:'Stěna s puklinou',
  body:'Puklinou prosvítá namodralé světlo a táhne odtud kouř. Holýma rukama zeď nepovolí, chtělo by to krumpáč.'}});

export const PORTAL_TILE=():DungeonTile=>({kind:'breach',note:{title:'Portál do hlubin',
  body:'Slepá zeď za soškou se rozestoupila. Vejdi do portálu.'}});

export function roomSquares():{x:number;y:number}[]{
  const {x0,y0,x1,y1}=SANCTUM.room,out:{x:number;y:number}[]=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)out.push({x,y});
  return out;
}

export const hasSanctum=(f:FloorMap|undefined):boolean=>!!f&&f.width===SHAPE.width&&f.height===SHAPE.height
  &&(f.tiles[BREACH.y][BREACH.x].kind==='breachable_wall'||f.tiles[BREACH.y][BREACH.x].kind==='floor')
  &&f.tiles[BREACH.returnY][BREACH.returnX].kind!=='wall';

/** The square ahead is the portal that still waits for the rite. */
export function facesStatue(s:Pick<GameState,'floor'|'floors'>,front:{x:number;y:number}):boolean{
  if(s.floor!==SANCTUM.floor||front.x!==SANCTUM.portal.x||front.y!==SANCTUM.portal.y)return false;
  const f=s.floors[SANCTUM.floor];
  return hasSanctum(f)&&f.tiles[front.y][front.x].kind==='wall';
}

/** Brings an older expedition up to the chamber: the split wall by the sealed gate is walled up, the new one and the room
 * are cut. Whatever lay on the old square moves a step north. Safe to run again; a floor of another shape is left alone. */
export function installSanctum(s:Pick<GameState,'floors'|'enemies'|'containers'|'world'>):void{
  const f=s.floors[SANCTUM.floor];
  if(!f||f.width!==SHAPE.width||f.height!==SHAPE.height)return;
  const {old}=SANCTUM,was=f.tiles[old.y][old.x];
  if(was.kind==='breachable_wall'||was.kind==='breach'){
    f.tiles[old.y][old.x]={kind:'wall'};
    for(const t of [...s.enemies,...s.containers])if(t.floor===SANCTUM.floor&&t.x===old.x&&t.y===old.y)t.y=old.y-1;
  }
  if(f.tiles[BREACH.y][BREACH.x].kind==='wall'){
    // only where the whole chamber is still rock
    if(!roomSquares().every(p=>f.tiles[p.y][p.x].kind==='wall'))return;
    for(const p of roomSquares())f.tiles[p.y][p.x]={kind:'floor'};
    f.tiles[BREACH.y][BREACH.x]=splitWall();
  }
  // A wall broken through before the move stays broken in its new place
  if(s.world?.breached&&f.tiles[BREACH.y][BREACH.x].kind==='breachable_wall')f.tiles[BREACH.y][BREACH.x]={kind:'floor'};
}
