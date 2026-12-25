/** World-grid contract, independent of the renderer. North=0, East=1, South=2, West=3. */
export const CHUNK=16;
export const TILE_METERS=3;
export const chunkOf=(v:number)=>Math.floor(v/CHUNK);
export const localOf=(v:number)=>((v%CHUNK)+CHUNK)%CHUNK;
export const tileIndex=(lx:number,ly:number)=>ly*CHUNK+lx;
export const chunkKey=(cx:number,cy:number)=>`${cx},${cy}`;
export type Dir=0|1|2|3;
export const DIRS:readonly Dir[]=[0,1,2,3];
export const VECTORS=[[0,-1],[1,0],[0,1],[-1,0]] as const;
export const opposite=(d:Dir):Dir=>((d+2)%4) as Dir;
export const caveChunk=(cx:number,cy:number)=>cx>=0&&cx<=1&&cy>=0&&cy<=1;
export const address=(x:number,y:number)=>({cx:chunkOf(x),cy:chunkOf(y),index:tileIndex(localOf(x),localOf(y)),key:chunkKey(chunkOf(x),chunkOf(y))});
export function edgeKey(cx:number,cy:number,d:Dir):string{
 return d===0?`H:${cx},${cy-1}`:d===2?`H:${cx},${cy}`:d===1?`V:${cx},${cy}`:`V:${cx-1},${cy}`;
}
export function edgeTile(d:Dir,p:number,inset=0):[number,number]{
 return d===0?[p,inset]:d===1?[CHUNK-1-inset,p]:d===2?[p,CHUNK-1-inset]:[inset,p];
}
export function hash32(seed:number,...values:number[]):number{
 let h=(seed^0x9e3779b9)>>>0;
 for(const v of values){h=Math.imul(h^(v>>>0),0x85ebca6b)>>>0;h^=h>>>13;}
 h=Math.imul(h^(h>>>16),0xc2b2ae35);return (h^(h>>>16))>>>0;
}
export function rng32(seed:number):()=>number{
 let n=seed>>>0;
 return ()=>{n=(n+0x6d2b79f5)>>>0;let t=Math.imul(n^(n>>>15),1|n);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
}
