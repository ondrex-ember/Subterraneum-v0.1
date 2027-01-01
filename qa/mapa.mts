import {SILVA_PLAN,SILVA_CAVE_PLAN} from '../src/game/silvaOccidentalisData';
import {PALUS_PLAN,TUNNEL_PLAN,PALUS_BP,PALUS_TUNNEL_BP,BANK,SHAFT,GALLERY_SEAM} from '../src/game/palusData';
import {LACUS,LACUS_BLUEPRINT,LACUS_CRYPT,LACUS_ORIGIN} from '../src/game/lacusData';
/** Draws the core map from the game's own data: docs/klaster-plan.svg, docs/podzemi-plan.svg, docs/jadro-mapy.json, docs/JADRO-MAPY.md.
 *  npx tsx qa/mapa.mts
 *  A place that is already in the JSON keeps its square and size for good; the script refuses to write if one has moved.
 *  New places are added. */
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {HOME_DOORS,LADDER,MAIN_GATE,PLAN,POSTERN,PRECINCT,RESERVE,SCRUB,SITES,WALLS,createPrecinct,enclosed} from '../src/game/precinctData';
import {HOME_POS,WING} from '../src/game/monasteryData';
import {GALLERY_BLUEPRINT,GALLERY_PLAN} from '../src/game/galleryData';
import {buildFloorFromBlueprint} from '../src/game/mapBlueprints';
import {createInitialFloors} from '../src/game/dungeonData';
import {PASSAGE} from '../src/game/wellPassage';
import {INFILL_PLACEMENTS,infillAt} from '../src/game/staticInfill';
import {BREACH} from '../src/game/world/caveData';
import {UNDERCROFT_BLUEPRINT,TWIN,DOOR,STAIR_TOP,STAIR_FOOT} from '../src/game/undercroft';
import {isPassable} from '../src/game/engine';
const docs=new URL('../docs/',import.meta.url),file=(n:string)=>new URL(n,docs);
const map=createPrecinct();
const places=SITES.map(s=>({id:s.id,name:s.name,latin:s.latin,x:s.x,y:s.y,w:s.w,h:s.h,...(s.more&&{more:s.more}),style:s.style,text:s.body,scriptorium:s.keys??[]}));
const extra=[
 {id:'studnaZahradni',name:'Zahradní studna',x:0,y:12},{id:'lavabo',name:'Kašna',x:12,y:25},{id:'brod',name:'Brod pod klášterem',x:-2,y:-20,w:3,h:3},{id:'muka',name:'Boží muka',x:-1,y:-9},{id:'vlk',name:'Doupě vlka',x:-1,y:-8},
 {id:'cesta',name:'Cesta do vsi',x:-41,y:29,w:1,h:2},{id:'mlyn',name:'Cesta k mlýnu',x:41,y:-15},
];
const core={
 schema:'subterra-core-map/1',frozen:'2026-12-27',tile:'3 × 3 m',axes:'x roste na východ, y na jih, Foculus začíná na 1,1',floor:PRECINCT,bounds:PLAN,walls:WALLS,reserve:RESERVE,
 anchors:{ladder:{x:LADDER.x,y:LADDER.y},postern:POSTERN,mainGate:MAIN_GATE,scrub:SCRUB,foculusHatch:{x:HOME_POS.hatch.x,y:HOME_POS.hatch.y}},
 underground:{patro1:{dx:HOME_POS.hatch.x-HOME_POS.cellar.x,dy:HOME_POS.hatch.y-HOME_POS.cellar.y},patro2:{dx:4,dy:-5},patro4:GALLERY_PLAN,patro5:{dx:GALLERY_PLAN.dx+TWIN.dx,dy:GALLERY_PLAN.dy+TWIN.dy},patro6:{dx:4+LACUS_ORIGIN.dx,dy:-5+LACUS_ORIGIN.dy},patro8:{dx:TUNNEL_PLAN.x,dy:TUNNEL_PLAN.y},patro10:{dx:SILVA_CAVE_PLAN.x,dy:SILVA_CAVE_PLAN.y},poznamka:'souřadnice patra + posun = souřadnice plánu'},
 surfaceExtensions:{patro7:{dx:PALUS_PLAN.x,dy:PALUS_PLAN.y},patro9:{dx:SILVA_PLAN.x,dy:SILVA_PLAN.y}},
 rooms:{patro:-1,poznamka:'místnosti mají stejné souřadnice jako plán, severní křídlo je v datech posunuté',severniKridlo:{dx:-WING.dx,dy:-WING.dy}},
 doors:HOME_DOORS.map(d=>({inside:d.inside,floor:d.floor,door:d.door,label:d.leave})),
 places,points:extra,
};
const old=existsSync(file('jadro-mapy.json'))?JSON.parse(readFileSync(file('jadro-mapy.json'),'utf8')):null;
if(old){
 const moved=old.places.filter((p:any)=>{const n=places.find(q=>q.id===p.id);return !n||['x','y','w','h'].some(k=>(n as any)[k]!==p[k]);}).map((p:any)=>p.id);
 if(moved.length){console.error('Zamčená místa se pohnula nebo zmizela: '+moved.join(', ')+'. Nic jsem nezapsal.');process.exit(1);}
}
writeFileSync(file('jadro-mapy.json'),JSON.stringify(core,null,1)+'\n');

