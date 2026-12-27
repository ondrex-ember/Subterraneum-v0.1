import React from 'react';
import {SILVA_PATH_WIDTH,SILVA_PATH_CURVE} from '../game/silvaTrails';
import {SILVA_ASSETS,SILVA_DENSITIES,SILVA_GROUNDS,silvaAsset,DEFAULT_SILVA,type SilvaTile,type SilvaDensity} from '../game/silvaData';
import type {DungeonTile} from '../game/types';
import type {SilvaBrush} from './silvaBrush';
const input='w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1.5 text-xs text-[#e8dcc4]';
const button='border border-[#8fa56b]/40 bg-[#262b1d] px-2 py-1.5 text-[11px] text-[#e1e4ce] hover:border-[#adbb7a]';
export const DENSITY_LABELS:Record<SilvaDensity,string>={clearing:'Mýtina / stezka',sparse:'Řídký porost',dense:'Hustý porost'};
function AssetOptions(){return <><option value="">Bez modelu</option>{SILVA_ASSETS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</>;}
export function SilvaBrushPanel({brush,onBrush,onGo,onAppend,hasForest,canAppendArboretum=false,onArboretum}:{brush:SilvaBrush|null;onBrush:(b:SilvaBrush)=>void;onGo:()=>void;onAppend:()=>void;hasForest:boolean;canAppendArboretum?:boolean;onArboretum?:()=>void}){
 const [width,setWidth]=React.useState(SILVA_PATH_WIDTH),[curve,setCurve]=React.useState(SILVA_PATH_CURVE),[bank,setBank]=React.useState(.85);
 const [density,setDensity]=React.useState<SilvaDensity>('sparse'),[asset,setAsset]=React.useState('birch_tall'),[blocking,setBlocking]=React.useState(true);
 return <section className="space-y-2 border border-[#8fa56b]/40 bg-[#1a2017] p-2" data-testid="silva-palette">
   <div className="font-display font-semibold text-[#d9e3b4]">SILVA · lesní stavebnice</div>
   <button className={button+' w-full'} onClick={hasForest?onGo:onAppend}>{hasForest?'Kamera k lesní stezce':'Připojit ukázkový les a arboretum'}</button>
   {canAppendArboretum&&<button className={button+' w-full'} onClick={onAppend}>Připojit arboretum</button>}
   {onArboretum&&<button className={button+' w-full'} onClick={onArboretum}>Kamera k arboretu</button>}
   <label className="block text-[11px] text-[#aeb69a]">Hustota porostu<select value={density} className={input} onChange={e=>{const d=e.target.value as SilvaDensity;setDensity(d);if(brush?.type==='ground')onBrush({...brush,density:d});}}>{SILVA_DENSITIES.map(d=><option key={d} value={d}>{DENSITY_LABELS[d]}</option>)}</select></label>
   <div className="grid grid-cols-2 gap-1">{SILVA_GROUNDS.map(g=><button key={g.id} type="button" className={button+(brush?.type==='ground'&&brush.ground===g.id?' ring-1 ring-[#e0d39a]':'')} onClick={()=>onBrush({type:'ground',ground:g.id,density,...(g.id==='path'?{pathWidth:width,pathCurve:curve}: {})})}><span className="inline-block mr-1 h-3 w-3 border border-black/40" style={{background:g.color}}/>{g.label}</button>)}</div>
   <div className="space-y-1 border-t border-[#8fa56b]/30 pt-2">
   <b className="text-[11px] text-[#d9e3b4]">Tvar lesní stezky</b>
   <label className="block text-[11px]">Šířka: {width.toFixed(2)} m<input aria-label="Šířka štětce stezky" className="w-full accent-[#92a36b]" type="range" min="1" max="2.7" step=".05" value={width} onChange={e=>{const v=+e.target.value;setWidth(v);onBrush({type:'ground',ground:'path',density:'clearing',pathWidth:v,pathCurve:curve});}}/></label>
   <label className="block text-[11px]">Zákrut: {curve.toFixed(2)} m<input aria-label="Zákrut štětce stezky" className="w-full accent-[#92a36b]" type="range" min="-.65" max=".65" step=".05" value={curve} onChange={e=>{const v=+e.target.value;setCurve(v);onBrush({type:'ground',ground:'path',density:'clearing',pathWidth:width,pathCurve:v});}}/></label>
   <label className="block text-[11px]">Výška břehu: {bank.toFixed(2)} m<input aria-label="Výška štětce břehu" className="w-full accent-[#92a36b]" type="range" min="0" max="1.6" step=".05" value={bank} onChange={e=>{const v=+e.target.value;setBank(v);if(brush?.type==='bank')onBrush({type:'bank',bank:v});}}/></label>
   <button className={button+' w-full'+(brush?.type==='bank'?' ring-1 ring-[#e0d39a]':'')} onClick={()=>onBrush({type:'bank',bank})}>Vytvarovat lesní břeh</button>
   <p className="text-[10px] text-[#9fa88c]">Stezky na průchozích polích se samy napojí. Břeh je vizuální, střed průchozích polí zůstává rovný.</p>
   </div>
   <label className="block text-[11px] text-[#aeb69a]">3D model ({SILVA_ASSETS.length})<select value={asset} className={input} onChange={e=>{if(!e.target.value)return;setAsset(e.target.value);setBlocking(silvaAsset(e.target.value)?.blocking??false);}}><AssetOptions/></select></label>
   <label className="flex items-center gap-1 text-[11px]"><input type="checkbox" checked={blocking} onChange={e=>setBlocking(e.target.checked)}/> Blokovat pohyb</label>
   <button className={button+' w-full'+(brush?.type==='asset'?' ring-1 ring-[#e0d39a]':'')} onClick={()=>onBrush({type:'asset',asset,blocking})}>Umístit model</button>
   <button className={button+' w-full'+(brush?.type==='erase'?' ring-1 ring-[#e0d39a]':'')} onClick={()=>onBrush({type:'erase'})}>Odstranit model (ponechat terén)</button>
   <p className="text-[10px] text-[#9fa88c]">Štětec, obdélník a výplň. Natočení, měřítko a kolizi doladíš v inspektoru.</p>
 </section>;
}
export function SilvaInspector({tile,onChange}:{tile:DungeonTile;onChange:(updater:(t:DungeonTile)=>DungeonTile)=>void}){
 if(!['floor','wall','bush_wall'].includes(tile.kind)||tile.portal||tile.note||tile.loot||tile.facility||tile.wallFacility)return null;
 const s=tile.silva;
 const patch=(p:Partial<SilvaTile>)=>onChange(t=>({...t,silva:{...(t.silva??DEFAULT_SILVA),...p}}));
 return <section className="space-y-2 border-t border-[#8fa56b]/30 pt-3" data-testid="silva-inspector">
   <div className="flex items-center justify-between"><b className="text-[#d9e3b4]">SILVA</b><label className="flex items-center gap-1"><input type="checkbox" checked={!!s} onChange={e=>{const checked=e.target.checked;onChange(t=>{if(checked)return {...t,silva:{...DEFAULT_SILVA}};const {silva,...rest}=t;return rest;});}}/> Lesní pole</label></div>
   {s&&<>
     <label className="block text-[11px]">Povrch<select className={input} value={s.ground} onChange={e=>patch({ground:e.target.value as SilvaTile['ground']})}>{SILVA_GROUNDS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
     <label className="block text-[11px]">Hustota<select className={input} value={s.density} onChange={e=>patch({density:e.target.value as SilvaDensity})}>{SILVA_DENSITIES.map(d=><option key={d} value={d}>{DENSITY_LABELS[d]}</option>)}</select></label>
     {s.ground==='path'&&<>
      <label className="block text-[11px]">Šířka stezky: {(s.pathWidth??SILVA_PATH_WIDTH).toFixed(2)} m<input data-testid="silva-path-width" className="w-full accent-[#92a36b]" type="range" min="1" max="2.7" step=".05" value={s.pathWidth??SILVA_PATH_WIDTH} onChange={e=>patch({pathWidth:+e.target.value})}/></label>
      <label className="block text-[11px]">Zákrut: {(s.pathCurve??SILVA_PATH_CURVE).toFixed(2)} m<input data-testid="silva-path-curve" className="w-full accent-[#92a36b]" type="range" min="-.65" max=".65" step=".05" value={s.pathCurve??SILVA_PATH_CURVE} onChange={e=>patch({pathCurve:+e.target.value})}/></label>
     </>}
     <label className="block text-[11px]">Břeh: {(s.bank??(tile.kind==='floor'?.37:.8)).toFixed(2)} m<input data-testid="silva-bank" className="w-full accent-[#92a36b]" type="range" min="0" max="1.6" step=".05" value={s.bank??(tile.kind==='floor'?.37:.8)} onChange={e=>patch({bank:+e.target.value})}/></label>
     <label className="block text-[11px]">Model<select className={input} value={s.asset??''} onChange={e=>patch({asset:e.target.value||undefined})}><AssetOptions/></select></label>
     <label className="flex gap-2 items-center"><input type="checkbox" checked={tile.kind!=='floor'} onChange={e=>{const checked=e.target.checked;onChange(t=>({...t,kind:checked?'bush_wall':'floor'}));}}/> Blokovat pohyb (celé pole)</label>
     <label className="block text-[11px]">Velikost {s.scale??1}×<input className="w-full accent-[#92a36b]" type="range" min=".5" max="1.5" step=".05" value={s.scale??1} onChange={e=>patch({scale:+e.target.value})}/></label>
     <label className="block text-[11px]">Natočení {s.rotation??0}°<input className="w-full accent-[#92a36b]" type="range" min="0" max="360" step="5" value={s.rotation??0} onChange={e=>patch({rotation:+e.target.value})}/></label>
     <label className="block text-[11px]">Varianta tvaru / seed<input className={input} type="number" min="0" max="65535" value={s.seed??0} onChange={e=>patch({seed:Math.min(65535,Math.max(0,Math.round(+e.target.value||0)))})}/></label>
   </>}
 </section>;
}
