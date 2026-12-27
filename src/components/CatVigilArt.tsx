import React from 'react';
import type {CatLevel} from '../game/catBond';

/** Four memories and the hearth, 640 × 300, drawn as cut-outs in front of one small light. */
const INK='#0a0806',AMBER='#e39a3b';
const Eyes=({x,y,s=1,gap=11}:{x:number;y:number;s?:number;gap?:number})=><g className="vigil-eyes" fill="#ffc257"><ellipse cx={x-gap*s/2} cy={y} rx={2.7*s} ry={2.1*s}/><ellipse cx={x+gap*s/2} cy={y} rx={2.7*s} ry={2.1*s}/></g>;
/** Felis sitting, 64 × 84, the middle of her base at x,y. */
const Cat=({x,y,s=1,flip=false,opacity=1,eyes=true,fill=INK}:{x:number;y:number;s?:number;flip?:boolean;opacity?:number;eyes?:boolean;fill?:string})=><g transform={`translate(${x} ${y}) scale(${flip?-s:s} ${s}) translate(-30 -82)`} opacity={opacity}>
 <path fill={fill} d="M12 82C3 79 2 66 8 56c4-8 6-14 7-22-4-4-5-12-2-17L12 4l8 8c4-1.6 8-1.6 11 0l7-8v14c3 6 1 13-4 16 4 10 12 18 13 30 .5 6 0 13-1 18z"/>
 <path fill={fill} d="M43 82c15 3 23-6 17-17-2-4 2-7 5-3 10 14-1 28-22 26z"/>
 {eyes&&<Eyes x={25.5} y={23}/>}
</g>;
const Glow=({id,x,y,r,color=AMBER,a=.8}:{id:string;x:number;y:number;r:number;color?:string;a?:number})=><><radialGradient id={id}><stop offset="0" stopColor={color} stopOpacity={a}/><stop offset=".45" stopColor={color} stopOpacity={a*.28}/><stop offset="1" stopColor={color} stopOpacity="0"/></radialGradient><circle className="vigil-glow" cx={x} cy={y} r={r} fill={`url(#${id})`}/></>;
const spruce=(x:number,base:number,h:number,w:number)=>{
 const n=7;let l='',r='';
 for(let i=0;i<n;i++){const y0=base-h+h*.94*i/n,y1=base-h+h*.94*(i+1.35)/n,k=w*(.25+.75*(i+1)/n)/2;l+=`L${x-k*.42} ${y0+4}L${x-k} ${y1}`;r=`L${x+k} ${y1}L${x+k*.42} ${y0+4}`+r;}
 return `M${x} ${base-h-10}${l}L${x-w*.05} ${base-h*.07}L${x-w*.05} ${base}L${x+w*.05} ${base}L${x+w*.05} ${base-h*.07}${r}Z`;
};

const Hearth=()=><>
 <rect width="640" height="300" fill="#120c08"/><Glow id="vh" x={320} y={214} r={250} a={.62}/>
 <path fill="#2a1c12" d="M180 300V96q140-92 280 0v204h-50V130q-90-52-180 0v170z"/><path fill="#3b2819" d="M170 96q150-104 300 0l-8 14q-142-92-284 0z"/>
 {[[250,262,-6],[292,268,4],[338,262,-3],[372,268,7]].map(([x,y,a],i)=><rect key={i} x={x-36} y={y} width="74" height="12" rx="5" fill="#1c110a" transform={`rotate(${a} ${x} ${y})`}/>)}
 <g className="vigil-fire"><path fill="#b5481d" d="M262 264c-10-40 22-44 20-84 24 18 16 34 26 46 4-20 2-44 22-70-2 34 22 40 20 66 8-6 10-14 10-22 18 26 14 50 8 64z"/><path fill="#f0a63c" d="M288 264c-4-22 14-28 16-48 12 12 8 22 14 28 4-10 4-22 12-32 0 18 14 26 10 52z"/><path fill="#ffe2a0" d="M306 264c-2-12 8-16 10-26 10 10 10 16 8 26z"/></g>
 <Cat x={500} y={284} s={1.05} flip/><path fill="#d8c39a" d="M118 214l74-14 10 44-74 14z"/><path stroke="#6b4a2c" strokeWidth="2" d="M130 222l52-10M132 230l56-10M134 238l44-8" fill="none"/>
