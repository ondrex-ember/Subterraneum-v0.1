import React from 'react';
import {CellaBestiaryHud,type BestiaryAction} from './CellaBestiaryHud';
import type {Tremor} from '../game/araneaSense';
import type {SpiderForm} from '../game/araneaVision';

export type AraneaSnapshot={form:SpiderForm;left:number;hp:number;maxHp:number;heading:string;surface:'floor'|'wall'|'ceiling'|'thread';level:1|2;web:boolean;tremors:Tremor[];cellaTheme?:boolean};
const WHERE={floor:'Podlaha',wall:'Stěna',ceiling:'Strop',thread:'Na vlákně'} as const;
/** A leg tip reaching into the lower left corner; the right one is its mirror. */
const Leg=({side}:{side:'left'|'right'})=>
 <svg className={'aranea-leg '+side} viewBox="0 0 100 80" aria-hidden="true">
  <path d="M-4 84 L22 40 L44 28 L58 46"/><path d="M-6 66 L12 18 L30 8 L40 20"/>
 </svg>;

export function AraneaHud({hud,onReturn,onSnap,onThread,onMorph,onWeb}:{hud:AraneaSnapshot;onReturn:()=>void;onSnap:()=>void;onThread:(d:number)=>void;onMorph:()=>void;onWeb:()=>void}){
 const hanging=hud.surface==='thread';
 const actions:BestiaryAction[]=[];
 if(hanging)actions.push({id:'up',label:'Vytáhnout',keyName:'Space',icon:'↑',run:()=>onThread(1)},{id:'down',label:'Spustit',keyName:'X',icon:'↓',run:()=>onThread(-1)});
 actions.push({id:'snap',label:hud.surface==='floor'?'Povrch':hanging?'Seskočit':'Po vlákně',keyName:'G',icon:'◇',pressed:hud.surface!=='floor',run:onSnap});
 if(hud.level===2&&!hanging)actions.push({id:'morph',label:hud.form==='mother'?'Mládě':'Matka',keyName:'F',icon:'✦',disabled:hud.surface!=='floor',run:onMorph});
 if(hud.form==='mother')actions.push({id:'web',label:'Síť',keyName:'R',icon:'✳',disabled:hud.web,run:onWeb});
 actions.push({id:'return',label:'Návrat',keyName:'Y',icon:'↶',run:onReturn});
 return <>
  <div className="aranea-senses" data-form={hud.form} aria-hidden="true">
   {hud.tremors.map((t,i)=>
    <span key={i} className="aranea-tremor" style={{left:`${50+Math.sin(t.angle)*36}%`,top:`${50-Math.cos(t.angle)*34}%`,
     transform:`translate(-50%,-50%) rotate(${t.angle}rad) scale(${.6+t.near*.6})`,opacity:.35+t.near*.6}}><i/><i/><i/></span>)}
   {hanging&&<div className="aranea-thread"/>}
   {!hud.cellaTheme&&<><Leg side="left"/><Leg side="right"/></>}
  </div>
  {!hud.cellaTheme&&hud.tremors.length>0&&<div className="sr-only" role="status">Chvění {Math.abs(hud.tremors[0].angle)<.55?'vpředu':Math.abs(hud.tremors[0].angle)>2.6?'vzadu':hud.tremors[0].angle>0?'vpravo':'vlevo'}</div>}
  {hud.cellaTheme?<CellaBestiaryHud form={hud.form} left={hud.left} hp={hud.hp} maxHp={hud.maxHp} heading={hud.heading}
   surface={WHERE[hud.surface]} sense={{kind:'tremors',tremors:hud.tremors}}
   reading={hud.form==='mother'?(hud.web?'Použita':'Připravena'):WHERE[hud.surface]} readingLabel={hud.form==='mother'?'Síť':'Povrch'}
   surfaceGlyph={hud.surface==='thread'?'↕':hud.form==='mother'?'✳':hud.surface==='wall'?'▥':hud.surface==='ceiling'?'▔':'▁'} actions={actions}/>:
  <section className="musca-hud aranea-hud" data-form={hud.form} aria-label="Převtělení Aranea" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
   <header><span>✦</span> {hud.form==='mother'?'ARANEA MATER':'ARANEA'} <span className="musca-heading">{hud.heading}</span><strong>{Number.isFinite(hud.left)?`${Math.ceil(hud.left)} s`:'∞'}</strong></header>
   <div className="musca-gauges">
    <div><label>Život {hud.hp}/{hud.maxHp}</label><meter min={0} max={hud.maxHp} value={hud.hp}/></div>
    <div><label>Výdrž převtělení</label><meter min={0} max={30} value={Math.max(0,Math.min(30,hud.left))}/></div>
    <div><label>Povrch</label><b>{WHERE[hud.surface]}</b></div>
   </div>
   <div className="musca-actions">
    {hanging&&<button type="button" onClick={()=>onThread(1)}>↑ Vytáhnout <kbd>Space</kbd></button>}
    {hanging&&<button type="button" onClick={()=>onThread(-1)}>↓ Spustit <kbd>X</kbd></button>}
    <button type="button" aria-pressed={hud.surface!=='floor'} onClick={onSnap}>{hud.surface==='floor'?'Povrch':hanging?'Seskočit':'Po vlákně'} <kbd>G</kbd></button>
    {hud.level===2&&!hanging&&<button type="button" disabled={hud.surface!=='floor'} onClick={onMorph}>{hud.form==='mother'?'Mládě':'Matka'} <kbd>F</kbd></button>}
    {hud.form==='mother'&&<button type="button" disabled={hud.web} onClick={onWeb}>Síť <kbd>R</kbd></button>}
    <button type="button" onClick={onReturn}>Návrat <kbd>Y</kbd></button>
   </div>
  </section>}
 </>;
}
