/** Which game the player has: the full one, or the public edition where only verified areas are open.
 * Public is `vite build --mode public`; `?edice=verejna` shows it inside the full build.
 * No imports here: the storage keys are built from this file. */
export type Area='underground'|'house'|'surface';
/** THE list of what the public edition has open. Releasing the Cella with the inside of the monastery = add 'house'. */
export const PUBLIC_OPEN:readonly Area[]=['underground'];

const asked=():boolean=>{try{return new URLSearchParams(window.location.search).get('edice')==='verejna';}catch{return false;}};
export const PUBLIC_EDITION:boolean=import.meta.env?.MODE==='public'||asked();
/** The public edition keeps its own saved game, so trying it never moves the hero of the full one. */
export const SLOT=PUBLIC_EDITION?'_verejna':'';

/** -1 is the house (Foculus, Cella, refectory), -2, 0, 7 and 9 the outdoors; everything else lies below ground. */
export const areaOf=(floor:number):Area=>floor===-1?'house':floor===-2||floor===0||floor===7||floor===9?'surface':'underground';
export const floorOpen=(floor:number,isPublic=PUBLIC_EDITION):boolean=>!isPublic||PUBLIC_OPEN.includes(areaOf(floor));
