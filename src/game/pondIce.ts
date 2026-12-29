/** The face of a frozen pond, painted once for each: blue ice with darker patches where it is thin, wind-blown snow,
 * long cracks and a white rime where the sheet has frozen to the bank. Plain pixels, so it can be looked at without a GPU.
 * All lengths are metres from the middle of the pond. */
export const ICE_PIXEL=.12;

export interface IceFace {
 /** Half-axes of the oval and the share of them at which the water meets the bank. */
 rx:number;rz:number;shore:number;seed:number;
 hole?:{x:number;z:number;angle:number;w:number;d:number};
 /** Reeds frozen in: each gets a collar of rime. */
 tufts?:readonly {x:number;z:number}[];
}

type Rgb=readonly [number,number,number];
const THIN:Rgb=[112,160,188],THIN_DEEP:Rgb=[96,143,174],ICE:Rgb=[134,180,204],LIGHT:Rgb=[166,204,222],
 SNOW:Rgb=[228,236,244],SNOW_SHADE:Rgb=[198,212,228],RIME:Rgb=[240,246,250],CRACK:Rgb=[244,253,255],CRACK_SHADE:Rgb=[70,112,142],BUBBLE:Rgb=[220,244,250],HOLE:Rgb=[16,22,29];

const hash=(x:number,y:number,s:number)=>{let n=Math.imul(x+911,374761393)^Math.imul(y+1523,668265263)^Math.imul(s+29,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
/** Smooth noise between 0 and 1, one lump to a unit. */
function noise(x:number,y:number,s:number):number{
 const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const a=hash(i,j,s),b=hash(i+1,j,s),c=hash(i,j+1,s),d=hash(i+1,j+1,s);
 return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}

export function paintIce(face:IceFace):{width:number;height:number;data:Uint8Array}{
 const {rx,rz,shore,seed,hole,tufts=[]}=face,width=Math.round(rx*2/ICE_PIXEL),height=Math.round(rz*2/ICE_PIXEL);
 // Cracks first, into a mask of their own: a few long ones across the sheet, each with a side branch or two
 const cracks=new Uint8Array(width*height);
 const pix=(x:number,z:number)=>[Math.floor((x/rx+1)/2*width),Math.floor((z/rz+1)/2*height)] as const;
 const run=(x:number,z:number,heading:number,steps:number,key:number,branch:boolean)=>{
  for(let k=0;k<steps;k++){
   const turn=heading+(hash(key,k,seed+3)-.5)*1.3,len=.6+hash(key,k,seed+4)*.9,nx=x+Math.cos(turn)*len,nz=z+Math.sin(turn)*len;
   const n=Math.ceil(len/ICE_PIXEL*1.5);
   for(let q=0;q<=n;q++){
    const [i,j]=pix(x+(nx-x)*q/n,z+(nz-z)*q/n);
    for(const [a,b] of branch?[[0,0],[1,0],[0,1]]:[[0,0]])if(i+a>=0&&j+b>=0&&i+a<width&&j+b<height)cracks[(j+b)*width+i+a]=1;
   }
   if(branch&&k&&hash(key,k,seed+5)>.78)run(nx,nz,turn+(hash(key,k,seed+6)>.5?1:-1)*(.8+hash(key,k,seed+7)*.6),2+Math.floor(hash(key,k,seed+8)*3),key*31+k,false);
   x=nx;z=nz;
  }
 };
 const long=Math.max(3,Math.round(rx*rz/34));
 for(let c=0;c<long;c++){
  const a=(c+hash(c,1,seed))/long*Math.PI*2,q=.25+hash(c,2,seed)*.45;
  run(Math.cos(a)*rx*q,Math.sin(a)*rz*q,a+Math.PI*(.4+hash(c,3,seed)*.25),5+Math.floor(hash(c,4,seed)*5),c+1,true);
 }
 // and two that split the sheet from bank to bank, so that wherever one stands there is one in sight
 for(let c=0;c<2;c++){
  const a=hash(c,5,seed)*.8+c*Math.PI*.55;
  run(-Math.cos(a)*rx*.8,-Math.sin(a)*rz*.8,Math.atan2(Math.sin(a)*rz,Math.cos(a)*rx),Math.ceil(Math.hypot(Math.cos(a)*rx,Math.sin(a)*rz)*1.6),long+c+1,true);
 }
 const data=new Uint8Array(width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=((i+.5)/width*2-1)*rx,z=((j+.5)/height*2-1)*rz,r=Math.hypot(x/rx,z/rz),grit=hash(i,j,seed+11);
  const depth=noise(x/2.4,z/2.4,seed+13)*.75+noise(x/.8,z/.8,seed+14)*.25+(grit-.5)*.05;
  let c:Rgb=depth<.27?THIN_DEEP:depth<.39?THIN:depth>.66?LIGHT:ICE;
  if((c===THIN||c===THIN_DEEP)&&hash(i>>1,j>>1,seed+15)>.985)c=BUBBLE;
  if(cracks[j*width+i])c=CRACK;
  else if(i&&j&&cracks[(j-1)*width+i-1])c=CRACK_SHADE;
  // Snow lies in long drifts across the wind, and more of it towards the banks
  const near=Math.max(0,Math.min(1,(r-(shore-.3))/.25)),drift=noise((x+z*.6)/4.2,(z-x*.2)/1.25,seed+17)*.72+noise(x/.9,z/.55,seed+18)*.28+(grit-.5)*.07;
  if(drift>.66-near*.14)c=drift>.72-near*.14?SNOW:SNOW_SHADE;
  if(r>shore-.055+(noise(x*1.5,z*1.5,seed+19)-.5)*.09)c=grit>.8?SNOW_SHADE:RIME;
  if(tufts.some(t=>Math.hypot(x-t.x,z-t.z)<.34+(grit-.5)*.22))c=RIME;
  if(hole){
   const dx=x-hole.x,dz=z-hole.z,u=Math.abs(dx*Math.cos(hole.angle)-dz*Math.sin(hole.angle))-hole.w/2,v=Math.abs(dx*Math.sin(hole.angle)+dz*Math.cos(hole.angle))-hole.d/2;
   const out=Math.max(u,v);
   if(out<=0)c=HOLE;else if(out<.3+(grit-.5)*.24)c=grit>.55?RIME:LIGHT;
  }
  const shade=1+(grit-.5)*.06,at=(j*width+i)*4;
  data[at]=Math.min(255,c[0]*shade);data[at+1]=Math.min(255,c[1]*shade);data[at+2]=Math.min(255,c[2]*shade);data[at+3]=255;
 }
 return {width,height,data};
}
