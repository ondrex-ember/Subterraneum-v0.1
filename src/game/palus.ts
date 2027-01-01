import {restoreSilvaAccess} from './silvaOccidentalis';
/** Runtime installation of the authored pack and its two external connectors.
 * Lazy like the well galleries, compatible with pre-Palus saves and editor drafts. */
import {buildFloorFromBlueprint} from './mapBlueprints';
import {BANK,BANK_PORTAL,GALLERY_SEAM,PALUS,PALUS_BP,PALUS_ENTRY,PALUS_TUNNEL,PALUS_TUNNEL_BP,RETURN_PORTAL,TUNNEL_SEAM,isPalus,isPalusTunnel} from './palusData';
import type {GameState,TilePortal} from './types';
import {syncConnectors} from './connectors';
type Maps=Pick<GameState,'floors'>;
const same=(p:TilePortal|undefined,q:TilePortal)=>p?.targetFloor===q.targetFloor&&p.targetX===q.targetX&&p.targetY===q.targetY;
function putPortal(s:Maps,floor:number,x:number,y:number,portal:TilePortal){
 const f=s.floors[floor],t=f?.tiles[y]?.[x];
 if(!t||t.kind!=='floor'||t.portal||t.loot||t.note)return;
 const tiles=f.tiles.slice();tiles[y]=tiles[y].slice();tiles[y][x]={...t,portal:{...portal}};
 s.floors[floor]={...f,tiles};
}
const officialBank=(s:Maps)=>s.floors[-2]?.width===91&&s.floors[-2]?.height===91&&s.floors[-2]?.tiles[3]?.[46]?.kind==='floor';
const officialGallery=(s:Maps)=>{const f=s.floors[4];return f?.width===23&&f.height===24&&f.tiles[1]?.[8]?.kind==='hatch_up'&&f.tiles[13]?.[1]?.kind==='floor'&&f.tiles[21]?.[8]?.note?.latin==='NONDUM TEMPUS';};
const safeIds=(s:Maps)=>(!s.floors[PALUS]||isPalus(s.floors[PALUS]))&&(!s.floors[PALUS_TUNNEL]||isPalusTunnel(s.floors[PALUS_TUNNEL]));
export function installPalusGalleryDoor(s:Maps){
 if(!officialGallery(s)||!safeIds(s))return;
 const f=s.floors[4],t=f.tiles[13][0];
 if(t.kind!=='wall'||t.note||t.loot||t.portal)return;
 const tiles=f.tiles.slice();tiles[13]=tiles[13].slice();tiles[13][0]={kind:'floor'};
 s.floors[4]={...f,tiles};
}
export function restorePalusAccess(s:Maps){
 if(!safeIds(s))return;
 if(officialBank(s))putPortal(s,BANK.floor,BANK.x,BANK.y,BANK_PORTAL);
 if(isPalus(s.floors[PALUS]))putPortal(s,PALUS,PALUS_ENTRY.x,PALUS_ENTRY.y,RETURN_PORTAL);
 installPalusGalleryDoor(s);
 syncConnectors(s.floors);
}
export function installPalus(s:Maps):boolean{
 if(!safeIds(s))return false;
 if(!s.floors[PALUS])s.floors[PALUS]=buildFloorFromBlueprint(PALUS_BP);
 if(!s.floors[PALUS_TUNNEL])s.floors[PALUS_TUNNEL]=buildFloorFromBlueprint(PALUS_TUNNEL_BP);
 restorePalusAccess(s);restoreSilvaAccess(s);return true;
}
export function lazyPalusPortal(s:Maps&Pick<GameState,'floor'|'x'|'y'>,p:TilePortal){
 return s.floor===BANK.floor&&s.x===BANK.x&&s.y===BANK.y&&same(p,BANK_PORTAL)&&safeIds(s);
}
/** Cross only while entering the common threshold. Walking away does not bounce back. */
export function palusCrossing(s:Maps&Pick<GameState,'floor'|'x'|'y'>){
 if(!safeIds(s))return null;
 if(s.floor===4&&s.x===GALLERY_SEAM.x&&s.y===GALLERY_SEAM.y&&officialGallery(s)&&s.floors[4].tiles[13][0].kind==='floor')
  return {floor:PALUS_TUNNEL,...TUNNEL_SEAM};
 if(s.floor===PALUS_TUNNEL&&s.x===TUNNEL_SEAM.x&&s.y===TUNNEL_SEAM.y&&isPalusTunnel(s.floors[PALUS_TUNNEL]))
  return !s.floors[4]||officialGallery(s)?{floor:4,x:GALLERY_SEAM.x,y:GALLERY_SEAM.y}:null;
 return null;
}
