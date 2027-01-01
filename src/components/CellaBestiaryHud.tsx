import React from 'react';
import {MUSCA_SECONDS} from '../game/musca';
import type {Tremor} from '../game/araneaSense';

const ART = {
 musca: new URL('../assets/subterraneum/ui/bestiarium/musca.webp',import.meta.url).href,
 young: new URL('../assets/subterraneum/ui/bestiarium/aranea.webp',import.meta.url).href,
 mother: new URL('../assets/subterraneum/ui/bestiarium/aranea-mater.webp',import.meta.url).href,
 hourglass: new URL('../assets/subterraneum/ui/bestiarium/hourglass.webp',import.meta.url).href,
};
const NAMES={musca:'MUSCA CAVERNALIS',young:'ARANEA',mother:'ARANEA MATER'} as const;
const DIRECTION={S:'Sever',V:'Východ',J:'Jih',Z:'Západ'} as Record<string,string>;
const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
export type BestiaryAction={id:string;label:string;keyName:string;icon:string;run:()=>void;disabled?:boolean;pressed?:boolean};
type Sense={kind:'motion';warning?:string}|{kind:'tremors';tremors:Tremor[]};
type Props={
 form:keyof typeof NAMES;left:number;hp:number;maxHp:number;heading:string;
 surface:string;sense:Sense;reading:string;readingLabel:string;surfaceGlyph:string;
 actions:BestiaryAction[];
};
function direction(angle:number){
 return Math.abs(angle)<.55?'vpředu':Math.abs(angle)>2.6?'vzadu':angle>0?'vpravo':'vlevo';
}
function SenseDial({sense}:{sense:Sense}){
 const tremor=sense.kind==='tremors'?sense.tremors[0]:undefined;
 const signal=sense.kind==='motion'?sense.warning:tremor?direction(tremor.angle):undefined;
 const angle=sense.kind==='motion'?(signal==='vzadu'?Math.PI:signal==='vpravo'?Math.PI/2:signal==='vlevo'?-Math.PI/2:0):(tremor?.angle??0);
 return <div className="cb-medallion cb-sense" data-signal={signal?'true':'false'}>
  <div className="cb-sense-face" aria-hidden="true">
   <div className="cb-sense-ring"/>
   <span className="cb-sense-pole cb-north"/><span className="cb-sense-pole cb-east"/>
   <span className="cb-sense-pole cb-south"/><span className="cb-sense-pole cb-west"/>
   {signal&&<span className="cb-sense-needle" style={{transform:`rotate(${angle}rad)`,opacity:tremor ? .45+clamp01(tremor.near)*.55 : 1}}/>}
   <span className="cb-sense-core"/>
  </div>
  <span className="cb-dial-name">{sense.kind==='motion'?'Pohyb':'Chvění'}</span>
  <strong role="status">{signal??'Klid'}</strong>
 </div>;
}

/** All game values and callbacks come from the existing animal controllers. */
export function CellaBestiaryHud({form,left,hp,maxHp,heading,surface,sense,reading,readingLabel,surfaceGlyph,actions}:Props){
 const life=clamp01(hp/Math.max(1,maxHp));
 /** An endless flight (the Admin Cella) has no clock to show. */
 const endless=!Number.isFinite(left);
 const time=clamp01(left/MUSCA_SECONDS);
 return <section className="cella-bestiary-hud" data-testid="cella-bestiary-hud" data-form={form} aria-label={`Převtělení ${NAMES[form]}`}>
  <div className="cb-arch" aria-hidden="true"/>
  <div className="cb-compass" aria-label={`Směr: ${DIRECTION[heading]??heading}`}><span aria-hidden="true">◆</span> {heading} <span aria-hidden="true">◆</span></div>
  <div className="cb-layout">
   <SenseDial sense={sense}/>
   <div className="cb-centre">
    <div className="cb-identity">
     <img className="cb-crest" src={ART[form]} alt="" draggable="false"/>
     <div className="cb-vitals">
      <div className="cb-timer" data-low={left<=5?'true':'false'} style={{'--remaining':`${time*360}deg`} as React.CSSProperties} aria-label={endless?'Bez časového limitu':`Zbývá ${Math.max(0,Math.ceil(left))} sekund`}>
       <img src={ART.hourglass} alt="" draggable="false"/>
       <strong>{endless?'∞':`${Math.max(0,Math.ceil(left))} s`}</strong>
      </div>
      <div className="cb-health">
       <div><span aria-hidden="true">♥</span> <span>Život</span> <strong>{hp}/{maxHp}</strong></div>
       <div className="cb-health-track" role="meter" aria-label="Život" aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={Math.max(0,Math.min(maxHp,hp))}><i style={{width:`${life*100}%`}}/></div>
      </div>
     </div>
    </div>
    <div className="cb-name">{NAMES[form]}</div>
    <div className="cb-actions" onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onPointerCancel={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
     {actions.map(a=><button type="button" key={a.id} data-action={a.id} aria-pressed={a.pressed} disabled={a.disabled} onClick={e=>{e.currentTarget.blur();a.run();}}>
      <span className="cb-action-icon" aria-hidden="true">{a.icon}</span><span>{a.label}</span><kbd>{a.keyName}</kbd>
     </button>)}
    </div>
   </div>
   <div className="cb-medallion cb-surface">
    <span className="cb-surface-glyph" aria-hidden="true">{surfaceGlyph}</span>
    <span className="cb-dial-name">{readingLabel}</span>
    <strong>{reading}</strong>
    {surface!==reading&&<span className="cb-surface-label">{surface}</span>}
   </div>
  </div>
 </section>;
}
