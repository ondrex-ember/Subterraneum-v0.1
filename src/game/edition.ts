/** Which game the player has: the full one, or the public edition where only verified areas are open.
 * Public is `vite build --mode public`; `?edice=verejna` shows it inside the full build.
 * No imports here: the storage keys are built from this file. */
export type Area='underground'|'house'|'surface';
const param=(name:string):string|null=>{try{return new URLSearchParams(window.location.search).get(name);}catch{return null;}};
const asked=():boolean=>param('edice')==='verejna';
/** The author's look at the public game with the house open, before it is released: `?edice=verejna&dum=1`.
 * The real public build (`--mode public`) does not take it. */
export const housePreview=(mode:string|undefined=import.meta.env?.MODE):boolean=>mode!=='public'&&asked()&&param('dum')==='1';
/** THE list of what the public edition has open. Releasing the Cella with the inside of the monastery = add 'house' here. */
export const PUBLIC_OPEN:readonly Area[]=['underground',...(housePreview()?['house'] as const:[])];
export const PUBLIC_EDITION:boolean=import.meta.env?.MODE==='public'||asked();
/** The author's Admin Cella, a pocket of the full edition with its own saved game (ADMIN.md). The browser that was let in once
 * remembers it, the tab says whether it is inside now. Nothing goes into the address: the offline shell would not serve it. */
export const ADMIN_KNOWN_KEY='subterraneum_admin_znam';
export const ADMIN_HERE_KEY='subterraneum_admin_tady';
/** Set just before the reload that goes in or out, so that the game goes on without the intro screen. Read once. */
export const ADMIN_STRAIGHT_KEY='subterraneum_admin_rovnou';
const set=(store:()=>Storage,key:string):boolean=>{try{return store().getItem(key)==='1';}catch{return false;}};
/** A game sent by Scriptorium runs in a frame and never becomes the pocket. */
export const framed=():boolean=>{try{return !!window.parent&&window.parent!==window;}catch{return true;}};
const inPocket=():boolean=>typeof window!=='undefined'&&!framed()&&set(()=>window.localStorage,ADMIN_KNOWN_KEY)&&set(()=>window.sessionStorage,ADMIN_HERE_KEY);
export const ADMIN:boolean=!PUBLIC_EDITION&&inPocket();

/** The public edition and the Admin Cella each keep their own saved game, so neither moves the hero of the full one. */
export const SLOT=PUBLIC_EDITION?'_verejna':ADMIN?'_admin':'';

/** -1 is the house (Foculus, Cella, refectory), -2, 0, 7 and 9 the outdoors; everything else lies below ground. */
export const areaOf=(floor:number):Area=>floor===-1?'house':floor===-2||floor===0||floor===7||floor===9?'surface':'underground';
export const floorOpen=(floor:number,isPublic=PUBLIC_EDITION):boolean=>!isPublic||PUBLIC_OPEN.includes(areaOf(floor));
