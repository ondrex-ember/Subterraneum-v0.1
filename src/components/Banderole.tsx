import {forwardRef,useId,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {banderoleShape,type Pt,type Sliver} from './banderoleShape';
import type {Speech} from '../game/speech';

/** One thing said, as the picture gets it; `id` tells two sayings of the same words apart, `at` is when (ms). */
export type HeardSpeech=Speech&{id:number;at:number};
/** How long after the knock the man answers, and how long his words hang there, seconds. */
export const SPEECH_DELAY=.7,SPEECH_SECONDS=3.8,SPEECH_FADE=.6;

const points=(list:readonly Pt[])=>list.map(p=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
const EDGE='#4a3218',RUBRIC='#9a2414';
/** The written side of the skin turning from the light, then its other side. */
const blend=(from:number[],to:number[],k:number)=>`rgb(${from.map((v,i)=>Math.round(v+(to[i]-v)*k)).join(',')})`;
const skin=(face:number)=>face>=0?blend([156,126,76],[233,214,166],face):blend([190,160,106],[112,84,46],-face);

const Coil=({slivers}:{slivers:Sliver[]})=><>{slivers.map((s,i)=><g key={i}>
  <polygon points={points([s.a0,s.a1,s.b1,s.b0])} fill={skin(s.face)} stroke={skin(s.face)} strokeWidth=".8"/>
  <path d={`M${points([s.a0])}L${points([s.a1])}M${points([s.b0])}L${points([s.b1])}`} stroke={EDGE} strokeWidth="1.3" strokeLinecap="round" fill="none"/>
</g>)}</>;

/** Words said aloud, on a painted scroll. `unseen` is the duller one of a voice out of the dark. */
export const Banderole=forwardRef<HTMLDivElement,{text:string;mirrored:boolean;unseen:boolean}>(({text,mirrored,unseen},ref)=>{
  const id=useId().replace(/:/g,''),probe=useRef<SVGTextElement>(null);
  const [wide,setWide]=useState(()=>text.length*10);
  useLayoutEffect(()=>{
    let live=true;
    const measure=()=>{const w=probe.current?.getComputedTextLength();if(live&&w)setWide(w);};
    measure();
    void document.fonts?.ready.then(measure);
    return ()=>{live=false;};
  },[text]);
  const shape=useMemo(()=>banderoleShape(wide,mirrored),[wide,mirrored]);
  const {start,mark}=shape;
  return <div ref={ref} className="subterra-banderole" data-testid="banderole" data-unseen={unseen?'1':'0'} role="status" aria-label={text}
    data-tail-x={shape.tail.x/shape.width} data-tail-y={shape.tail.y/shape.height} style={{width:`min(${shape.width.toFixed(0)}px, calc(100% - 8px))`}}>
    <div className="subterra-banderole-unroll" data-mirrored={mirrored?'1':'0'}>
      <svg viewBox={`0 0 ${shape.width.toFixed(1)} ${shape.height.toFixed(1)}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f4e6bd"/><stop offset=".6" stopColor="#e9d6a6"/><stop offset="1" stopColor="#ceb27c"/>
          </linearGradient>
          <path id={`${id}-line`} d={`M${points(shape.spine).replace(/ /g,' L')}`}/>
        </defs>
        <Coil slivers={shape.behind}/>
        <polygon points={points([...shape.top,...[...shape.bottom].reverse()])} fill={`url(#${id}-skin)`}/>
        <polyline points={points(shape.top)} fill="none" stroke={EDGE} strokeWidth="1.4"/>
        <polyline points={points(shape.bottom)} fill="none" stroke={EDGE} strokeWidth="1.4"/>
        <Coil slivers={shape.before}/>
        <text ref={probe} className="subterra-banderole-words" visibility="hidden">{text}</text>
        <text className="subterra-banderole-words" dy="6.5">
          <textPath href={`#${id}-line`} startOffset={start}><tspan fill={RUBRIC}>{text.slice(0,1)}</tspan>{text.slice(1)}</textPath>
        </text>
        <path d={`M${mark.x} ${mark.y+3}c3 -7 11 -6 10 0c-1 5 -8 5 -7 1c1 -2 3 -1 3 0m4 3c2 2 5 2 7 -1`} fill="none" stroke={RUBRIC} strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      {unseen&&<small className="subterra-banderole-dark">ze tmy</small>}
    </div>
  </div>;
});
Banderole.displayName='Banderole';

/** Sets the scroll's low end over the speaker's head (0..1 of the view), or at the top of the view when there is no
 * head to set it over: the voice is unseen, or the speaker is outside the picture. */
export function placeBanderole(box:HTMLElement,head:{x:number;y:number}|null,width:number,height:number,below=0):void{
  const w=box.offsetWidth,h=box.offsetHeight,ribbon=(box.firstElementChild as HTMLElement|null)?.offsetHeight??h;
  const over=head&&head.x>=0&&head.x<=1&&head.y<=1;
  const x=over?head.x*width-Number(box.dataset.tailX)*w:(width-w)/2;
  const y=over?head.y*height-Number(box.dataset.tailY)*ribbon-4:10;
  box.style.transform=`translate(${Math.round(Math.max(4,Math.min(width-w-4,x)))}px, ${Math.round(Math.max(4,Math.min(height*(1-below)-h-4,y)))}px)`;
}
