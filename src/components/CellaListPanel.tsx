/** The Admin Cella's list of what the Cella has (docs/CELLA-FUNKCE.md): what the public is to see, shown at once in the room
 * behind, and the file content that makes it so. The public game changes only by a commit of that file. */
import {useState} from 'react';
import {CELLA_FEATURES,CELLA_FEATURE_IDS,CELLA_GROUPS,PUBLIC_CELLA,cellaListText,type CellaFeatureId} from '../game/cellaFeatures';

const named=(ids:readonly CellaFeatureId[])=>ids.map(id=>CELLA_FEATURES[id].label).join(', ');

export function CellaListPanel({shown,preview,note,modelOn,onShown,onPreview,onModel,onDoor,onReset,onRecopy,onClose}:{
 shown:readonly CellaFeatureId[];preview:boolean;note:string|null;
 /** The model on the table of the author's own Cella, outside the preview. */
 modelOn:boolean;onModel:(on:boolean)=>void;
 onShown:(shown:CellaFeatureId[])=>void;onPreview:(on:boolean)=>void;onDoor:()=>void;onReset:()=>void;onRecopy:()=>void;onClose:()=>void}){
 const [asking,setAsking]=useState<'reset'|'copy'|null>(null),[copied,setCopied]=useState<string|null>(null);
 const text=cellaListText(shown),same=text===cellaListText(PUBLIC_CELLA);
 const added=CELLA_FEATURE_IDS.filter(id=>shown.includes(id)&&!PUBLIC_CELLA.includes(id));
 const removed=CELLA_FEATURE_IDS.filter(id=>!shown.includes(id)&&PUBLIC_CELLA.includes(id));
 const toggle=(id:CellaFeatureId,on:boolean)=>onShown(CELLA_FEATURE_IDS.filter(k=>k===id?on:shown.includes(k)));
 const copy=async()=>{
  try{await navigator.clipboard.writeText(text);setCopied(text);}catch{setCopied(null);document.querySelector<HTMLTextAreaElement>('[data-testid=cella-list-text]')?.select();}
 };
 // The keys stay in the panel while one of its controls has them; a click gives them back to the room behind
 const give=(e:{currentTarget:HTMLElement})=>e.currentTarget.blur();
 return <div className="fc08-panel cella-list" role="dialog" aria-label="Vybavení Celly" data-testid="cella-list"
   onKeyDown={e=>{if(e.key==='Escape')onClose();e.stopPropagation();}}>
  <div className="fc08-panel-head"><div><small>INDEX CELLAE</small><strong>Vybavení Celly</strong></div>
   <button type="button" className="fc08-close" aria-label="Zavřít" onClick={onClose}>×</button></div>
  <label className="cella-list-preview"><input type="checkbox" data-testid="cella-preview" checked={preview} onChange={e=>{onPreview(e.target.checked);give(e);}}/>
   <span>Náhled: jak to vidí veřejnost</span></label>
  <small>Zaškrtnuté uvidí veřejnost. V náhledu se to mění hned; do veřejné verze se to dostane až commitem. Náhled mění jen vybavení, admin lety a postava zůstávají.</small>
  {CELLA_GROUPS.map(group=><fieldset key={group}><legend>{group}</legend>
   {CELLA_FEATURE_IDS.filter(id=>CELLA_FEATURES[id].group===group).map(id=>{
    const f=CELLA_FEATURES[id],needs=f.needs as CellaFeatureId|undefined,blocked=!!needs&&!shown.includes(needs);
    const why=blocked?'bez položky „'+CELLA_FEATURES[needs].label+'“ nemá místo':f.note;
    return <label key={id} data-off={blocked||undefined}><input type="checkbox" data-testid={'cella-item-'+id} disabled={blocked}
      checked={!blocked&&shown.includes(id)} onChange={e=>{toggle(id,e.target.checked);give(e);}}/>
     <span>{f.label}{why&&<small>{why}</small>}</span></label>;
   })}
  </fieldset>)}
  <small>Obě okna jsou v cele vždy. Křesadlo má postava od začátku v batohu, proto v seznamu není.</small>
  <div className="fc08-actions">
   <button type="button" className="fc08-action" data-testid="cella-door" onClick={e=>{give(e);onDoor();}}>Pohled od dveří</button>
   <button type="button" className="fc08-action" data-testid="cella-committed" disabled={same} onClick={e=>{give(e);onShown([...PUBLIC_CELLA]);}}>Zpět na verzi z kódu</button>
  </div>
  <details data-testid="cella-export"><summary>Výpis do kódu</summary>
   <small data-testid="cella-diff">{same?'Shodné s tím, co je v kódu.':[added.length?'Proti kódu přibylo: '+named(added)+'.':'',removed.length?'Ubylo: '+named(removed)+'.':''].filter(Boolean).join(' ')}</small>
   <small>Celý obsah souboru <code>src/maps/cella-public.json</code>:</small>
   <textarea readOnly data-testid="cella-list-text" rows={8} value={text} onFocus={e=>e.currentTarget.select()}/>
   <button type="button" className="fc08-action" data-testid="cella-copy" onClick={()=>void copy()}>{copied===text?'Zkopírováno':'Kopírovat'}</button>
  </details>
  <fieldset><legend>Admin hra</legend>
   <label><input type="checkbox" data-testid="cella-model" checked={modelOn} onChange={e=>{onModel(e.target.checked);give(e);}}/>
    <span>Model kláštera na mém stole<small>Platí mimo náhled; co vidí veřejnost, určuje seznam nahoře.</small></span></label>
   {asking?<>
    <small role="alert">{asking==='reset'
     ?'Smaže prostudované spisy a všechny zakázky v admin hře. Věci, úroveň a poznámky zůstanou.'
     :'Zahodí celou admin hru i s jejími poznámkami a vezme kopii tvé vlastní hry, jak je teď uložená. Vlastní hra se nemění.'}</small>
    <div className="fc08-actions">
     <button type="button" className="fc08-action fc08-rest-btn" data-testid="cella-confirm" onClick={e=>{give(e);setAsking(null);(asking==='reset'?onReset:onRecopy)();}}>{asking==='reset'?'Ano, smazat':'Ano, nahradit'}</button>
     <button type="button" className="fc08-action" onClick={e=>{give(e);setAsking(null);}}>Ponechat</button>
    </div>
   </>:<div className="fc08-actions">
    <button type="button" className="fc08-action" data-testid="cella-reset" onClick={()=>setAsking('reset')}>Reset objevů a zakázek</button>
    <button type="button" className="fc08-action" data-testid="cella-recopy" onClick={()=>setAsking('copy')}>Nová kopie mé hry</button>
   </div>}
   {note&&<small role="status" data-testid="cella-note">{note}</small>}
  </fieldset>
 </div>;
}
/** Left in sight while the preview is on and the list is shut: the desk itself may be one of the hidden things. */
export function CellaPreviewChip({onList,onOff}:{onList:()=>void;onOff:()=>void}){
 return <div className="cella-chip" role="status" data-testid="cella-chip">
  <span>Náhled veřejnosti</span>
  <button type="button" data-testid="cella-chip-list" onClick={e=>{e.currentTarget.blur();onList();}}>Seznam</button>
  <button type="button" data-testid="cella-chip-off" onClick={e=>{e.currentTarget.blur();onOff();}}>Vypnout</button>
 </div>;
}
