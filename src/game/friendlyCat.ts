import type {DndAbilityScores,Direction,GameState,LocationId,TileKind} from './types';
import {isCellaFriend} from './cellaSpider';
import {tileAt} from './world/worldStore';

/** Local Subterra entity. Never a party slot, enemy, item or linked Scriptorium pet. */
export interface FriendlyCat {
  id:'subterra-felis-black';
  following:boolean;
  floor:LocationId;
  x:number;
  y:number;
  hp:number;
}
export const CAT_PROFILE={
  name:'Černá kočka',species:'Felis catus',disposition:'friendly' as const,
  maxHp:8,ac:12,atkBonus:0,
  abilities:{sil:3,obr:15,odo:10,int:3,mou:12,cha:9} satisfies DndAbilityScores,
};
export const CAT_DELTAS:ReadonlyArray<readonly [number,number]>=[[0,-1],[1,0],[0,1],[-1,0]];
export const createFriendlyCat=():FriendlyCat=>({id:'subterra-felis-black',following:false,floor:-1,x:3,y:4,hp:CAT_PROFILE.maxHp});
const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const dry=new Set<TileKind>(['floor','door_open','secret_open','alcove','inscription','shrine','breach','breach_return']);
export function catSafeTile(s:GameState,x:number,y:number):boolean {
  const tile=tileAt(s,s.floor,x,y);
  return !!tile&&dry.has(tile.kind)&&!s.enemies.some(e=>!isCellaFriend(e)&&!e.defeated&&e.floor===s.floor&&e.x===x&&e.y===y)
    &&!s.containers.some(c=>!c.looted&&c.floor===s.floor&&c.x===x&&c.y===y)
    &&!s.crates?.some(c=>!c.opened&&c.floor===s.floor&&c.x===x&&c.y===y);
}
function validCat(value:unknown):value is FriendlyCat {
  if(!value||typeof value!=='object')return false;
  const c=value as FriendlyCat;
  return c.id==='subterra-felis-black'&&typeof c.following==='boolean'&&[-2,-1,0,1,2,3].includes(c.floor)
    &&Number.isSafeInteger(c.x)&&Number.isSafeInteger(c.y)&&Number.isInteger(c.hp)&&c.hp>=0&&c.hp<=CAT_PROFILE.maxHp;
}
/** Where she settles once the party stands still: a dry square in front, off the
 * centerline in the model. In combat, at water or an obstruction she shares the party's tile. */
export function catRestTile(s:GameState):{x:number;y:number}{
  if(!s.activeEnemyId){
    const [dx,dy]=CAT_DELTAS[s.dir];
    const x=s.x+dx,y=s.y+dy;
    if(catSafeTile(s,x,y))return {x,y};
  }
  return {x:s.x,y:s.y};
}
/** On the march she keeps to the square the party has just left, never ahead of it. */
function heelTile(s:GameState,before?:GameState):{x:number;y:number}{
  return before&&before.floor===s.floor&&distance(before,s)===1&&!s.activeEnemyId&&catSafeTile(s,before.x,before.y)?{x:before.x,y:before.y}:{x:s.x,y:s.y};
}
/** Normalize the optional saved field and advance once per committed map action.
 * No rolls, step consumption, combat changes or generator modifications. */
export function reconcileFriendlyCat(s:GameState,before?:GameState):GameState {
  const old=validCat(s.friendlyCat)?s.friendlyCat:createFriendlyCat();
  let next=old;
  if(!old.following){
    if(s.floor===-1&&s.mode!=='title'){
      next={...old,following:true,floor:s.floor,...heelTile(s,before)};
    }else if(old.floor!==-1||old.x!==3||old.y!==4){
      next={...createFriendlyCat(),hp:old.hp};
    }
  }else{
    const moved=!!before&&(before.floor!==s.floor||before.x!==s.x||before.y!==s.y);
    const invalid=old.floor!==s.floor||distance(old,s)>1||distance(old,s)>0&&!catSafeTile(s,old.x,old.y);
    // When combat starts, move to the party tile rather than stand in the line of fire.
    const combat=!!s.activeEnemyId&&distance(old,s)>0;
    if(moved||invalid||combat)next={...old,floor:s.floor,...heelTile(s,before)};
  }
  return next===s.friendlyCat?s:{...s,friendlyCat:next};
}
export function localFriendlyCat(s:GameState):FriendlyCat|null {
  const c=s.friendlyCat;
  return validCat(c)&&c.floor===s.floor&&(c.following&&distance(c,s)<=1||!c.following&&s.floor===-1)?c:null;
}
/** Continuous world placement in tile units. Stay inside the selected grid square,
 * using its left rim instead of hiding the cat under the first-person camera. */
export function catPlacement(s:GameState,cat:FriendlyCat):{x:number;y:number;side:number;lift?:number} {
  const [fx,fy]=CAT_DELTAS[s.dir],lx=fy,ly=-fx;
  // The held torch occupies the right side on narrow phone screens.
  const side=1;
  const lateral=.17+.035*Math.sin(s.steps*1.35);
  const own=cat.x===s.x&&cat.y===s.y;
  // The rim under a Winter Garden window belongs to the trough: she takes the sill above it.
  if(own&&tileAt(s,s.floor,s.x,s.y)?.wallFacility?.facility==='trough'&&s.dir===2)return {x:cat.x+.5+.25,y:cat.y+.955,side,lift:1.01};
  // Same tile: approach the forward rim, never pass through the wall.
  const forward=own?.32:-.10;
  return {x:cat.x+.5+fx*forward+lx*lateral*side,y:cat.y+.5+fy*forward+ly*lateral*side,side};
}
export function catFacing(direction:Direction):number {
  const [x,y]=CAT_DELTAS[direction];return Math.atan2(x,y);
}
