/** Shared editor/renderer trail layout. Every centre and connecting edge is
 * fixed to the movement grid; the curves, widths and relief are presentation. */
import type { FloorMap, DungeonTile } from './types';
import { CELL_SIZE } from './gothicVaultGeo';
export const SILVA_PATH_WIDTH=1.95;
export const SILVA_PATH_CURVE=.36;
export type TrailPoint={x:number;y:number;width:number};
export type TrailLink={points:TrailPoint[]};
const directions=[[0,-1],[1,0],[0,1],[-1,0]] as const;
const tile=(map:FloorMap,x:number,y:number)=>map.tiles[y]?.[x];
const walk=(t:DungeonTile|undefined)=>!!t&&t.kind==='floor';
const trail=(t:DungeonTile|undefined)=>walk(t)&&t?.silva?.ground==='path';
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const width=(t:DungeonTile|undefined)=>(t?.silva?.pathWidth??SILVA_PATH_WIDTH)/CELL_SIZE;
export function silvaTrailLinks(map:FloorMap,x:number,y:number):TrailLink[]{
 const t=tile(map,x,y);if(!trail(t))return [];
 const w=width(t),cx=x+.5,cy=y+.5;
 const curve=(t?.silva?.pathCurve??(((x*13+y*7)%2)?SILVA_PATH_CURVE:-SILVA_PATH_CURVE))/CELL_SIZE;
 const links:TrailLink[]=[];
 for(const [dx,dy] of directions){
  const n=tile(map,x+dx,y+dy);
  if(!trail(n)&&!(walk(n)&&!n?.silva))continue;
  const edge=(w+width(n))*.5;
  // Sine-squared deviation vanishes with zero tangent at the shared boundary.
  // Width is interpolated to the same value on either side of the border.
  const points=Array.from({length:7},(_,i)=>{
   const u=i/6,b=Math.sin(u*Math.PI)**2*curve;
   return {x:cx+dx*u*.5-dy*b,y:cy+dy*u*.5+dx*b,width:w+(edge-w)*u};
  });
  links.push({points});
 }
 if(!links.length)links.push({points:[{x:cx,y:cy,width:w},{x:cx,y:cy,width:w}]});
 return links;
}
function projection(x:number,y:number,a:TrailPoint,b:TrailPoint){
 const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
 const u=d?Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/d)):0;
 return {distance:Math.hypot(x-a.x-dx*u,y-a.y-dy*u),width:a.width+(b.width-a.width)*u};
}
export function buildSilvaLand(map:FloorMap){
 const routes=new Map<string,TrailLink[]>(),passages=new Map<string,TrailLink[]>();
 const key=(x:number,y:number)=>x+','+y;
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const t=tile(map,x,y);
  if(trail(t))routes.set(key(x,y),silvaTrailLinks(map,x,y));
  if(!walk(t))continue;
  const a={x:x+.5,y:y+.5,width:0};
  passages.set(key(x,y),[{points:[a,a]},...directions.filter(([dx,dy])=>walk(tile(map,x+dx,y+dy))).map(([dx,dy])=>({points:[a,{x:a.x+dx*.5,y:a.y+dy*.5,width:0}]}))]);
 }
 const neighborhood=(index:Map<string,TrailLink[]>,x:number,y:number)=>{
  const segs:{a:TrailPoint;b:TrailPoint}[]=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const l of index.get(key(x+dx,y+dy))??[])
   for(let i=1;i<l.points.length;i++)segs.push({a:l.points[i-1],b:l.points[i]});
  return segs;
 };
 const nearest=(segs:ReturnType<typeof neighborhood>,x:number,y:number,edge:boolean)=>{
  let min=Infinity;
  for(const {a,b} of segs){const p=projection(x,y,a,b);min=Math.min(min,p.distance-(edge?p.width*.5:0));}
  return min;
 };
 const cachedPaths=new Map<string,ReturnType<typeof neighborhood>>(),cachedPassages=new Map<string,ReturnType<typeof neighborhood>>();
 const cached=(index:Map<string,TrailLink[]>,cache:Map<string,ReturnType<typeof neighborhood>>,x:number,y:number)=>{
  const k=key(x,y);let segs=cache.get(k);if(!segs){segs=neighborhood(index,x,y);cache.set(k,segs);}return segs;
 };
 const edgeForCell=(x:number,y:number)=>{const segs=cached(routes,cachedPaths,x,y);return (px:number,py:number)=>nearest(segs,px,py,true);};
 const edge=(x:number,y:number)=>edgeForCell(Math.floor(x),Math.floor(y))(x,y);
 const height=(x:number,y:number)=>{
  // Smooth interpolation between adjacent tile shoulders gives broader slopes
  // instead of a repeating mound around each tree. The route mask cuts into it.
  const ix0=Math.floor(x-.5),iy0=Math.floor(y-.5),tx=smooth(0,1,x-.5-ix0),ty=smooth(0,1,y-.5-iy0);
  const amplitude=(ix:number,iy:number)=>{const t=tile(map,ix,iy);return t?.silva?(t.silva.bank??(walk(t)?.37:.8)):0;};
  const a=amplitude(ix0,iy0)*(1-tx)+amplitude(ix0+1,iy0)*tx,b=amplitude(ix0,iy0+1)*(1-tx)+amplitude(ix0+1,iy0+1)*tx;
  let h=a*(1-ty)+b*ty;
  const route=nearest(cached(passages,cachedPassages,Math.floor(x),Math.floor(y)),x,y,false);
  const trailEdge=edge(x,y);
  h*=smooth(.18,.48,route)*smooth(-.1,.19,trailEdge);
  // A non-forest tile uses the old flat terrain; blend its shared border.
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  if(!tile(map,ix,iy)?.silva)return 0;
  for(const [dx,dy] of directions)if(!tile(map,ix+dx,iy+dy)?.silva)h*=smooth(0,.27,dx<0?fx:dx>0?1-fx:dy<0?fy:1-fy);
  return h*(.93+.07*Math.sin(x*5.2+y*2.7));
 };
 return {edge,edgeForCell,height,routes};
}
