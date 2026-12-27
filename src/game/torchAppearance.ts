import {TORCH_PROFILES,type TorchItemId} from './torchSystem';
/** All values are presentation only: fuel, light-sensitive AI and turns stay in the engine. */
const clamp=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
function mixRGB(a:number,b:number,t:number):number{
 const channel=(shift:number)=>Math.round(((a>>shift)&255)+( ((b>>shift)&255)-((a>>shift)&255) )*t);
 return (channel(16)<<16)|(channel(8)<<8)|channel(0);
}
export function torchAppearance(fuelPercent:number,inGas:boolean,crypt:boolean,kind:TorchItemId='torch_resin') {
 const profile=TORCH_PROFILES[kind];
 const fuel=clamp(fuelPercent/100),lit=fuel>0,gas=inGas&&lit;
 const heat=Math.pow(fuel,.76);
 const light=(crypt?8.8:9.1)*heat*(.79+.21*fuel)*(gas?.67:1)*profile.light;
 // A full flame lights about four 3 m tiles, embers only the immediate foreground.
 const range=lit?(1.05+12.2*Math.pow(fuel,.69))*(gas?.80:1)*profile.range:0;
 const color=gas?0x84b9ee:mixRGB(0xd94e21,profile.tint,Math.pow(fuel,.48));
 return {fuel,lit,gas,light,range,color,heat,
  flameWidth:lit?(.10+.44*Math.pow(fuel,.51))*profile.flame:0,
  flameHeight:lit?(.065+.53*Math.pow(fuel,.59))*profile.flame:0,
  sparks:gas?0:lit?Math.round(1+8*heat):0};
}
export type TorchAppearance=ReturnType<typeof torchAppearance>;
/** Where the torch is held, in the camera plane: half extents of the view in, centre and size of the square picture out.
 * `edge` and `gone` run 0 to 1, so the hand can slide between the views. The ember bed lies at (-.115, +.245) of the size. */
export function torchHold(halfW:number,halfH:number,full:number,edge:number,gone:number,coveredBelow=0){
 const small=full*.72,mix=(a:number,b:number,t:number)=>a+(b-a)*t;
 const size=mix(full,small,Math.max(edge,gone));
 // At the edge the rim of the basket just clears the corner; away, even the tip of the flame is below the view.
 const ex=halfW-small*.08+small*.115,ey=-halfH+2*halfH*coveredBelow+small*.02-small*.245;
 const x=mix(halfW-full*.415,ex,Math.max(edge,gone)),y=mix(-halfH+full*.405,ey,edge);
 return {size,x,y:mix(y,-halfH-small*1.15,gone)};
}
/** A weakening flame sputters, rather than abruptly switching between static levels. */
export function torchFlicker(a:TorchAppearance,t:number){
 const low=1-a.fuel,amp=.055+.16*low*low;
 const wave=.58*Math.sin(t*9.1)+.28*Math.sin(t*17.9+1.4)+.14*Math.sin(t*27.3);
 const sputter=.92+.08*Math.sin(t*3.1+Math.sin(t*1.6));
 return {intensity:a.lit?(1+amp*wave)*(1-low*low*(1-sputter)):0,
  width:1+(.05+.08*low)*Math.sin(t*9.4+.8),
  height:1+(.09+.14*low)*wave,
  x:(.018+.016*low)*Math.sin(t*7.7)+.008*Math.sin(t*15.3),
  y:.012*Math.cos(t*10.8)+.008*Math.sin(t*19.4),
  z:.012*Math.sin(t*9.7+.8)};
}
