/** ALEA LAPIDIS: the throw of a stone when the game goes by turns, and the art of the hand that throws it. The dice
 * keep the odds the flight itself gives: a standing foe seen from the front and a full swing, 100 000 throws measured
 * over stoneThrow for every entry. `stoneTurn.test.ts` holds these tables against the physics. */
import type {DungeonEnemy,GameState} from './types';
import type {Build,Zone} from './stoneThrow';

/** Stones that have to strike a foe before the first, second and third level of the art. */
export const THROW_PRACTICE=[0,10,30] as const;
export const throwLevel=(s:Pick<GameState,'stoneHits'>)=>{
 const hits=s.stoneHits??0;
 return hits>=THROW_PRACTICE[2]?3:hits>=THROW_PRACTICE[1]?2:1;
};
/** So many squares a stone is thrown at; one square is contact. */
export const STONE_RANGE=3;
export type StoneAim='body'|'head';

export const buildOf=(e:Pick<DungeonEnemy,'sprite'|'dnd'>):Build=>
 e.sprite==='stone_giant'?'giant':(e.sprite==='spiderling'||e.sprite==='giant_fly')?'small':e.sprite==='wolf'?'hound'
 :e.dnd.archetype==='beast'||e.sprite==='spider_mother'?'beast':'man';

type Row=readonly [number,number,number];
type Levels<T>=readonly [readonly [T,T,T],readonly [T,T,T],readonly [T,T,T]];
/** Percent to hit at all, aiming at the trunk: by build, by level of the art, at 1, 2 and 3 squares (to the nearest
 * five, never above 95). */
export const STONE_CHANCE:Readonly<Record<Build,readonly [Row,Row,Row]>>={
 man:[[85,50,30],[90,65,45],[95,80,60]],
 hound:[[85,50,25],[90,65,40],[95,80,60]],
 beast:[[90,60,35],[90,75,50],[95,85,70]],
 small:[[70,35,20],[80,50,30],[90,65,45]],
 giant:[[95,85,75],[95,90,85],[95,95,90]],
};
/** The same with a man's head for the mark: it is small, and a stone that misses it often misses him. */
export const HEAD_CHANCE:readonly [Row,Row,Row]=[[55,30,20],[70,40,30],[85,55,40]];

/** Of so many hits, how many in a hundred find the head and the trunk; the rest are the legs. */
type Split=readonly [head:number,body:number];
export const BODY_ZONES:Readonly<Record<Exclude<Build,'giant'>,Levels<Split>>>={
 man:[[[1,96],[8,77],[11,66]],[[1,98],[5,86],[9,74]],[[1,98],[2,93],[6,83]]],
 hound:[[[51,42],[38,43],[33,45]],[[56,41],[42,43],[35,45]],[[59,39],[48,44],[39,45]]],
 beast:[[[46,47],[38,47],[35,48]],[[47,50],[40,47],[36,47]],[[46,52],[43,48],[39,46]]],
 small:[[[48,41],[36,52],[34,55]],[[50,41],[38,50],[34,54]],[[49,44],[41,47],[37,51]]],
};
export const HEAD_ZONES:Levels<Split>=[[[70,30],[37,61],[26,67]],[[82,18],[48,52],[33,64]],[[91,9],[61,39],[42,57]]];

/** Only an upright head is a mark of its own: a low animal carries it where the trunk is aimed at anyway. */
export const canAimAtHead=(build:Build)=>build==='man';

const at=<T,>(row:readonly [T,T,T],n:number):T=>row[Math.max(0,Math.min(2,n-1))];

/** Percent to hit at all. */
export function stoneChance(build:Build,distance:number,level:number,aim:StoneAim='body'):number{
 return at(at(aim==='head'&&canAimAtHead(build)?HEAD_CHANCE:STONE_CHANCE[build],level),distance);
}
/** Where a stone that has hit landed; `roll` is 1 to 100. */
export function stoneZone(build:Build,aim:StoneAim,level:number,distance:number,roll:number):Zone{
 if(build==='giant')return 'body';
 const [head,body]=at(at(aim==='head'&&canAimAtHead(build)?HEAD_ZONES:BODY_ZONES[build],level),distance);
 return roll<=head?'head':roll<=head+body?'body':'legs';
}
