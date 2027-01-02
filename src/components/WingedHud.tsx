import React from 'react';
import type {WingedSpell} from '../game/winged';
import type {MuscaSnapshot} from './MuscaHud';
const art={vespertilio:new URL('../assets/subterraneum/ui/bestiarium/vespertilio-hud.png',import.meta.url).href,monedula:new URL('../assets/subterraneum/ui/bestiarium/monedula-hud.png',import.meta.url).href};
type Props={spell:WingedSpell;hud:MuscaSnapshot;focus:boolean;echo:number;beak?:'take'|'drop';onBeak:()=>void;onSense:()=>void;onSecond:()=>void;onReturn:()=>void;onSnap:()=>void;onAltitude:(d:number)=>void};
export function WingedHud({spell,hud,focus,echo,beak,onBeak,onSense,onSecond,onReturn,onSnap,onAltitude}:Props){
 const bat=spell==='vespertilio',time=Number.isFinite(hud.left)?Math.max(0,Math.ceil(hud.left))+' s':'∞';
 const pos=(x:number,y:number,w:number,h:number):React.CSSProperties=>({left:x/16.72+'%',top:y/9.41+'%',width:w/16.72+'%',height:h/9.41+'%'});
 const hp=Math.max(0,Math.min(1,hud.hp/Math.max(1,hud.maxHp)));
 return <section className="winged-hud" data-form={spell} aria-label={'Převtělení '+spell} onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <img src={art[spell]} alt="" draggable={false}/>
  <div className="winged-health" style={bat?pos(897,707,239,13):pos(275,38,262,18)}><i style={{width:hp*100+'%'}}/></div>
  <strong className="winged-value" style={bat?pos(916,665,190,32):pos(276,30,262,34)}>{hud.hp}/{hud.maxHp}</strong>
  <strong className="winged-value" style={bat?pos(766,690,84,29):pos(1177,30,263,34)}>{time}</strong>
  {!bat&&<div className="winged-duration" style={pos(1177,38,263,18)}><i style={{width:(Number.isFinite(hud.left)?Math.max(0,Math.min(1,hud.left/30)):1)*100+'%'}}/></div>}
  <button className="winged-hotspot" style={bat?pos(436,790,230,62):pos(475,852,227,59)} onClick={onSense} aria-label={bat?'Ozvěna':'Zaostřit'} aria-pressed={bat?undefined:focus} title={bat?'Ozvěna (F)':'Zaostřit (F)'} disabled={bat&&echo>0.42}/>
  <button className="winged-hotspot" style={bat?pos(720,790,235,62):pos(724,852,233,59)} onClick={onSecond} aria-label={bat?'Zavěsit nebo odpoutat':'Klovnout'} title={bat?'Zavěsit (G)':'Klovnout (R)'} aria-pressed={bat?hud.surface!=='air':undefined}/>
  <button className="winged-hotspot" style={bat?pos(1009,790,232,62):pos(981,852,215,59)} onClick={onReturn} aria-label="Návrat" title="Návrat (Y)"/>
  <strong className="winged-value" style={bat?pos(98,626,190,35):pos(50,717,176,35)}>{bat?'8 polí':focus?'Ostrý střed':'Rozhled'}</strong>
  <strong className="winged-value" style={bat?pos(1381,625,190,35):pos(1447,706,176,35)}>{hud.surface==='air'?hud.altitude.toFixed(1)+' m':bat?'Zavěšen':'Sedí'}</strong>
  <div className="winged-flight-controls">{beak&&<button data-testid="beak" onClick={onBeak}>{beak==='take'?'Vzít do zobáku [R]':'Pustit [R]'}</button>}<button onClick={()=>onAltitude(.25)} disabled={hud.surface!=='air'} aria-label="Výš">↑ Výš</button><button onClick={()=>onAltitude(-.25)} disabled={hud.surface!=='air'} aria-label="Níž">↓ Níž</button>{!bat&&<button onClick={onSnap}> {hud.surface==='air'?'Přistát':'Vzlétnout'}</button>}
   {/* on an upright phone the words painted on the frame are too small to hit */}
   <button className="winged-upright" onClick={onSense} disabled={bat&&echo>0.42}>{bat?'Ozvěna':'Zaostřit'}</button>
   <button className="winged-upright" onClick={onSecond}>{bat?(hud.surface==='air'?'Zavěsit':'Pustit se'):'Zobák'}</button>
   <button className="winged-upright" onClick={onReturn}>Návrat</button></div>
 </section>;
}
