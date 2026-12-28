/** Everything that was written down on this expedition, and how the earlier ones ended. */
import {useState} from 'react';
import {listExpeditionResults,type ArchivedResult} from '../../game/saveState';
import type {GameState,LogEntry} from '../../game/types';

type Group='quest'|'fight'|'find'|'way';
const group=(entry:LogEntry):Group=>entry.topic==='quest'?'quest':entry.kind==='combat'||entry.kind==='combo'||entry.kind==='roll'||entry.hurt!==undefined?'fight':entry.kind==='loot'?'find':'way';
const LABEL:Record<Group,string>={quest:'Zakázka',fight:'Boj',find:'Nález',way:'Cesta'};
const CHIPS:{id:Group|'all';label:string}[]=[{id:'all',label:'Vše'},{id:'quest',label:'Zakázky'},{id:'fight',label:'Boj'},{id:'find',label:'Nálezy'}];
const OUTCOME:Record<string,string>={returned:'Návrat',victory:'Vítězství',defeat:'Porážka',retreat:'Ústup'};

const earlier=(result:ArchivedResult,current:string|undefined)=>result.expeditionId!==current;

export function ChroniclePage({state}:{state:GameState}){
  const [filter,setFilter]=useState<Group|'all'>('all');
  const [open,setOpen]=useState(false);
  const logs=state.logs.filter(entry=>filter==='all'||group(entry)===filter);
  const past=listExpeditionResults().filter(r=>earlier(r,state.expeditionId)).reverse();
  return <>
    <div className="jr-chips" role="group" aria-label="Druh zápisu">
      {CHIPS.map(c=><button key={c.id} type="button" aria-pressed={filter===c.id} onClick={()=>setFilter(c.id)}>{c.label}</button>)}
    </div>
    <h4>Tahle výprava</h4>
    <div data-testid="journal-logs">
      {logs.map(entry=><div key={entry.id} className="jr-log" data-group={group(entry)}>
        <small>{LABEL[group(entry)]}{!!entry.hurt&&<b> · −{entry.hurt} HP</b>}</small>
        {entry.text}
        {entry.rollBadge&&<small>{entry.rollBadge}</small>}
      </div>)}
      {!logs.length&&<p className="jr-muted">Zatím nic takového.</p>}
    </div>
    {past.length>0&&<>
      <button type="button" className="jr-fold" data-testid="journal-past" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Dřívější výpravy <span>{past.length} {open?'▾':'▸'}</span></button>
      {open&&past.map(r=><div key={r.expeditionId} className="jr-log">
        <small>{OUTCOME[r.outcome]??r.outcome}</small>
        {[r.steps!==undefined&&`${r.steps} kroků`,r.grose!==null&&`${r.grose>=0?'+':'−'}${Math.abs(r.grose)} gr.`,!!r.injuryDays&&`zranění na ${r.injuryDays} dny`].filter(Boolean).join(' · ')||'Bez zápisu'}
      </div>)}
    </>}
  </>;
}
