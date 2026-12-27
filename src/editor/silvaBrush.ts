import {DEFAULT_SILVA,silvaAsset,type SilvaGround,type SilvaDensity} from '../game/silvaData';
import type {DungeonTile} from '../game/types';
export type SilvaBrush={type:'ground';ground:SilvaGround;density:SilvaDensity;pathWidth?:number;pathCurve?:number;bank?:number}|{type:'bank';bank:number}|{type:'asset';asset:string;blocking:boolean}|{type:'erase'};
export function applySilvaBrush(tile:DungeonTile,brush:SilvaBrush):DungeonTile{
 if(!['floor','bush_wall','wall'].includes(tile.kind)||tile.portal||tile.note||tile.loot||tile.facility||tile.wallFacility)return tile;
 const s=tile.silva??DEFAULT_SILVA;
 if(brush.type==='ground')return {...tile,silva:{...s,ground:brush.ground,density:brush.density,...(brush.bank!==undefined?{bank:brush.bank}:{}),...(brush.ground==='path'?{pathWidth:brush.pathWidth??s.pathWidth,pathCurve:brush.pathCurve??s.pathCurve}:{})}};
 if(brush.type==='bank')return {...tile,silva:{...s,bank:brush.bank}};
 if(brush.type==='erase'){if(!tile.silva)return tile;const {asset,scale,rotation,seed,...rest}=tile.silva;return {...tile,silva:rest};}
 if(!silvaAsset(brush.asset))return tile;
 return {...tile,kind:brush.blocking?'bush_wall':'floor',silva:{...s,asset:brush.asset,scale:1,rotation:0}};
}
