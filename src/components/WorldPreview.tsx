import React,{useMemo,useState} from 'react';
import {generateChunk} from '../game/world/generateChunk';
import {CHUNK} from '../game/world/coords';
export function WorldPreview(){
 const [seed,setSeed]=useState(1465),[cx,setCx]=useState(0),[cy,setCy]=useState(0);
 const radius=2,side=2*radius+1,unit=7;
 const chunks=useMemo(()=>Array.from({length:side*side},(_,i)=>generateChunk(seed,1,cx-radius+i%side,cy-radius+Math.floor(i/side))),[seed,cx,cy]);
 const palette:Record<string,string>={wall:'#302b26',floor:'#a89a7d',water:'#466e78',inscription:'#c6aa67',alcove:'#c08246',breach_return:'#76af85'};
 const passable=chunks.reduce((n,c)=>n+c.tiles.filter(t=>t.kind!=='wall').length,0);
 return <main style={{display:"flex",minHeight:"100vh",padding:20,flexDirection:"column",gap:16}} className="min-h-screen bg-[#1a1713] text-[#eee3ce] p-5 flex flex-col gap-4">
  <header><h1 className="font-display text-xl">Subterra · náhled generátoru</h1><p className="text-sm text-[#ab9a80]">Vývojářský náhled v1 · 16 × 16 dlaždic na chunk · pevná jeskyně 32 × 32</p></header>
  <div className="flex items-center flex-wrap gap-3 text-xs">
   {([['Seed',seed,setSeed],['Chunk X',cx,setCx],['Chunk Y',cy,setCy]] as const).map(([label,value,setter])=><label key={label} className="flex gap-2 items-center">{label}<input className="w-24 rounded-sm bg-[#393127] border border-[#806647] p-1" type="number" step={1} value={value} onChange={e=>{const n=Number(e.target.value);if(Number.isSafeInteger(n))setter(n);}}/></label>)}
   <button className="border border-[#806647] px-3 py-1" onClick={()=>{setCx(0);setCy(0);}}>Jeskyně</button>
   <span>{(passable/chunks.length/256*100).toFixed(1)} % průchozí plochy</span>
  </div>
  <svg className="w-full max-w-[780px] min-h-0 border border-[#806647]" viewBox={`0 0 ${CHUNK*side*unit} ${CHUNK*side*unit}`} role="img" aria-label="Pět krát pět chunků">
   {chunks.map((chunk,i)=><g key={`${chunk.cx},${chunk.cy}`} transform={`translate(${i%side*CHUNK*unit},${Math.floor(i/side)*CHUNK*unit})`}>
    {chunk.tiles.map((t,j)=><rect key={j} x={j%CHUNK*unit} y={Math.floor(j/CHUNK)*unit} width={unit} height={unit} fill={palette[t.kind]??'#a89a7d'}/>)}
    <rect width={CHUNK*unit} height={CHUNK*unit} fill="none" stroke="#d8c29a" strokeOpacity=".64" strokeWidth="1.2"/>
    <text x="4" y="12" fontSize="10" fill="#fff5df" stroke="#22170c" strokeWidth="2" paintOrder="stroke">{chunk.cx},{chunk.cy}</text>
   </g>)}
  </svg>
  <div className="flex gap-3 text-xs">{Object.entries(palette).map(([kind,color])=><span key={kind}><i style={{display:'inline-block',background:color,width:10,height:10,marginRight:4}}/>{({wall:'Skála',floor:'Dutina',water:'Voda',inscription:'Orientační bod',alcove:'Zásoby',breach_return:'Návrat'} as Record<string,string>)[kind]}</span>)}</div>
 </main>;
}
