/** The eye over the model of the abbey: where it stands, how it is turned, which building a touch means, which names
 * have room to be shown and where the author's fly is put down by a chosen one. Pure: no page, no drawing.
 * Card: docs/MODEL-KLASTERA.md. */
import {MODEL_BOARD,planSpot} from './abbeyModel';
import {PLAN,PRECINCT_H,PRECINCT_W,SITES,gateOpen,type Site} from './precinctData';
import type {FloorMap} from './types';

export const ABBEY_FOV=38;
export interface AbbeyEye {
 /** Round the model (0: from the south, north is up) and down upon it, radians. */
 yaw:number;pitch:number;
 /** Metres from the point looked at, and that point on the ground of the model. */
 dist:number;x:number;z:number;
}
export const PITCH={min:.25,max:1.45,home:.92} as const;
export const NEAREST=.12;
const TAN=Math.tan(ABBEY_FOV*Math.PI/360),HALF=Math.max(MODEL_BOARD.w,MODEL_BOARD.d)/2;

/** From the point looked at: the way to the eye, to the right on the screen and up on it. */
export function eyeAxes({yaw,pitch}:Pick<AbbeyEye,'yaw'|'pitch'>){
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
 return {back:[cp*sy,sp,cp*cy] as const,right:[cy,0,-sy] as const,up:[-sp*sy,cp,-sp*cy] as const};
}
export function eyePosition(e:AbbeyEye):{x:number;y:number;z:number}{
 const {back}=eyeAxes(e);
 return {x:e.x+back[0]*e.dist,y:MODEL_BOARD.ground+back[1]*e.dist,z:e.z+back[2]*e.dist};
}
/** How far the eye has to stand to have the whole board inside a window of that shape (width over height). */
export function fitDistance(aspect:number,pitch:number=PITCH.home,yaw=0):number{
 const {back,right,up}=eyeAxes({yaw,pitch}),dot=(a:readonly number[],b:readonly number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 let far=0;
 for(const x of [-MODEL_BOARD.w/2,MODEL_BOARD.w/2])for(const z of [-MODEL_BOARD.d/2,MODEL_BOARD.d/2])for(const y of [-MODEL_BOARD.ground,.06]){
  const p=[x,y,z],a=dot(p,back);
  far=Math.max(far,a+Math.abs(dot(p,right))/(TAN*aspect),a+Math.abs(dot(p,up))/TAN);
 }
 return far*1.05;
}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function homeEye(aspect:number):AbbeyEye{
 // an upright screen looks more from above, so that the square board takes more of its height
 const pitch=aspect<.8?1.12:PITCH.home;
 return {yaw:0,pitch,dist:fitDistance(aspect,pitch),x:0,z:0};
}
/** How near the eye comes to a chosen building: a narrow window stands further off to have it whole. */
export const pickDistance=(aspect:number):number=>.62*clamp(.8/aspect,1,1.7);
/** Never under the table, into the model or out of its sight. */
export function clampEye(e:AbbeyEye,aspect:number):AbbeyEye{
 const pitch=clamp(e.pitch,PITCH.min,PITCH.max);
 return {yaw:Math.atan2(Math.sin(e.yaw),Math.cos(e.yaw)),pitch,dist:clamp(e.dist,NEAREST,Math.max(fitDistance(aspect),fitDistance(aspect,pitch,e.yaw))*1.4),
  x:clamp(e.x,-HALF,HALF),z:clamp(e.z,-HALF,HALF)};
}
/** A drag by so many pixels turns the model round and tips it. */
export const turned=(e:AbbeyEye,dx:number,dy:number):AbbeyEye=>({...e,yaw:e.yaw-dx*.006,pitch:e.pitch+dy*.005});
/** A drag that moves the model under the eye, so that the ground follows the finger. `height` of the window, pixels. */
export function slid(e:AbbeyEye,dx:number,dy:number,height:number):AbbeyEye{
 const s=2*e.dist*TAN/Math.max(1,height),cy=Math.cos(e.yaw),sy=Math.sin(e.yaw),along=dy*s/Math.max(.5,Math.sin(e.pitch));
 return {...e,x:e.x-cy*dx*s-sy*along,z:e.z+sy*dx*s-cy*along};
}
export const zoomed=(e:AbbeyEye,factor:number):AbbeyEye=>({...e,dist:e.dist*factor});

const rects=(s:Site)=>[[s.x,s.y,s.w,s.h] as const,...(s.more??[])];
const inside=(s:Site,x:number,y:number,by=0)=>rects(s).some(([a,b,w,h])=>x>=a-by&&x<a+w+by&&y>=b-by&&y<b+h+by);
/** The place on a square of the plan; of two, the smaller one. */
export function siteAt(x:number,y:number,sites:readonly Site[]=SITES):Site|undefined{
 const area=(s:Site)=>rects(s).reduce((sum,r)=>sum+r[2]*r[3],0);
 return sites.filter(s=>inside(s,x,y)).sort((a,b)=>area(a)-area(b))[0];
}
/** The place at a point of the model. */
export function siteOnModel(x:number,z:number,sites:readonly Site[]=SITES):Site|undefined{
 const p=planSpot(x,z);return siteAt(p.x,p.y,sites);
}

/** What has no name in the public game. */
export const unnamed=(id:string,secrets:boolean):boolean=>!secrets&&id==='athanor';

/** How the building stands, in a line; nothing for what is simply there. */
export function standingOf(site:Pick<Site,'style'>,map:FloorMap):string|null{
 switch(site.style){
  case 'built':case 'church':case 'cloister':return 'Stojí';
  case 'found':return 'Vyměřeno, zatím jen základy';
  case 'barn':return 'Rozestavěno';
  case 'ruin':return 'Zřícenina';
  case 'gate':return gateOpen(map)?'Otevřená':'Zavřená závorou';
  default:return null;
 }
}

/** The names that go first when there is no room for all. */
const FIRST=['kostel','foculus','ambit','dvur','brana','cella','hrbitov','piscinaIII','sad','studna'];
/** Lower comes first: the chosen ones, then by the size of the place. */
export function labelRank(id:string,sites:readonly Site[]=SITES):number{
 const i=FIRST.indexOf(id);if(i>=0)return i;
 const s=sites.find(q=>q.id===id);
 return FIRST.length+1/(1+(s?rects(s).reduce((sum,r)=>sum+r[2]*r[3],0):0));
}
/** A name wanting room: its middle and foot on the screen, its size, all in pixels. */
export interface Label {id:string;x:number;y:number;w:number;h:number}
/** Which of the names, in the order of their rank, fit into the window without covering one another or what is
 * `taken` there already (the title, the buttons). */
export function placeLabels(want:readonly Label[],width:number,height:number,taken:readonly Label[]=[]):Set<string>{
 const placed:Label[]=[...taken],out=new Set<string>();
 for(const l of want){
  if(l.x-l.w/2<0||l.x+l.w/2>width||l.y-l.h<0||l.y>height)continue;
  if(placed.some(p=>Math.abs(p.x-l.x)<(p.w+l.w)/2+2&&Math.abs(p.y-l.y)<(p.h+l.h)/2+2))continue;
  placed.push(l);out.add(l.id);
 }
 return out;
}

/** Where the eyes of a fly are put down to look at a place: world metres of the grounds, on the wing, looking down. */
export interface FlyPerch {x:number;y:number;z:number;yaw:number;pitch:number}
const HIGH:Partial<Record<Site['style'],number>>={built:12,church:28,cloister:12,gate:13,barn:8,ruin:8};
export function flyPerch(id:string,sites:readonly Site[]=SITES):FlyPerch|null{
 const s=sites.find(q=>q.id===id);if(!s)return null;
 const all=rects(s),x0=Math.min(...all.map(r=>r[0])),y0=Math.min(...all.map(r=>r[1])),x1=Math.max(...all.map(r=>r[0]+r[2])),y1=Math.max(...all.map(r=>r[1]+r[3]));
 const cx=(x0+x1)/2,cy=(y0+y1)/2,church=sites.find(q=>q.style==='church');
 // from the south, unless the church stands there; then from the north
 const north=!!church&&church.id!==id&&inside(church,cx,y1+2.5,2);
 const at=north?y0-2.5:y1+2.5,height=HIGH[s.style]??7;
 const clampTo=(v:number,most:number)=>clamp(v,3,most*3-3);
 const x=clampTo((cx-PLAN.x0)*3,PRECINCT_W),z=clampTo((at-PLAN.y0)*3,PRECINCT_H);
 const away=Math.abs((cy-PLAN.y0)*3-z);
 return {x,y:height,z,yaw:north?Math.PI/2:-Math.PI/2,pitch:-clamp(Math.atan2(height-1,(away||1)*.65),.3,.9)};
}
