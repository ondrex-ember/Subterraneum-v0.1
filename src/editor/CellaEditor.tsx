import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Box as BoxIcon,Check,Download,Eye,Flame,Lock,Move,Plus,Redo2,RotateCcw,Save,Search,Trash2,Undo2,Upload,Play,Copy} from 'lucide-react';
import {CELLA_WALL,CELLA_WALL_IDS,CELLA_FREE,CELLA_PROP,CELLA_SLOTS,CELLA_RESERVED,CELLA_ORIGIN,SHIPPED_CELLA_LAYOUT,cellaAnchor,cellaFreePose,cellaSlot,cellaLayoutError,cellaLayoutKey,cellaWallYaw,emptyCellaLayout,fitCellaProp,readCellaDraft,readCellaLayout,sameSlot,writeCellaDraft,writeCellaPlaytest,type CellaLayout,type CellaWallId,type CellaFreeId,type CellaPropId,type CellaPose,type WallSlot} from '../game/cellaLayout';
import {CellaPreview,type CellaCamera} from './CellaPreview';
import {GOTHIC_FURNITURE,isGothicFurniture} from '../game/gothicFurnitureData';
import type {Direction} from '../game/types';
import './cella-editor.css';

const FIXED=[
 {id:'walls',label:'Kamenné zdi, dlažba',description:'Původní půdorys a kolizní mapa.',category:'Architektura'},
 {id:'vault',label:'Gotická klenba, žebra a pilíře',description:'Nosná architektura a klenutý strop.',category:'Architektura'},
 {id:'door',label:'Dubové dveře do Foculu',description:'Propojení se stávajícím přechodem. Zamčeno.',category:'Architektura'},
 {id:'bifora',label:'Bifora s okenicemi',description:'Okno do zahrady, světlo a pohyblivé okenice.',category:'Architektura'},
 {id:'rose',label:'Kruhová rozeta',description:'Západní okno s kamennou kružbou a sklem.',category:'Architektura'},
 {id:'sconces',label:'Nástěnné svícny (3)',description:'Kované držáky, plameny, světelné body – pevné kotvy.',category:'Světla'},
 {id:'fly',label:'Přátelská moucha',description:'Musca – herní aktér, místa na tácu se přesouvají s ním.',category:'Aktéři'},
 {id:'spider',label:'Přátelský pavouček',description:'Aranea – herní aktér, výchozí pozice je chráněná.',category:'Aktéři'},
 {id:'materials',label:'Kámen, dřevo, kov, textil',description:'Původní materiály, PBR mapy kachlů, dřeva, kůže, papíru a oděvů. Editace materiálů později.',category:'Materiály'},
] as const;
const FACES=['sever','východ','jih','západ'];
const keySlot=(s:WallSlot)=>[s.x,s.y,s.face].join(',');
const slotText=(s:WallSlot)=>FACES[s.face]+' · '+(s.x-29)+','+s.y;
const asWall=(id:string):id is CellaWallId=>Object.hasOwn(CELLA_WALL,id);
const asFree=(id:string):id is CellaFreeId=>Object.hasOwn(CELLA_FREE,id);
const isFixed=(id:string)=>FIXED.find(x=>x.id===id);
const format=(v:number)=>Number(v.toFixed(2));
const angle=(v:number)=>Math.round(v*180/Math.PI);
const center=(s:WallSlot):[number,number]=>[(s.x-30+.5)*3,(s.y-1+.5)*3];
const marker=(s:WallSlot):[number,number]=>{
 const [x,z]=center(s);return [s.face===3?.65:s.face===1?14.35:x,s.face===0?.65:s.face===2?14.35:z];
};
function download(l:CellaLayout){
 const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(l,null,2)+'\n'],{type:'application/json'}));a.href=url;a.download='monastery-interiors.json';a.click();URL.revokeObjectURL(url);
}
const categories=['Vše','Nábytek','Oheň','Dekorace','Světla','Architektura','Aktéři','Materiály','Drobnosti'];
const propAsset=(id:CellaPropId)=>({id:'asset:'+id,label:CELLA_PROP[id].label,category:isGothicFurniture(id)?'Nábytek':'Drobnosti',kind:'prop'});
/** Where a new piece appears: the table in the middle, the armchair at its north side, facing it. */
const START:Partial<Record<CellaPropId,{x:number;z:number}>>={bigTable:{x:7.5,z:7.5},armchair:{x:7.5,z:6.55}};
const assetList=[
 // furniture first: it is what one comes looking for
 ...(Object.keys(CELLA_PROP) as CellaPropId[]).filter(isGothicFurniture).map(propAsset),
 ...CELLA_WALL_IDS.map(id=>({id,label:CELLA_WALL[id].label,category:CELLA_WALL[id].category,kind:'wall'})),
 ...(Object.keys(CELLA_FREE) as CellaFreeId[]).map(id=>({id,label:CELLA_FREE[id].label,category:CELLA_FREE[id].category,kind:'free'})),
 ...FIXED.map(x=>({...x,kind:'fixed'})),
 ...(Object.keys(CELLA_PROP) as CellaPropId[]).filter(id=>!isGothicFurniture(id)).map(propAsset),
];