// ---------- the picture
const T=18,TOP=96,px=(x:number)=>40+(x-PLAN.x0)*T,py=(y:number)=>TOP+(y-PLAN.y0)*T,o:string[]=[];
const built=new Set(['foculus','cella','hibernaculum','refectorium','kridlo','kostel']),green=new Set(['zahradaOsetrovny','zelna','sad','vinohrad']),water=new Set(['piscinaI','piscinaII','piscinaIII']);
const fill=(x:number,y:number)=>{
 const t=map.tiles[y-PLAN.y0][x-PLAN.x0],s=t.site;
 if(t.gate)return '#7b2a1d';if(s)return built.has(s)?'#c9826a':green.has(s)?'#b9cc97':water.has(s)||s==='morava'?'#a9c4cc':s==='brod'?'#cfd6c4':s==='athanor'?'#d98a4c':s==='cesta'||s==='mlyn'?'#7b2a1d':'#eadfc6';
 if(t.kind==='wall')return '#5a4936';if(t.kind==='monastery_up')return '#7b2a1d';
 if(t.silva)return x<=12?(t.kind==='floor'?'#f3e27a':'#c9b24a'):(t.kind==='floor'?'#a9c493':'#5f7f50');
 return ({path:'#e6d3a2',trail:'#e6d3a2',bed:'#93a56b',hedge:'#6f8a55',walk:'#dccfb4',tree:'#6f8d5c',wild:'#dfe2c4',bank:'#d8cfa8',grass:'#d3ddb6',pond:'#a9c4cc',scrub:t.kind==='bush_wall'?'#6d8353':'#b9c79a'} as Record<string,string>)[t.yard!]??'#f0f';
};
for(let y=PLAN.y0;y<=PLAN.y1;y++)for(let x=PLAN.x0;x<=PLAN.x1;){const c=fill(x,y);let n=1;while(x+n<=PLAN.x1&&fill(x+n,y)===c)n++;o.push(`<rect x="${px(x)}" y="${py(y)}" width="${n*T+.4}" height="${T+.4}" fill="${c}"/>`);x+=n;}
const txt=(x:number,y:number,s:string,z=13,w='normal',c='#2e1c10',a='middle')=>o.push(`<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" fill="${c}" text-anchor="${a}">${s}</text>`);
const plate=(x:number,y:number,s:string,z=14,w='bold')=>{const W=s.length*z*(s===s.toUpperCase()?.84:.64)+10;o.push(`<rect x="${px(x)-W/2}" y="${py(y)-z}" width="${W}" height="${z*1.35}" rx="4" fill="#fbf5e6" opacity=".88"/>`);txt(px(x),py(y),s,z,w);};
for(const s of SITES){
 if(s.id==='dvur'){o.push(`<rect x="${px(s.x)+T}" y="${py(s.y)+T}" width="${(s.w-2)*T}" height="${(s.h-2)*T}" fill="none" stroke="#6b5030" stroke-width="1"/>`);continue;}
 for(const [x,y,w,h] of [[s.x,s.y,s.w,s.h],...(s.more??[])])o.push(`<rect x="${px(x)}" y="${py(y)}" width="${w*T}" height="${h*T}" fill="none" stroke="${built.has(s.id)?'#7b2a1d':'#6b5030'}" stroke-width="${built.has(s.id)?4:1.6}"/>`);
 if(['ambit','athanor','brana'].includes(s.id))continue;
 const words=s.name.replace(' · ',' ').split(' '),room=s.w*T-6,big=s.id==='kostel'?22:built.has(s.id)||s.w>9?14:11.5;let lines=[s.name];
 if(s.name.length*big*.56>room&&words.length>1){const k=Math.ceil(words.length/2);lines=[words.slice(0,k).join(' '),words.slice(k).join(' ')];}
 const z=Math.min(big,...lines.map(l=>room/(l.length*.56)));lines.forEach((l,i)=>txt(px(s.x+s.w/2),py(s.y+s.h/2)+z*.35+(i-(lines.length-1)/2)*(z+2),l,+z.toFixed(1),built.has(s.id)||s.id==='kostel'?'bold':'normal'));
}
txt(px(0),py(-18.4),'řeka Morava',16,'normal','#4c6b75');plate(-1.5,11.9,'Klášterní zahrada');plate(8.5,14.8,'ARBORETUM');plate(18.6,15.2,'LES',18);txt(px(8.5),py(30),'Rajský dvůr',17,'bold');txt(px(8.5),py(23.8),'Ambit',12);plate(-3.6,-10.2,'Křoviny',12);plate(-39.1,30.2,'Brána',12);plate(-33,.6,'Hospodářský dvůr',12);
o.push(`<rect x="${px(RESERVE.x)}" y="${py(RESERVE.y)}" width="${RESERVE.w*T}" height="${RESERVE.h*T}" fill="none" stroke="#6b5030" stroke-width="2" stroke-dasharray="6 5"/>`);txt(px(RESERVE.x+RESERVE.w/2),py(RESERVE.y+RESERVE.h/2)+5,'volné místo',14);
const dots:[number,number,string][]=[[LADDER.x,LADDER.y,'1'],[-1,-9.6,'2'],[-1,-8,'3'],[3,-6,'4'],[POSTERN.x,POSTERN.y,'5'],[HOME_POS.hatch.x,HOME_POS.hatch.y,'6'],[MAIN_GATE.x,29.5,'7'],[-7.5,-7.5,'8'],[0,12,'9'],[BANK.x+PLAN.x0,BANK.y+PLAN.y0,'10']];
for(const [x,y,n] of dots){o.push(`<circle cx="${px(x+.5)}" cy="${py(y+.5)}" r="10" fill="#2e1c10"/>`);txt(px(x+.5),py(y+.5)+4.5,n,13,'bold','#fff');}
const W=80+map.width*T,by=py(PLAN.y1+1);
txt(W/2,42,'Klášter sv. Carbuncula · jádro mapy',30,'bold');txt(W/2,72,'nakresleno z dat hry · jeden čtverec = 3 × 3 m · sever nahoře · uzamčeno 27. 12. 2026',15,'normal','#6d5138');
['1  žebřík ze sklepa','2  boží muka','3  vlk','4  dveře severního křídla','5  branka ve zdi','6  poklop ve Foculu','7  hlavní brána, závora zevnitř','8  pec za zdí (athanor)','9  zahradní studna','10  brod: vstup do močálů'].forEach((k,i)=>txt(44+Math.floor(i/4)*300,by+28+(i%4)*24,k,16,'normal','#2e1c10','start'));
([['#c9826a','dá se dovnitř'],['#eadfc6','staveniště'],['#e6d3a2','cesta'],['#f3e27a','arboretum'],['#a9c493','les'],['#b9cc97','sad, vinice'],['#a9c4cc','voda'],['#5a4936','zeď']] as const).forEach(([c,s],i)=>{const x=965+(i%4)*145,y=by+20+Math.floor(i/4)*32;o.push(`<rect x="${x}" y="${y}" width="24" height="18" fill="${c}" stroke="#6b5030"/>`);txt(x+31,y+15,s,15,'normal','#2e1c10','start');});
writeFileSync(file('klaster-plan.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${by+110}" viewBox="0 0 ${W} ${by+110}" font-family="DejaVu Serif, Georgia, serif"><rect width="${W}" height="${by+110}" fill="#f9f2e1"/>${o.join('\n')}</svg>\n`);

// ---------- under the ground: the same plan, faded, with the floors laid over it where they really are
{
 const floors=createInitialFloors(1465),gallery=buildFloorFromBlueprint(GALLERY_BLUEPRINT),u=core.underground;
 const view={x0:-24,y0:-60,x1:21,y1:52},vx=px(view.x0),vy=py(view.y0),vw=(view.x1-view.x0)*T,vh=(view.y1-view.y0)*T,HEAD=251,FOOT=332;
 const under:string[]=[];
 const cell=(x:number,y:number,c:string,inset=0)=>under.push(`<rect x="${px(x)+inset}" y="${py(y)+inset}" width="${T-inset*2+.4}" height="${T-inset*2+.4}" fill="${c}"/>`);
 const dug=(f:typeof gallery,off:{dx:number;dy:number},paint:(x:number,y:number,kind:string)=>[string,number])=>f.tiles.forEach((r,y)=>r.forEach((t,x)=>{if(['wall','secret_wall','breachable_wall'].includes(t.kind)||infillAt(f.id,x,y)?.owner===false)return;const [c,inset]=paint(x,y,t.kind);cell(x+off.dx,y+off.dy,c,inset);}));
 // Lacus lies deepest of the authored floors, so it is laid first and the floors above paint over it
 dug(floors[LACUS]??buildFloorFromBlueprint(LACUS_BLUEPRINT),u.patro6,(x,y,k)=>[k==='cave_pool'?'#7fa6b5':'#c4b48a',0]);
 dug(floors[1],u.patro1,()=>['#c8702a',0]);
 dug(floors[2],u.patro2,(x,y)=>x===PASSAGE.crypt.x&&y>=PASSAGE.crypt.y0?['#a3322a',2]:['#6b3f8f',4]);
 dug(gallery,u.patro4,(x,y,k)=>x===PASSAGE.gallery.x&&y<=PASSAGE.gallery.y1?['#a3322a',2]:[k==='water'?'#1f5f8b':'#12877a',0]);
 dug(buildFloorFromBlueprint(UNDERCROFT_BLUEPRINT),u.patro5,()=>['#8a5a2b',0]);
 dug(buildFloorFromBlueprint(PALUS_TUNNEL_BP),u.patro8,()=>['#4d6b2f',0]);
 // the one square the drainage gallery shares with the well galleries
 cell(GALLERY_SEAM.x+u.patro4.dx,GALLERY_SEAM.y+u.patro4.dy,'#a3322a',2);
 for(const p of INFILL_PLACEMENTS){
  if(!p.owner||p.kind!=='door_locked')continue;
  const f=p.floor===4?gallery:floors[p.floor],off=p.floor===1?u.patro1:p.floor===2?u.patro2:u.patro4;
  const x=px(p.x+off.dx),y=py(p.y+off.dy),east=f.tiles[p.y]?.[p.x+1]?.kind!=='wall';
  under.push(east?`<path d="M${x+T/2} ${y+2} v${T-4}" stroke="#1d130b" stroke-width="3"/>`:`<path d="M${x+2} ${y+T/2} h${T-4}" stroke="#1d130b" stroke-width="3"/>`);
 }
 const g=PASSAGE.grate;under.push(`<path d="M${px(g.x+u.patro4.dx)-3} ${py(g.y+u.patro4.dy)+T/2} h${T+6}" stroke="#1d130b" stroke-width="5"/>`);
 const dot=(x:number,y:number,n:number)=>under.push(`<circle cx="${px(x+.5)}" cy="${py(y+.5)}" r="11" fill="#1d130b" stroke="#fff" stroke-width="2"/><text x="${px(x+.5)}" y="${py(y+.5)+5}" font-size="14" font-weight="bold" fill="#fff" text-anchor="middle">${n}</text>`);
 dot(LADDER.x,LADDER.y,1);dot(HOME_POS.hatch.x,HOME_POS.hatch.y,2);dot(floors[2].entryFromAbove!.x+u.patro2.dx,floors[2].entryFromAbove!.y+u.patro2.dy,3);
 dot(BREACH.x+u.patro2.dx,BREACH.y+u.patro2.dy,4);dot(g.x+u.patro4.dx,g.y+u.patro4.dy,5);dot(0,12,6);dot(DOOR.x+u.patro4.dx,DOOR.y+u.patro4.dy,7);dot(STAIR_FOOT.x+u.patro5.dx,STAIR_FOOT.y+u.patro5.dy,8);dot(STAIR_TOP.x+PLAN.x0,STAIR_TOP.y+PLAN.y0,9);
 dot(LACUS_CRYPT.x+u.patro2.dx,LACUS_CRYPT.y+u.patro2.dy,10);dot(SHAFT.x+PALUS_PLAN.x,SHAFT.y+PALUS_PLAN.y,11);dot(BANK.x+PLAN.x0,BANK.y+PLAN.y0,12);
 // The marsh reaches north of the core map: drawn faded, only the part the plan does not already have
 const marsh:string[]=[];
 PALUS_BP.rows.forEach((r,y)=>[...r].forEach((c,x)=>{const X=x+PALUS_PLAN.x,Y=y+PALUS_PLAN.y;if(Y>=PLAN.y0)return;marsh.push(`<rect x="${px(X)}" y="${py(Y)}" width="${T+.4}" height="${T+.4}" fill="${c==='#'?'#6d8353':c==='P'?'#6f95a3':c==='W'?'#a9c4cc':'#d3ddb6'}"/>`);}));
 const t=(x:number,y:number,s:string,z=16,w='normal',c='#1d130b')=>`<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" fill="${c}">${s}</text>`;
 const key=(x:number,y:number,c:string,s:string)=>`<rect x="${x}" y="${y-14}" width="18" height="18" fill="${c}"/>`+t(x+26,y,s);
 const head=t(14,34,'Podzemí pod klášterem',26,'bold')+t(14,58,'1 čtverec = 3 × 3 m · sever nahoře · povrch je vybledlý · kresleno z dat hry',15,'normal','#6d5138')
  +key(14,90,'#c8702a','Staré sklepy (1. patro)')+key(320,90,'#6b3f8f','Krypta (2. patro, hlouběji)')
  +key(14,118,'#12877a','Studniční chodby')+key(230,118,'#1f5f8b','voda')+key(320,118,'#a3322a','chodba z krypty ke studni')+key(14,146,'#8a5a2b','Pod kostelem: chodba, labyrint a krypta opatů')+key(14,174,'#c4b48a','Lacus Quercus (pod kryptou)')+key(320,174,'#7fa6b5','jeho hlubina')
  +key(14,202,'#4d6b2f','Odvodňovací štola (pod Moravou)')+t(14,230,'Černá čárka = nová zamčená mříž (11 fyzických)',14,'normal','#6d5138');
 const list=['1  žebřík ze sklepa do křovin','2  poklop ve Foculu','3  schody ze sklepů do krypty','4  průlom do jeskyně (generuje se, na plánu není)','5  mříž se závorou, poprvé jde otevřít jen od studny','6  zahradní studna','7  otevřené dveře ke kostelu (NONDUM TEMPUS)','8  schody z kostela, dole','9  schody z kostela, nahoře v chóru','10  poklop v kryptě k jezeru Lacus Quercus','11  šachta mezi močály a štolou','12  brod, vstup do močálů'];
 const bare=o.join('\n').replace(/<circle[^>]*\/>\s*<text[^>]*>[^<]*<\/text>/g,'')
   // the sheet above has its own heading, which the taller view would show across the marsh
   .replace(/<text[^>]*>(Klášter sv\. Carbuncula · jádro mapy|nakresleno z dat hry[^<]*)<\/text>/g,'');
 writeFileSync(file('podzemi-plan.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${HEAD+vh+FOOT}" viewBox="0 0 ${vw} ${HEAD+vh+FOOT}" font-family="DejaVu Serif, Georgia, serif"><rect width="${vw}" height="${HEAD+vh+FOOT}" fill="#f9f2e1"/>${head}<defs><clipPath id="podzemi-view"><rect x="0" y="${HEAD}" width="${vw}" height="${vh}"/></clipPath></defs><g clip-path="url(#podzemi-view)"><g transform="translate(${-vx} ${HEAD-vy})"><g opacity=".4">${marsh.join('')}${bare}</g>${under.join('')}</g></g>${list.map((s,i)=>t(14,HEAD+vh+30+i*26,s)).join('')}</svg>\n`);
}

// ---------- the brief: only the table is made here, the text around it is written by hand
const state:Record<string,string>={built:'hotové',found:'základy',cloister:'základy, arkády',church:'hotový',ruin:'zbytky',yard:'ohrada',well:'hotová',gate:'hotová',beds:'záhony',orchard:'stromy, úly',graves:'hroby a kostnice',pen:'přístřešek',barn:'hrubá stavba',vines:'hotový',pond:'hotový',pit:'hotová',athanor:'hotová'};
const table=['| id | Místo | Latinsky | x, y | velikost | Dnes | Ve Scriptoriu |','|---|---|---|---|---|---|---|',...SITES.map(s=>`| \`${s.id}\` | ${s.name} | ${s.latin} | ${s.x}, ${s.y} | ${s.w} × ${s.h} | ${state[s.style]} | ${(s.keys??[]).map(k=>`\`${k}\``).join(', ')||'nemá'} |`)].join('\n');
const brief=file('JADRO-MAPY.md');
if(existsSync(brief)){const t=readFileSync(brief,'utf8'),a='<!-- tabulka -->',b='<!-- /tabulka -->';if(t.includes(a)&&t.includes(b))writeFileSync(brief,t.slice(0,t.indexOf(a)+a.length)+'\n'+table+'\n'+t.slice(t.indexOf(b)));}
let free=0,inside=0;map.tiles.forEach((r,j)=>r.forEach((t,i)=>{if(isPassable(t)){free++;if(enclosed(i+PLAN.x0,j+PLAN.y0))inside++;}}));
console.log(`${SITES.length} míst, ${map.width} × ${map.height} polí, volných ${free}, z toho uvnitř zdí ${inside}`);
