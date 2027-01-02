/** Lazy official forest/cave. Never overwrite an editor's ID or a changed threshold. */
import {buildFloorFromBlueprint} from './mapBlueprints';
import {CONNECTORS,connectorCells,syncConnectors} from './connectors';
import {isPalus,isPalusTunnel,PALUS,PALUS_BP,PALUS_TUNNEL} from './palusData';
import {SILVA_WEST,SILVA_CAVE,SILVA_BP,SILVA_CAVE_BP,SILVA_BANK,SILVA_ENTRY,SILVA_SHAFT_SEAM,SILVA_BANK_PORTAL,SILVA_RETURN_PORTAL,isSilvaWest,isSilvaCave} from './silvaOccidentalisData';
import type {DungeonTile,GameState,TilePortal} from './types';
type Maps=Pick<GameState,'floors'>;
type Spot=Pick<GameState,'floor'|'x'|'y'>;
const same=(a:TilePortal|undefined,b:TilePortal)=>a?.targetFloor===b.targetFloor&&a.targetX===b.targetX&&a.targetY===b.targetY;
const safeIds=(s:Maps)=>(!s.floors[SILVA_WEST]||isSilvaWest(s.floors[SILVA_WEST]))&&(!s.floors[SILVA_CAVE]||isSilvaCave(s.floors[SILVA_CAVE]));
const safePalus=(s:Maps)=>(!s.floors[PALUS]||isPalus(s.floors[PALUS]))&&(!s.floors[PALUS_TUNNEL]||isPalusTunnel(s.floors[PALUS_TUNNEL]));
const officialBank=(s:Maps)=>s.floors[-2]?.width===91&&s.floors[-2]?.height===91&&s.floors[-2]?.tiles[3]?.[10]?.kind==='floor'&&s.floors[-2]?.tiles[3]?.[10]?.yard==='bank';
const at=(s:Maps,f:number,x:number,y:number)=>s.floors[f]?.tiles[y]?.[x];
function putPortal(s:Maps,floor:number,x:number,y:number,portal:TilePortal){
 const f=s.floors[floor],t=at(s,floor,x,y);
 if(!f||t?.kind!=='floor'||t.portal||t.loot||t.note||t.facility||t.wallFacility)return;
 const tiles=f.tiles.slice();tiles[y]=tiles[y].slice();tiles[y][x]={...t,portal:{...portal}};s.floors[floor]={...f,tiles};
}
const plain=(t:DungeonTile|undefined,kind:DungeonTile['kind'])=>t?.kind===kind&&Object.keys(t).every(k=>k==='kind'||k==='chalkMark');
/** Old saves still have the marsh and the forest shut off along their common bank. The authored squares are
 * taken over, but only where the old wall of growth still stands with nothing of the player's on it. */
function openBank(s:Maps,floor:number){
 const f=s.floors[floor],bank=CONNECTORS.find(c=>c.id==='silva_marsh')!;
 const shift=floor===bank.owner.floor?{dx:0,dy:0}:bank.twin;
 const shut=connectorCells(bank).map(([x,y])=>[x+shift.dx,y+shift.dy]).filter(([x,y])=>{
  const t=f?.tiles[y]?.[x];return t?.kind==='bush_wall'&&Object.keys(t).every(k=>k==='kind'||k==='chalkMark'||k==='silva');
 });
 if(!f||!shut.length)return;
 const authored=buildFloorFromBlueprint(floor===PALUS?PALUS_BP:SILVA_BP),tiles=f.tiles.slice();
 for(const [x,y] of shut){
  const t=authored.tiles[y][x];if(t.kind==='bush_wall')continue;
  if(tiles[y]===f.tiles[y])tiles[y]=tiles[y].slice();
  tiles[y][x]=tiles[y][x].chalkMark?{...t,chalkMark:true}:t;
 }
 s.floors[floor]={...f,tiles};
}
/** Old Palus saves still have the original rock at the tunnel's mouth. Only the exact unused cells
 * beside the existing corridor may be opened; leave all personal edits alone. */
function openRim(s:Maps,floor:number,y:number,closed:DungeonTile['kind'],xs:readonly number[],inside:number){
 const f=s.floors[floor];if(!f||at(s,floor,inside,y)?.kind!=='floor')return;
 if(!xs.every(x=>plain(at(s,floor,x,y),closed)||plain(at(s,floor,x,y),'floor')))return;
 if(xs.every(x=>at(s,floor,x,y)?.kind==='floor'))return;
 const tiles=f.tiles.slice();tiles[y]=tiles[y].slice();for(const x of xs)tiles[y][x]={...tiles[y][x],kind:'floor'};
 s.floors[floor]={...f,tiles};
}
export function restoreSilvaAccess(s:Maps){
 if(!safeIds(s))return;
 if(officialBank(s))putPortal(s,SILVA_BANK.floor,SILVA_BANK.x,SILVA_BANK.y,SILVA_BANK_PORTAL);
 if(isSilvaWest(s.floors[SILVA_WEST]))putPortal(s,SILVA_WEST,SILVA_ENTRY.x,SILVA_ENTRY.y,SILVA_RETURN_PORTAL);
 if(isSilvaWest(s.floors[SILVA_WEST]))openBank(s,SILVA_WEST);
 if(safePalus(s)){
  if(isPalus(s.floors[PALUS]))openBank(s,PALUS);
  if(isPalusTunnel(s.floors[PALUS_TUNNEL]))openRim(s,PALUS_TUNNEL,SILVA_SHAFT_SEAM.y,'wall',[0,1],2);
 }
 syncConnectors(s.floors);
}
export function installSilva(s:Maps):boolean{
 if(!safeIds(s))return false;
 if(!s.floors[SILVA_WEST])s.floors[SILVA_WEST]=buildFloorFromBlueprint(SILVA_BP);
 if(!s.floors[SILVA_CAVE])s.floors[SILVA_CAVE]=buildFloorFromBlueprint(SILVA_CAVE_BP);
 restoreSilvaAccess(s);return true;
}
export function lazySilvaPortal(s:Maps&Spot,p:TilePortal){
 return safeIds(s)&&s.floor===SILVA_BANK.floor&&s.x===SILVA_BANK.x&&s.y===SILVA_BANK.y&&officialBank(s)&&same(p,SILVA_BANK_PORTAL);
}
