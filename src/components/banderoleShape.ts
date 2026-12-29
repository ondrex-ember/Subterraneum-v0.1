/** The outline of a speech scroll (banderole): a waved strip of parchment whose two ends are rolled up, one low by
 * the speaker and one high. Plain numbers in the units of the drawing; x runs right, y down. */
export interface Pt{x:number;y:number}
/** A sliver of a rolled end. `face` is how squarely the written side is turned to the eye: 1 straight on,
 * below 0 the other side of the skin shows. `near` is how far it stands out of the picture. */
export interface Sliver{a0:Pt;b0:Pt;a1:Pt;b1:Pt;face:number;near:number}
export interface BanderoleShape{
  width:number;height:number;
  /** The flat stretch: the middle line the words run along and its two edges, all left to right. */
  spine:Pt[];top:Pt[];bottom:Pt[];
  /** The two rolled ends, each drawn far to near: the high one rolls away, behind the strip; the low one toward
   * the eye, over it. */
  behind:Sliver[];before:Sliver[];
  /** The lowest point of the low end: what is set over the speaker's head. */
  tail:Pt;
  /** Where along the spine the words begin, and where the red flourish after them sits. */
  start:number;mark:Pt;
}
/** Half the breadth of the strip. */
export const HALF=15;
/** The red flourish after the words takes this much. */
export const FLOURISH=18;

const STEPS=40,COIL=30,TURN=Math.PI*2.25,MARGIN=4;
/** How much from above (and below) the rolls are seen: what lets the spiral of the skin show. */
const TILT=.62;

/** The end rolled up: `way` 1 toward the eye, -1 away. `out` is the direction the strip was running. */
function roll(top:Pt,bottom:Pt,out:number,way:1|-1):Sliver[]{
  const slivers:Sliver[]=[],d=TURN/COIL,dir={x:Math.cos(out),y:Math.sin(out)};
  let run=0,near=0;
  const at=(p:Pt):Pt=>({x:p.x+dir.x*run,y:p.y+dir.y*run+near*TILT});
  let a=at(top),b=at(bottom);
  for(let i=1;i<=COIL;i++){
    const turned=i*d,r=13-8.5*i/COIL,before=near;
    run+=Math.cos(turned)*r*d;near+=way*Math.sin(turned)*r*d;
    const a1=at(top),b1=at(bottom);
    slivers.push({a0:a,b0:b,a1,b1,face:Math.cos(turned),near:(before+near)/2});
    a=a1;b=b1;
  }
  return slivers.sort((p,q)=>p.near-q.near);
}

/** `mirrored` puts the low end on the right, for a speaker to the right of the words. */
export function banderoleShape(textWidth:number,mirrored:boolean):BanderoleShape{
  // the low roll lies over the strip, so its end needs more bare skin than the other
  const padLeft=mirrored?14:22,padRight=mirrored?20:12,length=textWidth+padLeft+FLOURISH+padRight;
  const height=(u:number)=>{const v=mirrored?1-u:u;return 10*Math.cos(Math.PI*v)-4*Math.sin(2*Math.PI*v);};
  const spine=Array.from({length:STEPS+1},(_,i)=>({x:length*i/STEPS,y:height(i/STEPS)}));
  const heading=(i:number)=>{const a=spine[Math.max(0,i-1)],b=spine[Math.min(STEPS,i+1)];return Math.atan2(b.y-a.y,b.x-a.x);};
  const side=(half:number)=>spine.map((p,i)=>({x:p.x-Math.sin(heading(i))*half,y:p.y+Math.cos(heading(i))*half}));
  const top=side(-HALF),bottom=side(HALF);
  const left=roll(top[0],bottom[0],heading(0)+Math.PI,mirrored?-1:1);
  const right=roll(top[STEPS],bottom[STEPS],heading(STEPS),mirrored?1:-1);
  const before=mirrored?right:left,behind=mirrored?left:right;

  const corners=(c:Sliver[])=>c.flatMap(s=>[s.a0,s.b0,s.a1,s.b1]);
  const all=[...top,...bottom,...corners(left),...corners(right)];
  const west=Math.min(...all.map(p=>p.x))-MARGIN,north=Math.min(...all.map(p=>p.y))-MARGIN;
  const shift=(p:Pt):Pt=>({x:p.x-west,y:p.y-north});
  const tail=corners(before).reduce((a,b)=>b.y>a.y?b:a);
  const moved=(c:Sliver[])=>c.map(s=>({...s,a0:shift(s.a0),b0:shift(s.b0),a1:shift(s.a1),b1:shift(s.b1)}));
  const line=spine.map(shift),arc=line.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-line[i-1].x,p.y-line[i-1].y):0,0);
  const start=padLeft+(arc-length)/2;
  return {
    width:Math.max(...all.map(p=>p.x))-west+MARGIN,height:Math.max(...all.map(p=>p.y))-north+MARGIN,
    spine:line,top:top.map(shift),bottom:bottom.map(shift),
    behind:moved(behind),before:moved(before),tail:shift(tail),
    start,mark:along(line,start+textWidth+7),
  };
}

/** The point so far along the middle line. */
function along(spine:readonly Pt[],distance:number):Pt{
  let left=distance;
  for(let i=1;i<spine.length;i++){
    const a=spine[i-1],b=spine[i],step=Math.hypot(b.x-a.x,b.y-a.y);
    if(left<=step){const k=step?left/step:0;return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};}
    left-=step;
  }
  return spine[spine.length-1];
}
