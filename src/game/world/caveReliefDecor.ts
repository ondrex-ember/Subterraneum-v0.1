/** What stands about in the two relief halls, drawn with the chunk's own instanced batches: the camp under the
 * overhang, the cut steps in its back, the stones round the spring and the drains, the old rope into the pit. */
import {CAVE_CAMP,CAVE_PIT,CAVE_SPRING,type CaveReliefKind} from './caveRelief';
import {POOL_DRAINS,type ReliefPoint} from './caveReliefMesh';
import {TILE_METERS as S} from './coords';

/** The chunk builder's own tools; every position is in world metres. */
export interface ReliefKit<B>{
 timber:B;iron:B;rubble:B;bones:B;mineral:B;fungus:B;fabric:B;
 box(b:B,x:number,y:number,z:number,w:number,h:number,d:number,rot?:number):void;
 beam(b:B,a:ReliefPoint,c:ReliefPoint,width:number,tint?:number):void;
 cloth(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rot?:number):void;
 place(b:B,x:number,y:number,z:number,ax:number,ay:number,az:number,rot?:number,tilt?:number,tint?:number):void;
 lamp(x:number,y:number,z:number,power:number,range:number,phase:number):void;
 shadow(x:number,z:number,w:number,d:number):void;
 /** A faint light without a lantern. */
 glow(x:number,y:number,z:number,color:number,power:number,range:number,phase:number):void;
}
/** The rope into the pit, from its iron spike over the south lip down to the bottom. */
export const ROPE:readonly ReliefPoint[]=[
 [31.15,.24,65.95],[31.15,.05,65.55],[31.05,-.42,65.36],[30.98,-1.3,65.2],[30.88,-2.66,64.95],[30.82,-2.86,64.72],[30.76,-9.3,64.66],
];
export function decorateRelief<B>(kinds:readonly CaveReliefKind[],k:ReliefKit<B>){
 if(kinds.includes('cave_pit'))pit(k);
 if(kinds.includes('cave_pool')){spring(k);drains(k);}
 if(kinds.includes('cave_rock')){steps(k);camp(k);}
}
function pit<B>(k:ReliefKit<B>){
 k.box(k.iron,31.15,.16,65.95,.12,.34,.12,.3);k.box(k.iron,31.15,.31,65.90,.28,.07,.1,.3);
 // hemp, pale enough to be picked out of the dark, with its spare end coiled by the spike
 const hemp=0xbd9b63;
 for(let i=1;i<ROPE.length;i++)k.beam(k.fabric,ROPE[i-1],ROPE[i],.11,hemp);
 for(let y=-3.6;y>-9.2;y-=.62)k.cloth(30.80,y,64.68,.19,.13,.19,0xa88a58,y);
 for(const [r,h] of [[.34,.05],[.24,.11]])for(let i=0;i<10;i++){
  const at=(n:number):ReliefPoint=>[31.72+Math.cos(n/10*Math.PI*2)*r,h,66.12+Math.sin(n/10*Math.PI*2)*r];
  k.beam(k.fabric,at(i),at(i+1),.085,hemp);
 }
 // What has fallen down there over the years, and pale fungus that lets the depth be seen from above.
 const floor=-CAVE_PIT.depth;
 for(let i=0;i<14;i++){
  const a=i*2.399,r=1.15+(i*37%10)/10*1.05,x=CAVE_PIT.cx+Math.cos(a)*r,z=CAVE_PIT.cz+Math.sin(a)*r;
  if(i%3===0)k.place(k.bones,x,floor+.07,z,.8,.8,.8,a,0,0xd9d0bf);
  else k.place(k.rubble,x,floor+.12,z,.4+(i%4)*.12,.3+(i%3)*.1,.42+(i%5)*.08,a,0,0x8d8375);
 }
 for(const [a,r] of [[3.6,2.32],[4.3,2.4],[.5,2.3],[5.5,2.25]]){
  const x=CAVE_PIT.cx+Math.cos(a)*r,z=CAVE_PIT.cz+Math.sin(a)*r;
  for(let i=0;i<3;i++)k.place(k.fungus,x+(i-1)*.17,floor+.16+i*.03,z+(i%2)*.15,.7-i*.1,.8-i*.1,.7-i*.1,i+a,0,0x9fd9c4);
 }
 k.glow(CAVE_PIT.cx-1.4,floor+.7,CAVE_PIT.cz-1.2,0x6fb8a6,3.2,7,1.7);
}
function spring<B>(k:ReliefKit<B>){
 const [x,y,z]=CAVE_SPRING.mouth;
 // A lip of wet stone round the crack the water comes out of, and a crust of sinter under it.
 // (Blocks, not the rubble cut-outs: those are flat pictures and turn into black blots seen from below.)
 for(const [dx,dy,dz,w,h,d,turn] of [[.10,.19,-.02,.34,.16,.42,.3],[.14,.02,-.27,.3,.34,.18,-.2],[.14,.02,.27,.28,.36,.2,.25],[.1,-.17,.0,.36,.14,.4,-.35]])
  k.cloth(x+dx,y+dy,z+dz,w,h,d,0x6d7a70,turn);
 for(let i=0;i<5;i++)k.place(k.mineral,x+.2+i*.05,y-.26-i*.1,z+(i%2?-.11:.09),.5-i*.06,.62-i*.07,.5-i*.06,i*1.9,Math.PI,0x9fb4a4);
}
function drains<B>(k:ReliefKit<B>){
 POOL_DRAINS.forEach((hole,n)=>{
  const [cx,cy,cz]=hole.at,len=Math.hypot(hole.into[0],hole.into[2]),sx=-hole.into[2]/len,sz=hole.into[0]/len,turn=Math.atan2(-sz,sx);
  // a ring of small worn stones round each black mouth
  for(let i=0;i<11;i++){
   const a=i/11*Math.PI*2+n,u=Math.cos(a)*hole.w*1.16,v=Math.sin(a)*hole.h*1.22,s=.085+(i*7%4)*.018;
   k.cloth(cx+sx*u,cy+v,cz+sz*u,s*1.5,s,s,i%2?0x718078:0x5d6b63,turn+(i%3-1)*.25);
  }
 });
}
/** Ledges and pegs up the back of the buttress, from the dry ground east of it to its top. */
function steps<B>(k:ReliefKit<B>){
 const at:[number,number,number][]=[[39.02,.42,24.25],[38.92,.98,24.78],[38.80,1.55,24.30],[38.72,2.14,24.82],[38.86,2.72,24.34],[39.04,3.24,24.76]];
 for(const [x,y,z] of at){
  // a tread of pale stone left standing out of the face, with a worn lip and a peg to take hold of
  k.cloth(x-.03,y-.07,z,.46,.15,.66,0x8f8a80,(z-24.5)*.25);
  k.cloth(x+.17,y-.02,z,.1,.07,.52,0xaaa598,(z-24.5)*.25);
  k.beam(k.timber,[x-.35,y+.14,z-.36],[x+.16,y+.14,z-.36],.08);
 }
 k.beam(k.timber,[38.95,3.3,23.9],[38.6,3.98,23.9],.11);k.box(k.iron,38.6,3.98,23.9,.16,.1,.16);
}
function camp<B>(k:ReliefKit<B>){
 const fx=(CAVE_CAMP.x+.5)*S,fz=(CAVE_CAMP.y+.5)*S;
 // Cooking tripod with its kettle over the fire.
 const apex:ReliefPoint=[fx,1.52,fz];
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2+.5;k.beam(k.timber,[fx+Math.cos(a)*.72,.02,fz+Math.sin(a)*.72],apex,.07);}
 k.beam(k.iron,apex,[fx,.95,fz],.035);
 k.box(k.iron,fx,.80,fz,.40,.28,.40,.4);k.box(k.iron,fx,.96,fz,.46,.05,.46,.4);
 // Two logs to sit on, a stool and a stack of firewood.
 k.shadow(fx-1.12,fz,.7,1.7);k.box(k.timber,fx-1.12,.19,fz-.1,.36,.36,1.45,.08);
 k.shadow(fx+.05,fz+1.14,1.6,.65);k.box(k.timber,fx+.05,.18,fz+1.14,1.35,.34,.34,-.06);
 k.shadow(fx+1.2,fz-1.25,.9,.8);
 for(let i=0;i<9;i++){const row=i<4?0:i<7?1:2,col=i-(row===0?0:row===1?4:7);
  k.box(k.timber,fx+1.18,.09+row*.15,fz-1.55+col*.19+row*.095,.66,.15,.16,(i%3-1)*.05);}
 // Stores along the rock: a barrel, two sacks, a chest.
 const bx=fx+1.12,bz=fz-2.95;
 k.shadow(bx,bz,.95,.95);k.box(k.timber,bx,.45,bz,.62,.88,.62,.6);k.box(k.timber,bx,.45,bz,.62,.88,.62,-.18);
 for(const y of [.17,.72])k.box(k.iron,bx,y,bz,.69,.06,.69,.2);
 k.shadow(bx-.05,bz+.82,.85,.8);k.cloth(bx-.02,.24,bz+.82,.55,.48,.46,0x9a8660,.35);k.cloth(bx-.18,.6,bz+.86,.34,.3,.32,0x877452,-.2);
 k.shadow(fx-.1,fz-3.95,1.2,.7);k.box(k.timber,fx-.1,.29,fz-3.95,.95,.55,.55,.05);
 k.box(k.iron,fx-.1,.58,fz-3.95,.99,.07,.59,.05);k.box(k.iron,fx-.1,.34,fz-3.66,.12,.2,.05,.05);
 // A woven rug to sleep off the stone, and a line with washing drying over it.
 k.cloth(fx,.025,fz-2.75,1.75,.03,1.35,0x6e3b30,.1);k.cloth(fx,.045,fz-2.75,1.38,.02,1.0,0x9a7a4a,.1);
 for(const x of [fx-1.15,fx+1.25]){k.shadow(x,fz-3.45,.4,.4);k.box(k.timber,x,.93,fz-3.45,.11,1.86,.11);}
 k.beam(k.timber,[fx-1.15,1.78,fz-3.45],[fx+1.25,1.78,fz-3.45],.028);
 k.cloth(fx-.55,1.47,fz-3.45,.5,.6,.04,0xc9bb9a);k.cloth(fx+.2,1.55,fz-3.45,.42,.44,.04,0x7d5a45);
 // A lantern on a post by the water and a rod left with its line in the pool.
 k.shadow(fx-1.28,fz-2.25,.4,.4);k.box(k.timber,fx-1.28,.55,fz-2.25,.13,1.1,.13);
 k.lamp(fx-1.28,1.26,fz-2.25,6.5,11,2.3);
 k.box(k.timber,fx-1.3,.22,fz-1.2,.22,.44,.22);
 k.beam(k.timber,[fx-.75,.12,fz-1.12],[fx-2.55,1.02,fz-1.28],.045);
 k.beam(k.iron,[fx-2.55,1.02,fz-1.28],[fx-2.95,-.69,fz-1.33],.012);
}
