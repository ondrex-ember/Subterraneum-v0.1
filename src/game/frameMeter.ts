/** GOLDEN (docs/ZKOUSENI.md): how the picture keeps up, measured where it is played. Pure: fed with times,
 * it answers twice a second. Nothing is counted unless somebody asks for it. */
export interface MeterReport {
 /** Pictures in a second, and the mean and the worst time between two of them, ms. */
 fps:number;ms:number;worst:number;
 /** Mean time the page spent handing a picture over to be drawn, ms; the drawing itself runs on beside it. */
 draw:number;
}
export interface DrawStats {calls:number;triangles:number;geometries:number;textures:number;width:number;height:number;software:boolean}

export const METER_EVERY=500;
/** A longer gap than this is a page put aside, not a slow picture. */
export const METER_PAUSE=1000;
export class FrameMeter{
 private frames=0;private time=0;private worst=0;private draw=0;
 /** One picture: ms since the last one and ms of handing it over. A report when half a second has passed. */
 add(frame:number,draw:number):MeterReport|null{
  if(frame>METER_PAUSE){this.frames=this.time=this.worst=this.draw=0;return null;}
  this.frames++;this.time+=frame;this.draw+=draw;this.worst=Math.max(this.worst,frame);
  if(this.time<METER_EVERY)return null;
  const report={fps:this.frames*1000/this.time,ms:this.time/this.frames,worst:this.worst,draw:this.draw/this.frames};
  this.frames=this.time=this.worst=this.draw=0;
  return report;
 }
}
const thousands=(n:number)=>n<1000?String(n):(n/1000).toFixed(n<100000?1:0).replace('.',',')+' tis.';
const ms=(n:number)=>n.toFixed(1).replace('.',',')+' ms';
export function meterText(r:MeterReport,s:DrawStats):string{
 return [
  Math.round(r.fps)+' snímků/s · '+ms(r.ms)+' (nejhorší '+ms(r.worst)+')',
  'příprava '+ms(r.draw)+' · '+s.calls+' kreslení · '+thousands(s.triangles)+' trojúh.',
  s.width+'×'+s.height+' · '+s.geometries+' tvarů · '+s.textures+' textur'+(s.software?' · bez grafické karty':''),
 ].join('\n');
}
