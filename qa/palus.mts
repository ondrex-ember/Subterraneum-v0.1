import {writeFileSync} from 'node:fs';
import {PALUS_BP,PALUS_TUNNEL_BP,PALUS_ENTRY,SHAFT,SHAFT_BOTTOM,TUNNEL_SEAM} from '../src/game/palusData';
const w=980,h=850,items:string[]=[];
const label=(x:number,y:number,t:string,size=14,color='#d8cfb4')=>items.push(`<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" fill="${color}">${t}</text>`);
const map=(rows:string[],x0:number,y0:number,s:number)=>{
 for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
  const c=rows[y][x],fill=c==='#'?'#253329':c==='P'?'#3f646b':c==='W'?'#719799':'#a0a17b';
  items.push(`<rect x="${x0+x*s}" y="${y0+y*s}" width="${s-.2}" height="${s-.2}" fill="${fill}"/>`);
 }
};
const pin=(x:number,y:number)=>items.push(`<circle cx="${x}" cy="${y}" r="6" fill="#e7ad6b" stroke="#1b211e" stroke-width="2"/>`);
label(36,43,'PALUS MORAVAE · PROTOTYP',25);label(36,68,'Půdorysy z herních dat • 1 pole = 3 m • sever nahoře',14);
label(36,102,'P7 · povrch',19);map(PALUS_BP.rows,36,117,13);
const x=(n:number)=>36+(n+.5)*13,y=(n:number)=>117+(n+.5)*13;
pin(x(SHAFT.x),y(SHAFT.y));label(x(SHAFT.x)+12,y(SHAFT.y)-7,'Šachta',14,'#f8e9be');
pin(x(PALUS_ENTRY.x),y(PALUS_ENTRY.y));label(36,692,'Vstup od brodu — P−2 (46,3)',16);
label(36,722,'Morava →',16,'#a8c7c8');label(36,748,'Most vede přes souvislé řečiště',14);
label(610,102,'P8 · podzemí',19);map(PALUS_TUNNEL_BP.rows,610,117,10);
pin(610+(SHAFT_BOTTOM.x+.5)*10,117+(SHAFT_BOTTOM.y+.5)*10);label(754,154,'Pata šachty',15);
pin(610+(TUNNEL_SEAM.x+.5)*10,117+(TUNNEL_SEAM.y+.5)*10);label(754,739,'P4 → P5',16);
label(754,758,'Studniční chodby',13);label(754,776,'a krypta pod kostelem',13);
label(36,808,'Povrch 120 × 126 m • Pevná štola pod řekou • Bez změn jádra mapy',15);
writeFileSync(new URL('../docs/palus-plan.svg',import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#151d1a"/>${items.join('')}</svg>`);