</>;
const Forest=()=><>
 <linearGradient id="vf" x2="0" y2="1"><stop stopColor="#0b1220"/><stop offset=".7" stopColor="#1c2836"/><stop offset="1" stopColor="#19212a"/></linearGradient><rect width="640" height="300" fill="url(#vf)"/>
 {[[60,38],[132,70],[204,26],[286,52],[352,30],[420,64],[508,34],[586,56],[238,92],[470,96]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%3?.9:1.5} fill="#c9d6e6" opacity=".7"/>)}
 <path fill="#141d28" d="M0 190q110-58 220-26t210-22 210 30v128H0z"/>
 <g fill="#101820">{[[30,226,120,56],[96,232,140,62],[250,222,124,54],[330,232,150,66],[600,230,146,64],[538,222,120,54]].map((t,i)=><path key={i} d={spruce(t[0],t[1],t[2],t[3])}/>)}</g>
 <path fill="#0b0f13" d="M0 236q150-22 330-4t310-10v78H0z"/><Glow id="ve" x={452} y={226} r={118} color="#e8812e" a={.95}/>
 <g fill={INK}><path d={spruce(178,262,232,104)}/><path d={spruce(560,270,262,120)}/><path d="M486 300q6-40-4-86-6-60 2-214h40q-10 130-2 206 4 50 24 94z"/><path d="M0 262q200-22 640 4v34H0z"/></g>
 <Cat x={452} y={266} s={.62}/>
 <g fill={INK}><path d="M286 268l6-54q-6-10 0-20 4-10 14-10t14 10q5 11-1 20l12 24-8 6 4 24h-10l-3-20-8 20z"/><path d="M334 268l-6-92 4-1 8 93z"/></g><path stroke="#e8812e" strokeWidth="1.6" opacity=".7" fill="none" d="M320 198q3 8-1 16l11 22"/>
</>;
const Tunnel=()=><>
 <rect width="640" height="300" fill="#0c0907"/>
 {[['#2b1d13','M40 300L70 90 170 22 300-6 452 8 566 70 606 300z'],['#20150e','M128 300l22-170 82-62 98-18 108 16 72 60 26 174z'],['#170f0a','M212 288l12-120 54-44 52-10 60 12 38 42 14 120z'],['#0d0907','M276 268l6-76 30-24 26-4 30 8 18 24 6 72z']].map(([c,d])=><path key={d} fill={c} d={d}/>)}
 <g stroke="#3d2a1b" strokeWidth="3" fill="none" opacity=".8"><path d="M96 128l46 20M140 76l34 32M250 40l10 34M400 40l-6 34M520 92l-38 28M560 170l-46 10M84 210l48 2M236 168l24 12M390 150l-16 18"/></g>
 <path fill="#2f2014" d="M106 300V104l12-4v200zM520 300V104l-12-4v200zM100 108l426-10v12l-426 10z"/>
 <Glow id="vl" x={214} y={250} r={190} a={.75}/><path fill="#ffd588" d="M206 246h16v18h-16z"/><path fill="none" stroke={INK} strokeWidth="3" d="M204 244h20v22h-20zM207 244q7-14 14 0"/>
 <Cat x={334} y={262} s={.52}/>
 <g fill={INK}><path d="M430 300l4-66q-12-14-6-32 6-14 22-14 18 2 20 18 0 12-6 18l20 26-10 8 8 42z"/><path d="M438 226l-52-34 5-8 54 32z"/><path d="M398 200l-40-44 6-5 42 43z"/><path d="M340 176q16-28 44-34l2 6q-24 10-38 32z"/></g>
