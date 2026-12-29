/** ALEA LAPIDIS: the throw of a stone when the game goes by turns. The dice keep the odds the flight itself gives:
 * a standing foe seen from the front and a full swing, measured over stoneThrow and rounded to five.
 * `stoneTurn.test.ts` holds this table against the physics. */
import type {DungeonEnemy} from './types';
import type {Build,Zone} from './stoneThrow';

/** The art as it starts; practice will raise it in a later step. */
export const THROW_LEVEL=1;
/** So many squares a stone is thrown at; one square is contact. */
export const STONE_RANGE=3;
export type StoneAim='body'|'head';

export const buildOf=(e:Pick<DungeonEnemy,'sprite'|'dnd'>):Build=>
 e.sprite==='stone_giant'?'giant':e.sprite==='spiderling'?'small':e.sprite==='wolf'?'hound'
 :e.dnd.archetype==='beast'||e.sprite==='spider_mother'?'beast':'man';

type Row=readonly [number,number,number];
/** Percent to hit at all, aiming at the trunk: by build, by level of the art, at 1, 2 and 3 squares. */
export const STONE_CHANCE:Readonly<Record<Build,readonly [Row,Row,Row]>>={
 man:[[85,50,30],[90,65,45],[95,80,60]],
 hound:[[85,50,25],[90,65,40],[95,80,60]],
 beast:[[90,60,35],[90,75,50],[95,85,70]],
 small:[[70,35,20],[80,50,30],[90,65,45]],
 giant:[[95,85,75],[95,90,85],[95,95,90]],
};
/** Of the hits of a throw aimed at a man's head, so many percent find it, by level. */
const HEAD_SHARE:Row=[30,40,50];

/** Only an upright head is a mark of its own: a low animal carries it where the trunk is aimed at anyway. */
export const canAimAtHead=(build:Build)=>build==='man';

const at=<T,>(row:readonly [T,T,T],n:number):T=>row[Math.max(0,Math.min(2,n-1))];

/** Percent to hit at all. A small head is a third harder to find. */
export function stoneChance(build:Build,distance:number,level:number,aim:StoneAim='body'):number{
 const base=at(at(STONE_CHANCE[build],level),distance);
 return aim==='head'&&canAimAtHead(build)?Math.round(base*2/3/5)*5:base;
}
/** Where a stone that has hit landed; `roll` is 1 to 100. */
export function stoneZone(build:Build,aim:StoneAim,level:number,roll:number):Zone{
 if(build==='giant')return 'body';
 if(build!=='man')return roll<=40?'head':roll<=85?'body':'legs';
 if(aim==='head')return roll<=at(HEAD_SHARE,level)?'head':'body';
 return roll<=10?'head':roll<=90?'body':'legs';
}