export function CellaEditor(){
 const [base,setBase]=useState(SHIPPED_CELLA_LAYOUT);
 const [layout,setLayout]=useState<CellaLayout>(()=>readCellaDraft()??SHIPPED_CELLA_LAYOUT);
 const layoutRef=useRef(layout);layoutRef.current=layout;
 const [selected,setSelected]=useState<string>('desk');
 const [search,setSearch]=useState(''),[category,setCategory]=useState('Vše');
 const [message,setMessage]=useState(''),[error,setError]=useState(false),[saving,setSaving]=useState(false);
 const [view,setView]=useState<'orbit'|'eye'>('orbit'),[night,setNight]=useState(false),[fire,setFire]=useState(true),[roof,setRoof]=useState(false);
 const [camera,setCamera]=useState<CellaCamera>({x:32,y:3,dir:3});
 const [place,setPlace]=useState(false),[drag,setDrag]=useState<string|null>(null);
 const [history,setHistory]=useState<{undo:CellaLayout[];redo:CellaLayout[]}>({undo:[],redo:[]});
 const file=useRef<HTMLInputElement>(null),touched=useRef(false);
 useEffect(()=>{
  let active=true;
  fetch('/__editor/cella-layout').then(r=>r.ok?r.json():null).then(p=>{
   if(!active||!p?.ok||touched.current)return;
   const b=readCellaLayout(p.layout);if(b){setBase(b);setLayout(readCellaDraft(b)??b);}
  }).catch(()=>{});
  return()=>{active=false;};
 },[]);
 const dirty=cellaLayoutKey(layout)!==cellaLayoutKey(base);
 const say=(text:string,bad=false)=>{setMessage(text);setError(bad);};
 const commit=(next:CellaLayout,notice='Rozmístění upraveno')=>{
  const why=cellaLayoutError(next),valid=readCellaLayout(next);
  if(!valid){say(why??'Neplatná poloha nebo měřítko.',true);return false;}
  if(cellaLayoutKey(valid)===cellaLayoutKey(layoutRef.current))return true;
  touched.current=true;
  const previous=layoutRef.current;
  setHistory(h=>({undo:[...h.undo.slice(-59),previous],redo:[]}));
  setLayout(valid);layoutRef.current=valid;
  const stored=writeCellaDraft(valid,base);
  say(stored?notice:notice+' · místní koncept se nepodařilo uložit',!stored);return true;
 };
 const moveWall=(id:CellaWallId,to:WallSlot)=>{
  const next=structuredClone(layoutRef.current),from=cellaSlot(next,id),other=CELLA_WALL_IDS.find(k=>k!==id&&sameSlot(cellaSlot(next,k),to));
  if(other)next.wall[other]=from;
  next.wall[id]=to;
  if(commit(next,other?'Stanice prohozeny':'Stanice přemístěna')){setSelected(id);setPlace(false);}
 };
 const editPose=(id:string,p:CellaPose)=>{
  const next=structuredClone(layoutRef.current);
  if(asFree(id))next.free[id]=p;
  else{const obj=next.props.find(o=>o.id===id);if(!obj)return;obj.pose=fitCellaProp(obj.asset,p);}
  commit(next);
 };
 const makeProp=(asset:CellaPropId,x=START[asset]?.x??7.5,z=START[asset]?.z??7.5,y=0)=>{
  const next=structuredClone(layoutRef.current);
  const id='prop-'+crypto.randomUUID();
  next.props.push({id,asset,pose:fitCellaProp(asset,{x,y,z,yaw:0,scale:1})});
  if(commit(next,isGothicFurniture(asset)?CELLA_PROP[asset].label+' je v Celle':'Přidán dekorativní objekt')){setSelected(id);setPlace(false);}
 };
 const duplicate=()=>{
  const obj=layoutRef.current.props.find(o=>o.id===selected);if(!obj)return;
  const next=structuredClone(layoutRef.current),id='prop-'+crypto.randomUUID();
  // a copy of furniture stands beside the original, on the side where there is room
  const step=isGothicFurniture(obj.asset)?GOTHIC_FURNITURE[obj.asset].width*obj.pose.scale+.1:.30;
  const x=obj.pose.x+(isGothicFurniture(obj.asset)&&obj.pose.x+step*1.5>15?-step:step);
  next.props.push({...structuredClone(obj),id,pose:fitCellaProp(obj.asset,{...obj.pose,x:Math.min(14.8,Math.max(.2,x))})});
  if(commit(next,'Předmět zkopírován'))setSelected(id);
 };
 const remove=()=>{
  const next=structuredClone(layoutRef.current);next.props=next.props.filter(x=>x.id!==selected);
  if(commit(next,'Předmět odstraněn'))setSelected('desk');
 };
 const restore=()=>{
  const next=structuredClone(layoutRef.current);
  if(asWall(selected))delete next.wall[selected];else if(asFree(selected))delete next.free[selected];else return;
  commit(next,'Původní kotva obnovena');
 };
 const travel=(back:boolean)=>{
  const source=back?history.undo:history.redo;if(!source.length)return;
  const next=source[source.length-1],prev=layoutRef.current;
  setHistory(h=>back?{undo:h.undo.slice(0,-1),redo:[...h.redo,prev]}:{undo:[...h.undo,prev],redo:h.redo.slice(0,-1)});
  touched.current=true;setLayout(next);layoutRef.current=next;writeCellaDraft(next,base);say(back?'Krok zpět':'Krok vpřed');
 };
 // Key handlers only when the editor has focus, never intercept form editing.
 useEffect(()=>{
  const fn=(e:KeyboardEvent)=>{
   if((e.target as HTMLElement)?.closest('input,select,textarea'))return;
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(!e.shiftKey);}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();travel(false);}
   if(e.key==='Escape'){setPlace(false);setDrag(null);}
  };
  window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);
 });
 const save=async()=>{
  const snapshot=structuredClone(layoutRef.current);setSaving(true);
  try{
   const r=await fetch('/__editor/save-cella-layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
   if(!r.ok||!(await r.json()).ok)throw Error('server');
   setBase(snapshot);writeCellaDraft(layoutRef.current,snapshot);say('Uloženo do src/maps/monastery-interiors.json'+(cellaLayoutKey(layoutRef.current)!==cellaLayoutKey(snapshot)?' · novější úpravy zůstaly v konceptu':''));
  }catch{download(snapshot);say('Server editoru není dostupný. JSON byl stažen; vlož jej do src/maps/.');}
  finally{setSaving(false);}
 };
 const importFile=async(e:React.ChangeEvent<HTMLInputElement>)=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  try{const parsed=readCellaLayout(JSON.parse(await f.text()));if(!parsed)throw Error();commit(parsed,'Rozmístění načteno');}
  catch{say('Soubor není platné rozmístění Celly. Současný koncept zůstal zachován.',true);}
 };
 const playtest=()=>{
  if(!writeCellaPlaytest(layoutRef.current)){say('Pro bezpečný playtest je nutné povolit místní sessionStorage.',true);return;}
  writeCellaDraft(layoutRef.current,base);
  window.location.assign('./?playtest=-1,'+camera.x+','+camera.y+','+camera.dir+'&cellaTest=1');
 };
 const placedProp=layout.props.find(o=>o.id===selected);
 const furniture=placedProp&&isGothicFurniture(placedProp.asset)?placedProp.asset:undefined;
 const selectedAsset=asWall(selected)?CELLA_WALL[selected]:asFree(selected)?CELLA_FREE[selected]:isFixed(selected)??(placedProp?CELLA_PROP[placedProp.asset]:selected.startsWith('asset:')?CELLA_PROP[selected.slice(6) as CellaPropId]:undefined);
 const pose=asFree(selected)?cellaFreePose(layout,selected):placedProp?.pose;
 const filtered=useMemo(()=>assetList.filter(a=>(category==='Vše'||a.category===category)&&a.label.toLocaleLowerCase('cs').includes(search.toLocaleLowerCase('cs'))),[category,search]);
 const planRef=useRef<SVGSVGElement>(null);
 const localPoint=(clientX:number,clientY:number):[number,number]|null=>{
  const svg=planRef.current,m=svg?.getScreenCTM();if(!svg||!m)return null;
  const p=new DOMPoint(clientX,clientY).matrixTransform(m.inverse());return [Math.max(.20,Math.min(14.8,Math.round(p.x*10)/10)),Math.max(.20,Math.min(14.8,Math.round(p.y*10)/10))];
 };
 const moveAt=(id:string,x:number,z:number)=>{
  if(id.startsWith('asset:')){makeProp(id.slice(6) as CellaPropId,x,z);return;}
  const existing=asFree(id)?cellaFreePose(layoutRef.current,id):layoutRef.current.props.find(p=>p.id===id)?.pose;
  if(existing){editPose(id,{...existing,x,z});setPlace(false);}
 };
 const select=(id:string)=>{setSelected(id);setPlace(false);};
 const shiftCam=(dx:number,dy:number)=>setCamera(c=>({...c,x:Math.min(34,Math.max(30,c.x+dx)),y:Math.min(5,Math.max(1,c.y+dy))}));
 const beginDrag=(e:React.DragEvent,id:string)=>{e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed=id.startsWith('asset:')?'copy':'move';setDrag(id);setSelected(id);};
 const finishDrag=()=>setDrag(null);
 const dropSlot=(e:React.DragEvent,s:WallSlot)=>{e.preventDefault();e.stopPropagation();const id=e.dataTransfer.getData('text/plain');if(asWall(id))moveWall(id,s);finishDrag();};
 const showSlots=(asWall(selected)&&place)||(drag!==null&&asWall(drag));
 return <div className="ce-root" data-testid="cella-editor">
  <div className="ce-toolbar">
   <div className="ce-heading"><span className="ce-kicker">INTERIÉRY KLÁŠTERA</span><strong>Cella</strong><small>15 × 15 m · patro −1</small></div>
   <div className="ce-toolbar-actions">
    <button disabled={!history.undo.length} onClick={()=>travel(true)} title="Zpět (Ctrl+Z)"><Undo2 size={15}/> Zpět</button>
    <button disabled={!history.redo.length} onClick={()=>travel(false)} title="Vpřed (Ctrl+Y)"><Redo2 size={15}/> Vpřed</button>
    <button onClick={()=>{if(window.confirm('Vrátit celé rozmístění Celly k výchozím kotvám?'))commit(emptyCellaLayout(),'Výchozí Cella obnovena');}}><RotateCcw size={15}/> Výchozí</button>
    <button onClick={()=>file.current?.click()}><Upload size={15}/> Import</button>
    <button onClick={()=>{download(layout);say('JSON exportován');}}><Download size={15}/> Export</button>
    <button className="ce-primary" disabled={saving} onClick={()=>void save()}><Save size={15}/> {saving?'Ukládám…':'Uložit JSON'}{dirty?' *':''}</button>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>void importFile(e)}/>
   </div>
  </div>
  <div className="ce-body">
   <aside className="ce-library">
    <div className="ce-panel-head"><h2>Assety Celly</h2><span>{assetList.length} typů</span></div>
    <label className="ce-search"><Search size={15}/><input aria-label="Hledat asset" placeholder="Hledat vybavení…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <div className="ce-filters">{categories.map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="ce-assets">{filtered.map(a=><button key={a.id} className={'ce-asset '+(selected===a.id?'active':'')} data-testid={'cella-asset-'+a.id} draggable={a.kind!=='fixed'} onDragStart={e=>beginDrag(e,a.id)} onDragEnd={finishDrag} onClick={()=>select(a.id)}>
     <span className={'ce-asset-icon '+a.kind}>{a.kind==='fixed'?<Lock size={16}/>:a.category==='Oheň'||a.category==='Světla'?<Flame size={18}/>:a.kind==='prop'?<Plus size={18}/>:<BoxIcon size={18}/>}</span>
     <span><strong>{a.label}</strong><small>{a.category} · {a.kind==='fixed'?'pevný prvek':a.kind==='prop'?'vložit':'v místnosti'}</small></span>
    </button>)}</div>
    {layout.props.length>0&&<><div className="ce-panel-head"><h2>Vložené předměty</h2><span>{layout.props.length}</span></div>
    {layout.props.map((p,i)=><button key={p.id} className={'ce-asset '+(selected===p.id?'active':'')} draggable onDragStart={e=>beginDrag(e,p.id)} onDragEnd={finishDrag} onClick={()=>select(p.id)}><span className="ce-asset-icon"><BoxIcon size={15}/></span><span>{CELLA_PROP[p.asset].label} #{i+1}</span></button>)}</>}
   </aside>
   <main className="ce-workspace">
    <div className="ce-previewtools"><div className="ce-segment"><button className={view==='orbit'?'active':''} onClick={()=>setView('orbit')}>3D řez</button><button className={view==='eye'?'active':''} onClick={()=>setView('eye')}><Eye size={14}/> Oči hráče</button></div><div className="ce-toggles"><button className={!night?'active':''} onClick={()=>setNight(false)}>Den</button><button className={night?'active':''} onClick={()=>setNight(true)}>Noc</button><button className={fire?'active':''} onClick={()=>setFire(!fire)}><Flame size={14}/> Kamna</button>{view==='orbit'&&<button className={roof?'active':''} onClick={()=>setRoof(!roof)}>Strop</button>}</div></div>
    <CellaPreview layout={layout} camera={camera} view={view} night={night} roof={roof} fire={fire}/>
    <div className="ce-plan-container">
     <div className="ce-plan-head"><div><h2>Půdorys</h2><small>{showSlots?'Vyber stěnovou kotvu (obsazená = prohodit)':place?'Klikni na novou pozici':'Kliknutím vyber objekt nebo pozici kamery'}</small></div><button className="ce-primary" onClick={playtest}><Play size={15}/> Hrát odsud</button></div>
     <div className="ce-plan-content">
      <svg ref={planRef} viewBox="-1.2 -1.3 17.4 17.4" className="ce-map" aria-label="Interaktivní půdorys Celly"
       onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const p=localPoint(e.clientX,e.clientY),id=e.dataTransfer.getData('text/plain');if(p&&!asWall(id))moveAt(id,...p);finishDrag();}}
       onClick={e=>{const p=localPoint(e.clientX,e.clientY);if(!p)return;if(place&&!asWall(selected))moveAt(selected,...p);else if(!place)setCamera(c=>({...c,x:Math.min(34,30+Math.floor(p[0]/3)),y:Math.min(5,1+Math.floor(p[1]/3))}));}}>
       <defs><pattern id="cellaGrid" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M3 0H0V3" stroke="#6b604b" strokeWidth=".035" fill="none"/></pattern></defs>
       <rect width="15" height="15" rx=".04" fill="#372f24" stroke="#a99a7c" strokeWidth=".2"/><rect width="15" height="15" fill="url(#cellaGrid)"/>
       <g fill="#c6a575" fontSize=".48" textAnchor="middle"><text x="7.5" y="-.64">S</text><text x="15.70" y="7.5">V</text><text x="7.5" y="15.79">J</text><text x="-.67" y="7.5">Z</text></g>
       <path d="M15 3V6" stroke="#171713" strokeWidth=".28"/><path d="M15 3.2L13.5 4.5L15 5.8" fill="none" stroke="#bb995f" strokeWidth=".1"/><text x="13.7" y="4.65" fill="#dac395" fontSize=".44" textAnchor="end">Foculus</text>
       <path d="M6.15 15H8.85M0 3.35V5.65" stroke="#8fa3b4" strokeWidth=".24"/>
       {showSlots&&CELLA_SLOTS.filter(s=>!CELLA_RESERVED.some(r=>sameSlot(r,s))).map(s=>{const [x,z]=marker(s),occupied=CELLA_WALL_IDS.some(id=>sameSlot(cellaSlot(layout,id),s));return <circle key={keySlot(s)} cx={x} cy={z} r=".55" fill={occupied?'#e4b85c':'#73b591'} fillOpacity=".30" stroke={occupied?'#e4b85c':'#73b591'} strokeWidth=".09" data-testid={'cella-slot-'+keySlot(s)} onDragOver={e=>e.preventDefault()} onDrop={e=>dropSlot(e,s)} onClick={e=>{e.stopPropagation();if(asWall(selected))moveWall(selected,s);}}/>;})}
       {CELLA_WALL_IDS.map((id,i)=>{const a=cellaAnchor(layout,id),[x,z]=marker(cellaSlot(layout,id)),active=selected===id;return <g key={id} role="button" aria-label={CELLA_WALL[id].label} tabIndex={0} style={{cursor:'pointer'}} onKeyDown={e=>{if(e.key==='Enter')select(id);}} onClick={e=>{e.stopPropagation();if(showSlots&&asWall(selected))moveWall(selected,cellaSlot(layout,id));else select(id);}} onDragOver={e=>e.preventDefault()} onDrop={e=>dropSlot(e,cellaSlot(layout,id))}>
        <title>{CELLA_WALL[id].label} · {format(a[0]-CELLA_ORIGIN.x)}, {format(a[2]-CELLA_ORIGIN.z)} m</title><rect x={x-.5} y={z-.42} width="1" height=".84" rx=".13" fill={active?'#dac28c':'#846f4b'} stroke={active?'#fff0c7':'#aa9671'} strokeWidth={active?.09:.04} /><text x={x} y={z+.14} textAnchor="middle" fill={active?'#201a12':'#fff0d4'} fontSize=".40" fontWeight="bold">{i+1}</text></g>;})}
       {(Object.keys(CELLA_FREE) as CellaFreeId[]).map(id=>{const p=cellaFreePose(layout,id),d=CELLA_FREE[id];return <g key={id} transform={`translate(${p.x} ${p.z}) rotate(${-angle(p.yaw)})`} onClick={e=>{if(place&&!asWall(selected))return;e.stopPropagation();select(id);}} style={{cursor:'pointer'}}><title>{d.label}</title><rect x={-d.width*p.scale/2} y={-d.depth*p.scale/2} width={d.width*p.scale} height={d.depth*p.scale} rx=".05" fill={id==='rug'?'#904844':'#bfa36b'} fillOpacity={id==='rug'?.7:.24} stroke={selected===id?'#ffebad':'#ac956a'} strokeWidth=".07" strokeDasharray={id==='chandelier'?'.18 .11':undefined}/></g>;})}
       {layout.props.map(p=>{const pick=(e:React.MouseEvent)=>{if(place&&!asWall(selected))return;e.stopPropagation();select(p.id);},on=selected===p.id;
        if(!isGothicFurniture(p.asset))return <circle key={p.id} cx={p.pose.x} cy={p.pose.z} r=".23" fill={on?'#fff1c8':'#c88c58'} stroke="#392d1e" strokeWidth=".07" onClick={pick}><title>{CELLA_PROP[p.asset].label}</title></circle>;
        const w=GOTHIC_FURNITURE[p.asset].width*p.pose.scale,d=GOTHIC_FURNITURE[p.asset].depth*p.pose.scale;
        return <g key={p.id} transform={`translate(${p.pose.x} ${p.pose.z}) rotate(${-angle(p.pose.yaw)})`} onClick={pick} style={{cursor:'pointer'}} data-testid={'cella-furniture-'+p.asset}>
         <title>{CELLA_PROP[p.asset].label}</title><rect x={-w/2} y={-d/2} width={w} height={d} rx=".06" fill={on?'#d9bd83':'#6a4630'} stroke={on?'#fff0c7':'#c88c58'} strokeWidth=".07"/>
         {p.asset==='armchair'&&<path d={`M${-w/2} ${-d/2+.08}H${w/2}`} stroke={on?'#3b2718':'#e4c48c'} strokeWidth=".16"/>}
        </g>;})}
       <g transform={`translate(${(camera.x-29.5)*3} ${(camera.y-.5)*3}) rotate(${camera.dir*90})`} pointerEvents="none"><path d="M0 -.57 L-.31 .31 L0 .18 L.31 .31Z" fill="#b9dac4" stroke="#293e30" strokeWidth=".06"/><circle r=".69" fill="none" stroke="#b9dac4" strokeWidth=".045" strokeDasharray=".17 .1"/></g>
      </svg>
      <div className="ce-camera-controls"><span className="ce-kicker">KAMERA</span><span>{camera.x-29},{camera.y} · {FACES[camera.dir]}</span><div className="ce-dpad"><button aria-label="Sever" onClick={()=>shiftCam(0,-1)}><ArrowUp size={15}/></button><button aria-label="Západ" onClick={()=>shiftCam(-1,0)}><ArrowLeft size={15}/></button><button aria-label="Jih" onClick={()=>shiftCam(0,1)}><ArrowDown size={15}/></button><button aria-label="Východ" onClick={()=>shiftCam(1,0)}><ArrowRight size={15}/></button></div><div className="ce-turn"><button onClick={()=>setCamera(c=>({...c,dir:((c.dir+3)%4) as Direction}))}>↶</button><button onClick={()=>setCamera(c=>({...c,dir:((c.dir+1)%4) as Direction}))}>↷</button></div><small>5 × 5 herních polí<br/>1 pole = 3 m</small></div>
     </div>
    </div>
   </main>
   <aside className="ce-inspector">
    <div className="ce-panel-head"><h2>Inspektor</h2><span>{asWall(selected)?'Kotva':pose?'Transformace':'Katalog'}</span></div>
    {selectedAsset&&<><h3>{selectedAsset.label}</h3><p className="ce-description">{selectedAsset.description}</p></>}
    {asWall(selected)&&<>
     <div className="ce-info"><span>Typ</span><strong>{'facility' in CELLA_WALL[selected]?'Funkční stanice':'Dekorace'}</strong></div>
     <label className="ce-label">Stěnová kotva
      <select aria-label="Stěnová kotva" value={keySlot(cellaSlot(layout,selected))} onChange={e=>{const s=CELLA_SLOTS.find(r=>keySlot(r)===e.target.value);if(s)moveWall(selected,s);}}>
       {CELLA_SLOTS.filter(s=>!CELLA_RESERVED.some(r=>sameSlot(r,s))).map(s=><option key={keySlot(s)} value={keySlot(s)}>{slotText(s)}{CELLA_WALL_IDS.some(id=>id!==selected&&sameSlot(cellaSlot(layout,id),s))?' (prohodit)':''}</option>)}
      </select>
     </label>
     <div className="ce-coords"><div><small>X</small><strong>{format(cellaAnchor(layout,selected)[0]-CELLA_ORIGIN.x)} m</strong></div><div><small>Z</small><strong>{format(cellaAnchor(layout,selected)[2]-CELLA_ORIGIN.z)} m</strong></div><div><small>YAW</small><strong>{angle(cellaWallYaw(layout,selected))}°</strong></div></div>
     <button className={'ce-wide '+(place?'ce-primary':'')} onClick={()=>setPlace(!place)}><Move size={15}/> {place?'Zrušit výběr kotvy':'Přesunout na půdorysu'}</button>
     <button className="ce-wide" onClick={restore}><RotateCcw size={15}/> Obnovit tuto kotvu</button>
     <p className="ce-note"><Check size={14}/> Interakce a připojené části sledují objekt. Rotace podle zvolené stěny.</p>
    </>}
    {pose&&<><div className="ce-pose-grid">{(['x','z','y','yaw','scale'] as const).map(k=><label key={k} className="ce-label">{k==='yaw'?'Rotace °':k==='scale'?'Měřítko':k.toUpperCase()+' (m)'}<input type="number" step={k==='yaw'?15:k==='scale'&&furniture?.05:.1} disabled={(selected==='rug'&&k==='y')||(selected==='chandelier'&&(k==='y'||k==='scale'))||(!!furniture&&k==='y')} value={k==='yaw'?angle(pose.yaw):format(pose[k])} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))editPose(selected,{...pose,[k]:k==='yaw'?n*Math.PI/180:n});}}/></label>)}</div>
     <button className={'ce-wide '+(place?'ce-primary':'')} onClick={()=>setPlace(!place)}><Move size={15}/> {place?'Zrušit umístění':'Umístit na půdorysu'}</button>
     {furniture&&<button className="ce-wide" onClick={()=>{const turned=pose.yaw+Math.PI/2;editPose(selected,{...pose,yaw:turned>Math.PI+1e-9?turned-Math.PI*2:turned});}}><RotateCcw size={15}/> Otočit o 90°</button>}
     {placedProp?<><button className="ce-wide" onClick={duplicate}><Copy size={15}/> Duplikovat</button><button className="ce-wide ce-danger" onClick={remove}><Trash2 size={15}/> Odstranit</button></>:<button className="ce-wide" onClick={restore}><RotateCcw size={15}/> Obnovit</button>}
     <p className="ce-note">{furniture?'Nábytek stojí na podlaze a nedá se jím projít. '+(furniture==='armchair'?'Ve hře se na křeslo dá sednout; silná hrana v půdorysu je opěradlo.':'Křeslo a stůl jsou ze stejného dřeva.'):'Dekorace bez nového inventáře; volné kopie nevytvářejí herní interakce.'}</p>
    </>}
    {selected.startsWith('asset:')&&<><button className="ce-wide ce-primary" onClick={()=>makeProp(selected.slice(6) as CellaPropId)}><Plus size={15}/> {isGothicFurniture(selected.slice(6))?'Přidat do Celly':'Přidat dekoraci'}</button><button className={'ce-wide '+(place?'ce-primary':'')} onClick={()=>setPlace(!place)}><Move size={15}/> Vybrat polohu v plánu</button></>}
    {isFixed(selected)&&<p className="ce-note"><Lock size={14}/> Součást reálné scény. V této verzi chráněno před změnami.</p>}
    <div className="ce-inspector-bottom"><span className="ce-kicker">ROZMÍSTĚNÍ</span><div className="ce-info"><span>Stanice</span><strong>{CELLA_WALL_IDS.length}</strong></div><div className="ce-info"><span>Vloženo navíc</span><strong>{layout.props.length}</strong></div><div className="ce-info"><span>Koncept</span><strong>{dirty?'Neuložené změny':'Uloženo'}</strong></div></div>
   </aside>
  </div>
  <footer className={'ce-status '+(error?'error':'')} aria-live="polite"><span>{message||'Cella · výchozí vybavení zachováno · koncept zůstává v prohlížeči'}</span><span>{dirty?'Změněno':'Bez změn'}</span></footer>
 </div>;
}
