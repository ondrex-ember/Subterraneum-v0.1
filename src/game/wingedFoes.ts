/** Where the two giants live (docs/VESPERTILIO-MONEDULA.md). Neither attacks on sight: it takes a blow to rouse it.
 * One each, installed once by a stable id, in a new game and in an old one; a slain one stays slain. */
import {createEnemyPreset} from './enemyCatalog';
import {GALLERY} from './galleryData';
import {SILVA_WEST,isSilvaWest} from './silvaOccidentalisData';
import {WINGED,type WingedSpell} from './winged';
import type {FloorId,GameState} from './types';

/** Asked for when needed: the floors' own modules and the game's rules import one another. */
export const wingedFoeHomes=():readonly {spell:WingedSpell;floor:FloorId;x:number;y:number;where:string}[]=>[
 {spell:'vespertilio',floor:GALLERY,x:20,y:15,where:'východní komora Studničních chodeb'},
 {spell:'monedula',floor:SILVA_WEST as FloorId,x:37,y:7,where:'severovýchod Západního lesa'},
];
export const wingedFoeId=(spell:WingedSpell)=>'wild_'+WINGED[spell].enemy;
type Living=Pick<GameState,'floors'|'enemies'>&Partial<Pick<GameState,'floor'|'x'|'y'>>;
export function installWingedFoes(s:Living):boolean{
 let added=false;
 // only into the authored places: a scenario of someone else's keeps its own inhabitants
 const authored=s.enemies.some(e=>e.id==='wraith_censer');
 for(const f of wingedFoeHomes()){
  if(f.floor===GALLERY?!authored:!isSilvaWest(s.floors[f.floor]))continue;
  const id=wingedFoeId(f.spell),tile=s.floors[f.floor]?.tiles[f.y]?.[f.x];
  if(s.enemies.some(e=>e.id===id||!e.defeated&&e.floor===f.floor&&e.x===f.x&&e.y===f.y))continue;
  if(s.floor===f.floor&&s.x===f.x&&s.y===f.y)continue;
  if(tile?.kind!=='floor'||tile.loot||tile.facility||tile.wallFacility||tile.portal)continue;
  s.enemies.push({...createEnemyPreset(WINGED[f.spell].enemy,f.floor,f.x,f.y,'wild'),id});added=true;
 }
 return added;
}