</>;
const Plague=()=><>
 <linearGradient id="vp" x2="0" y2="1"><stop stopColor="#182130"/><stop offset="1" stopColor="#2a3340"/></linearGradient><rect width="640" height="300" fill="url(#vp)"/>
 <path fill="#1b1e24" d="M96 300V40h448v260z"/><g fill="none" stroke="#262b33" strokeWidth="2">{[70,104,138,172,206,240].map((y,i)=><path key={y} d={`M96 ${y}h448`+Array.from({length:7},(_,k)=>`M${130+k*66+(i%2)*33} ${y}v34`).join('')}/>)}</g>
 <path fill="#0f1115" d="M226 284V142q94-92 188 0v142z"/><path fill="#33241a" d="M238 284V148q82-78 164 0v136z"/><path stroke="#1b120c" strokeWidth="3" fill="none" d="M279 284V120M320 284V108M361 284V120"/>
 <path fill="#5a4029" d="M206 196l228-18v20l-228 18z"/><path fill="#5a4029" d="M206 244l228 12v-20l-228-12z"/><g fill="#0c0d10"><circle cx="222" cy="204" r="4"/><circle cx="420" cy="188" r="4"/><circle cx="222" cy="234" r="4"/><circle cx="420" cy="246" r="4"/></g>
 <path fill="none" stroke="#8c2f24" strokeWidth="7" strokeLinecap="round" d="M320 126v34M305 140h30" opacity=".85"/>
 <Glow id="vw" x={478} y={120} r={74} a={.7}/><path fill="#c8812f" d="M464 144v-32q14-20 28 0v32z"/><path stroke="#1b1e24" strokeWidth="3" d="M478 100v44M464 122h28"/>
 <path fill="#c9d3dd" d="M0 288q160-14 320-6t320-4v22H0z"/><path fill="#c9d3dd" d="M96 40q220-14 448 0v7q-224-10-448 0z"/>
 {Array.from({length:34},(_,i)=><circle key={i} className="vigil-snow" style={{animationDelay:`${-(i*.37)%6}s`}} cx={(i*97+31)%640} cy={(i*53)%280} r={i%4?1.4:2.2} fill="#dfe7ee" opacity=".65"/>)}
 <clipPath id="vd"><path d="M320 0h320v300H320z"/></clipPath><Cat x={318} y={288} s={1.1} fill="#d7e2ec" opacity={.2}/><g clipPath="url(#vd)"><Cat x={318} y={288} s={1.1} eyes={false} opacity={.75}/></g><Eyes x={313} y={223} s={1.1}/>
</>;
const Walled=()=><>
 <rect width="640" height="300" fill="#15100b"/><Glow id="vc" x={320} y={196} r={240} a={.7}/>
 <g fill="#2c2117" stroke="#120d09" strokeWidth="3">{Array.from({length:6},(_,r)=>Array.from({length:9},(_,c)=>{const x=c*78-(r%2)*39,y=60+r*42;return x+78>212&&x<428&&y>74&&!(r>4)?null:<rect key={r+'-'+c} x={x} y={y} width="78" height="42" rx="3"/>;}))}</g>
 <path fill="#0b0806" d="M218 270V136q102-66 204 0v134z" opacity=".82"/><Glow id="vn" x={320} y={214} r={120} a={.75}/>
 <g><path fill="#4a2f1b" d="M258 206h124v62H258z"/><path fill="#5d3c22" d="M258 206q0-26 14-26h96q14 0 14 26z"/><path fill="#1d120a" d="M258 204h124v6H258zM276 180h7v88h-7zM357 180h7v88h-7z"/><rect x="311" y="203" width="18" height="20" rx="2" fill="#c08a3a"/></g>
 {[[272,162,26,18,'#6e2a1f'],[299,158,18,22,'#37503f'],[318,164,30,16,'#7a5a2c'],[349,160,16,20,'#2e3e55']].map(([x,y,w,h,c],i)=><rect key={i} x={x} y={y} width={w} height={h} fill={c as string} stroke="#120d09" strokeWidth="2"/>)}
 <g fill="#3a2b1d" stroke="#120d09" strokeWidth="3"><rect x="212" y="246" width="72" height="30" rx="3"/><rect x="284" y="250" width="70" height="28" rx="3"/><rect x="212" y="216" width="50" height="30" rx="3"/></g>
 <path fill="#2a1c10" d="M0 40h640v22H0z"/><Cat x={512} y={44} s={.5}/>
 <g fill={INK}><path d="M92 300l10-92q-14-18-6-40 10-20 32-18 22 4 22 26 0 14-8 22l24 32 40-16 5 10-46 28-14-12 6 60z"/><path d="M196 222l26-6 6 10-24 10z"/></g><path fill="none" stroke={AMBER} strokeWidth="2" opacity=".6" d="M150 180q0 12-8 20l24 31 36-14"/>
 <g fill="none" stroke="#c9a254" strokeWidth="3"><circle cx="150" cy="262" r="7"/><path d="M150 269v20M150 280h6M150 287h7"/></g>
</>;
const ART:Record<CatLevel,React.FC>={1:Hearth,2:Forest,3:Tunnel,4:Plague,5:Walled};
export const VigilArt=({level,label}:{level:CatLevel;label:string})=>{const Art=ART[level];return <svg className="vigil-art" viewBox="0 0 640 300" role="img" aria-label={label}><Art/></svg>;};
