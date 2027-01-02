/** Sounds written for the game in code instead of recorded. The sample bank turns them into Web Audio buffers when first
 * asked for, and from then on they are played like any recording: same buses, same rooms. Each is a pure function of the
 * sampling rate, so it comes out the same every time. */
export type Synth=(sampleRate:number)=>Float32Array;

/** Frequency (Hz), decay (s) and loudness of what rings in an oak tread and in the hollow under the stair. */
const OAK:readonly (readonly [number,number,number])[]=[
 [112,.070,.62],[184,.055,.46],[318,.036,.34],[508,.022,.24],[870,.011,.13],
];
interface OakStep{
 seed:number;
 /** How far the tread is tuned from the common one. */
 tune:number;
 /** Seconds from the heel to the toe. */
 toe:number;
 /** Loudness of the creak of a loose tread; none creaks at 0. */
 creak:number;
}
function oakStep(sampleRate:number,{seed,tune,toe,creak}:OakStep):Float32Array{
 const out=new Float32Array(Math.round(sampleRate*.42));
 let state=seed>>>0;
 const noise=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2147483648-1;};
 // the leather meets the wood: a short dull knock, then the tread and the stair ring on
 const strike=(at:number,force:number,pitch:number)=>{
  const from=Math.round(at*sampleRate),keep=Math.exp(-2*Math.PI*1900/sampleRate);
  let low=0;
  for(let i=from;i<out.length;i++){
   const t=(i-from)/sampleRate,rise=1-Math.exp(-t/.0016);
   low=low*keep+noise()*(1-keep);
   let v=low*Math.exp(-t/.007)*1.5;
   for(const [hz,tau,level] of OAK)v+=Math.sin(2*Math.PI*hz*tune*pitch*t)*Math.exp(-t/tau)*level;
   out[i]+=v*rise*force;
  }
 };
 strike(.004,1,1);
 strike(.004+toe,.42,1.07);
 if(creak){
  // wood dragging on its peg: catches and lets go, faster and then slower
  const from=Math.round((toe+.05)*sampleRate),length=Math.round(.17*sampleRate);
  let phase=0,since=1;
  for(let i=0;i<length&&from+i<out.length;i++){
   const u=i/length;
   phase+=(64+58*Math.sin(Math.PI*u))/sampleRate;since+=1/sampleRate;
   if(phase>=1){phase-=1;since=0;}
   out[from+i]+=Math.sin(2*Math.PI*690*tune*since)*Math.exp(-since/.0035)*Math.sin(Math.PI*u)*creak;
  }
 }
 const peak=out.reduce((most,v)=>Math.max(most,Math.abs(v)),0),fade=Math.round(.04*sampleRate);
 for(let i=0;i<out.length;i++)out[i]*=.7/peak*Math.min(1,(out.length-1-i)/fade);
 return out;
}

export const SYNTH_CLIPS:Readonly<Record<string,Synth>>={
 // a step on an oak stair; one tread of the four creaks
 'step-oak-1':rate=>oakStep(rate,{seed:1361,tune:1,toe:.082,creak:0}),
 'step-oak-2':rate=>oakStep(rate,{seed:4027,tune:.94,toe:.071,creak:0}),
 'step-oak-3':rate=>oakStep(rate,{seed:2753,tune:1.03,toe:.094,creak:.34}),
 'step-oak-4':rate=>oakStep(rate,{seed:5381,tune:.97,toe:.077,creak:0}),
 // small and hollow, as the cover comes off the model of the abbey
 'model-lid':rate=>oakStep(rate,{seed:7919,tune:2.15,toe:.15,creak:.28}),
};
