import * as THREE from 'three';
import {makeMatte} from './matteMaterial';
import {buildSilvaLand} from './silvaTrails';
import {SILVA_GROUNDS,silvaAsset,type SilvaAsset} from './silvaData';
import type {FloorMap} from './types';
import {CELL_SIZE} from './gothicVaultGeo';
import {monasteryFootprint} from './monasteryExterior';

type V=[number,number,number];
const TAU=Math.PI*2;
const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k];
const sub=(a:V,b:V):V=>add(a,mul(b,-1));
const mix=(a:V,b:V,t:number):V=>add(mul(a,1-t),mul(b,t));
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:V):V=>mul(a,1/(Math.hypot(...a)||1));
const rng=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
const hex=(n:number):V=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const texture=(id:string):THREE.DataTexture=>{
 const n=128,buf=new Uint8Array(n*n*4),r=rng([...id].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),149));
 const palette:Record<string,number[]>={path:[0x7d6953,0x927c60,0xa18b70,0x6e5a48],leaves:[0x684a37,0x79563e,0x93704c,0xa37e58,0x624735],needles:[0x504433,0x67563c,0x796448,0x514333],soil:[0x483b30,0x584a3c,0x685747,0x40372c],moss:[0x4b4d35,0x5a5e3b,0x6c7047,0x79784e],slate:[0x4d5148,0x5e6256,0x73776a,0x848577],birch:[0xb9b8a5,0x99978c,0x767970,0x383c35,0x3e413b],beech:[0x656861,0x52564e,0x77796b,0x333e35],bark:[0x504237,0x392f28,0x6c5540,0x80705a],wood:[0x9d7750,0x6b5034,0xb08a61,0x4c3a2a],rock:[0x5d6055,0x42463e,0x74776a,0x868777],leaf:[0x996038,0x784727,0x495534,0xc1894f],needle:[0x35462e,0x4e5e37,0x627348,0x283c29],green:[0x42552e,0x637341,0x8c9155,0x35462b],fungi:[0x9f7756,0xc8ab80,0x76513b,0x533e2c]};
 const pal=palette[id]??palette.soil;
 const put=(x:number,y:number,c:number)=>{x=(x%n+n)%n;y=(y%n+n)%n;const i=(y*n+x)*4;buf[i]=c>>16&255;buf[i+1]=c>>8&255;buf[i+2]=c&255;buf[i+3]=255;};
 const pick=()=>pal[Math.floor(r()*pal.length)];
 const rect=(x:number,y:number,w:number,h:number,c:number)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)put(x+i,y+j,c);};
 const line=(x:number,y:number,dx:number,dy:number,w:number,c:number)=>{const count=Math.max(Math.abs(dx),Math.abs(dy),1);for(let i=0;i<=count;i++)rect(Math.round(x+dx*i/count),Math.round(y+dy*i/count),w,w,c);};
 for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4)rect(x,y,4,4,pal[r()<.65?0:r()<.6?1:2]);
 if(id==='birch'){
  for(let i=0;i<130;i++){const x=Math.floor(r()*n),y=Math.floor(r()*n),w=3+Math.floor(r()*24),h=1+Math.floor(r()*4);rect(x,y,w,h,pal[3+(i%2)]);if(i%3===0)rect(x+2,y+h,w-2,1,pal[2]);}
  for(let i=0;i<13;i++){const x=Math.floor(r()*n),y=Math.floor(r()*n);for(let j=0;j<20;j++)rect(x+Math.floor(Math.sin(j*.7)*3),y+j,2+Math.floor(r()*5),1,pal[3]);}
 }else if(id==='bark'||id==='beech'){
  for(let i=0;i<95;i++){let x=Math.floor(r()*n),y=Math.floor(r()*n),len=6+Math.floor(r()*40);for(let j=0;j<len;j++){if(j%5===0)x+=Math.floor(r()*3)-1;rect(x,y+j,id==='bark'?2:1,1,pal[1]);rect(x+1,y+j,1,1,pal[2]);}}
  if(id==='beech'){
   // Cloudy grey-green lichen and darker, torn bark scars, rather than a regular stripe.
   for(let i=0;i<47;i++){const x=Math.floor(r()*n),y=Math.floor(r()*n),w=3+Math.floor(r()*12),h=2+Math.floor(r()*8);
    for(let j=0;j<h;j++){const spread=Math.max(1,Math.floor(w*(.32+.68*Math.sin(Math.PI*(j+.5)/h))));rect(x+Math.floor((w-spread)/2)+Math.floor(Math.sin(j*.8)*2),y+j,spread,1,i%4===0?0x8a8b76:i%3===0?0x434d3b:0x626e53);}
   }
  }
  if(id==='beech')for(let i=0;i<30;i++)line(Math.floor(r()*n),Math.floor(r()*n),3+Math.floor(r()*8),Math.floor(r()*3)-1,1,pal[3]);
 }else if(id==='rock'||id==='slate'){
  for(let i=0;i<51;i++){const x=Math.floor(r()*n),y=Math.floor(r()*n),w=7+Math.floor(r()*24),h=3+Math.floor(r()*15);for(let j=0;j<h;j++)rect(x+Math.floor(j*.35),y+j,w-Math.floor(j*.3),1,pick());line(x,y,w,Math.floor(w*.22),1,pal[3]);line(x+2,y+h,w-2,Math.floor(w*.13),1,pal[0]);}
 }else if(id==='wood'){
  for(let i=0;i<25;i++){const x=Math.floor(r()*n);line(x,0,Math.floor(r()*5)-2,n,1,pick());}
 }else if(id==='leaves'||id==='path'||id==='needles'||id==='soil'||id==='moss'){
  const count=id==='leaves'?850:id==='needles'?840:id==='path'?410:420;
  for(let i=0;i<count;i++){const x=Math.floor(r()*n),y=Math.floor(r()*n),a=r()*TAU,len=id==='needles'?3+r()*8:2+r()*5,c=pick();
   if(id==='leaves'||id==='path'){const dx=Math.cos(a)*len,dy=Math.sin(a)*len;// Small leaf silhouettes, shadow and a warm broken upper edge.
    line(x+1,y+1,Math.round(dx),Math.round(dy),id==='leaves'?2:1,pal[4]??pal[3]);
    line(x,y,Math.round(dx),Math.round(dy),id==='leaves'?2:1,c);
    if(id==='leaves'&&i%3===0)put(x+Math.round(dx*.6),y+Math.round(dy*.6),pal[3]);}
   else if(id==='needles')line(x,y,Math.round(Math.cos(a)*len),Math.round(Math.sin(a)*len),1,c);
   else rect(x,y,2+Math.floor(r()*3),1+Math.floor(r()*3),c);
  }
  if(id==='path')for(let i=0;i<35;i++)rect(Math.floor(r()*n),Math.floor(r()*n),2,1,0x8e8067);
 }else for(let i=0;i<350;i++)rect(Math.floor(r()*n),Math.floor(r()*n),2,2,pick());
 const t=new THREE.DataTexture(buf,n,n);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;
};
type Batch={p:number[];uv:number[];color:number[]};
class GeometryWriter{
 batches=new Map<string,Batch>();
 pos:V=[0,0,0];rotation=0;scale=1;
 point(v:V):V{const c=Math.cos(this.rotation),s=Math.sin(this.rotation);return add(this.pos,mul([v[0]*c-v[2]*s,v[1],v[0]*s+v[2]*c],this.scale));}
 tri(m:string,a:V,b:V,c:V,uv:number[],shade=1,tint:V=[1,1,1]){let d=this.batches.get(m);if(!d){d={p:[],uv:[],color:[]};this.batches.set(m,d);}d.p.push(...this.point(a),...this.point(b),...this.point(c));d.uv.push(...uv);for(let i=0;i<3;i++)d.color.push(...mul(tint,shade));}
 quad(m:string,a:V,b:V,c:V,d:V,uv:number[]=[0,0,1,0,1,1,0,1],shade=1,tint:V=[1,1,1]){
  this.tri(m,a,b,c,[...uv.slice(0,4),...uv.slice(4,6)],shade,tint);this.tri(m,a,c,d,[...uv.slice(0,2),...uv.slice(4,8)],shade,tint);
 }
 tube(m:string,pts:V[],rads:number[],sides=7,tint:V=[1,1,1],mossBase=false){
  let rings:V[][]=[],vs=[0];for(let j=0;j<pts.length;j++){const dir=norm(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)]));const u=norm(cross(dir,Math.abs(dir[1])>.92?[1,0,0]:[0,1,0])),v=cross(dir,u);
   rings.push(Array.from({length:sides},(_,i)=>add(pts[j],mul(add(mul(u,Math.cos(i/sides*TAU)),mul(v,Math.sin(i/sides*TAU))),rads[j]*(1+.095*Math.sin(i*3.1+j*.7))))));if(j)vs.push(vs[j-1]+Math.hypot(...sub(pts[j],pts[j-1]))*.7);
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){const k=(i+1)%sides;this.quad(m,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],[i/sides,vs[j],(i+1)/sides,vs[j],(i+1)/sides,vs[j+1],i/sides,vs[j+1]],j===0?.81:1,mossBase&&j===0?[tint[0]*.78,tint[1]*1.12,tint[2]*.61]:tint);}
  const end=rings.length-1;for(let i=0;i<sides;i++)this.tri(m,rings[end][i],rings[end][(i+1)%sides],pts[end],[0,0,1,0,.5,.5],.8,tint);
 }
 blade(m:string,at:V,dir:V,w:number,l:number,tint:V=[1,1,1]){
  const axis=norm(dir),side=mul(norm(cross(axis,Math.abs(axis[1])>.95?[0,0,1]:[0,1,0])),w*.5),mid=add(at,mul(axis,l*.52)),tip=add(at,mul(axis,l));
  this.quad(m,at,add(mid,side),tip,sub(mid,side),[.5,0,1,.5,.5,1,0,.5],1,tint);
 }
}
function roots(w:GeometryWriter,m:string,r:()=>number,rad:number){
 for(let i=0;i<7;i++){const a=i/7*TAU+r()*.4,l=Math.min(1.75,rad*(2.0+r()*2.1)),p:V=[Math.cos(a),0,Math.sin(a)];w.tube(m,[[p[0]*rad*.3,rad*.62,p[2]*rad*.3],[p[0]*l*.43,rad*.25,p[2]*l*.43],[p[0]*l,.025,p[2]*l]],[rad*.42,rad*.22,.013],5);}
}
function tree(w:GeometryWriter,a:SilvaAsset,r:()=>number,far=false){
 const conifer=a.family==='spruce'||a.family==='fir',birch=a.family==='birch',oak=a.family==='oak',dead=birch&&a.variant===3;
 const giant=a.family==='beech'&&a.variant>=2,arch=a.family==='beech'&&a.variant>=4;
 const h=conifer?(a.variant?9.8:5.0):birch?[5.3,9.3,7.8,6.2][a.variant]:oak?11.2:[6.5,10.2,13.2,10.6,12.7,14.4][a.variant];
 const rad=conifer?(a.variant?.31:.17):birch?(a.variant?.21:.12):oak?.58:[.24,.39,.62,.47,.58,.77][a.variant];
 const bark=birch?'birch':conifer||oak?'bark':'beech',bend=birch&&a.variant===2?.76:.22;
 const pts:V[]=[[0,-.07,0],[.03,h*.085,.02],[(r()-.5)*.24,h*.23,-.08],[bend*.28,h*.43,-.15],[bend*.7,h*.72,.12],[bend,h*(dead?.87:1),-.14]];
 w.tube(bark,pts,[rad*1.42,rad*.98,rad*.86,rad*.66,rad*.36,dead?.075:.013],far?6:11,[1,1,1],giant||oak);if(!far)roots(w,bark,r,rad);
 if(conifer){
  const tiers=far?5:11;
  for(let level=0;level<tiers;level++){const t=level/tiers,y=h*(.22+t*.72),span=h*(.27*(1-t)+.025);const count=far?4:6;
   for(let j=0;j<count;j++){const angle=j/count*TAU+level*1.72,dir:V=[Math.cos(angle),0,Math.sin(angle)],side:V=[-dir[2],0,dir[0]];
    const base:V=[bend*t,y,0],mid=add(base,[dir[0]*span*.55,-span*.13,dir[2]*span*.55]),tip=add(base,[dir[0]*span,span*.06,dir[2]*span]);
    w.tube(bark,[base,mid,tip],[rad*.14,.028,.005],4);
    for(let k=1;k<=(far?3:6);k++){const f=k/(far?4:7),p=mix(mid,tip,f),len=span*(1-f)*.55+.10;
     for(const sign of [-1,1]){const direction=add(mul(dir,.45),mul(side,sign));const branch=add(p,mul(direction,len));branch[1]+=.11;
      w.blade('needle',p,sub(branch,p),len*.40,len*1.12,[.74+r()*.25,.82+r()*.16,.73+r()*.19]);
      if(!far)w.blade('needle',p,[direction[0],.25,direction[2]],len*.25,len*.86);
     }
    }
   }
  }
  return;
 }
 // The old beeches have low, heavy, crooked limbs forming a canopy over the road.
 if(giant||oak){
  const num=far?3:5;
  for(let i=0;i<num;i++){const a=i/num*TAU+r()*.45,dir:V=[Math.cos(a),0,Math.sin(a)],side:V=[-dir[2],0,dir[0]],base:V=[0,h*(.235+i*.043),0],span=h*(arch?.46:.34)*(.78+r()*.25),r0=rad*(.48-i*.035);
   const p=add(base,[dir[0]*span*.31,.75,dir[2]*span*.31]),q=add(base,[dir[0]*span*.7,1.30,dir[2]*span*.7]),end=add(base,[dir[0]*span,2.1,dir[2]*span]);
   w.tube(bark,[base,p,q,end],[r0,r0*.75,r0*.37,.022],far?5:8);
   for(let j=0;j<(far?2:5);j++){const st=mix(p,q,j/5),sign=j%2?1:-1,len=span*(.36+r()*.16),fork=add(st,add(mul(dir,len*.56),add(mul(side,len*.65*sign),[0,len*.63,0])));
    w.tube(bark,[st,mix(st,fork,.52),fork],[r0*.29,r0*.14,.009],5);
    if(!far)for(let k=0;k<4;k++){const at=mix(st,fork,.28+k*.18),tip=add(at,[dir[0]*.45+side[0]*(k%2?.32:-.32),.58+r()*.45,dir[2]*.45+side[2]*(k%2?.32:-.32)]);w.tube(bark,[at,tip],[.026,.004],4);if(r()<.4)w.blade('leaf',tip,[r()-.5,-.4,r()-.5],.1,.19);}
   }
  }
 }
 const branchCount=far?6:12;
 for(let j=0;j<branchCount;j++){
  const t=.32+j/branchCount*.58,base=mix(pts[2],pts[5],(t-.23)/.77);base[1]=h*t;
  const angle=j*2.399+r()*.6,dir:V=[Math.cos(angle),0,Math.sin(angle)],side:V=[-dir[2],0,dir[0]];
  const span=h*(birch?.25:oak?.41:.34)*(1-t*.58)*(.65+r()*.5),rise=span*(.46+r()*.6);
  const mid=add(base,add(mul(dir,span*.57),[0,rise*.46,0])),tip=add(base,add(mul(dir,span),[0,rise,0]));
  w.tube(bark,[base,mid,tip],[rad*(.31-t*.12),rad*.10,.008],5);
  for(let k=0;k<(far?2:3);k++){
   const start=mix(mid,tip,.06+k*.25),sign=k%2?1:-1,len=span*(.45-k*.05),fork=add(start,add(mul(dir,len*.48),add(mul(side,sign*len*.62),[0,len*.6,0])));
   w.tube(bark,[start,mix(start,fork,.54),fork],[.028,.015,.004],4);
   for(let n=0;n<(far?1:4);n++){
    const p=mix(start,fork,.35+n*.17),twig=add(p,[dir[0]*.25+side[0]*(n%2?.24:-.24),.32+ r()*.3,dir[2]*.25+side[2]*(n%2?.24:-.24)]);
    if(!far)w.tube(bark,[p,twig],[.012,.003],3);
    if(!dead&&r()<.67)for(let l=0;l<(far?2:5);l++){const at=mix(p,twig,r());w.blade('leaf',at,[r()-.5,-.35+r()*.5,r()-.5],.08+r()*.06,.13+r()*.13,[.85+r()*.15,.74+r()*.24,.65+r()*.25]);}
   }
  }
 }
 if(a.family==='beech'&&a.variant===3){
  w.tube(bark,[[0,0,0],[-.38,1.4,.15],[-.7,h*.58,.35],[-1.02,h*.91,.42]],[rad*.72,rad*.6,rad*.32,.025],7);
  for(let i=0;i<5;i++){const p:V=[-.7,h*(.45+i*.08),.3];w.tube(bark,[p,add(p,[-.65,.45,(i%2?1:-1)*.55]),add(p,[-1.2,.95,(i%2?1:-1)*1.0])],[.075,.035,.008],5);}
 }
}
function rock(w:GeometryWriter,r:()=>number,center:V,width:number,height:number,depth:number,moss:boolean){
 const sides=6, rings:V[][]=[];for(let j=0;j<3;j++){const f=[.8,1,.58][j],y=[.015,height*.47,height][j];rings.push(Array.from({length:sides},(_,i)=>{const a=i/sides*TAU;return add(center,[Math.cos(a)*width*f*(.79+r()*.35),y*(.83+r()*.17),Math.sin(a)*depth*f*(.78+r()*.38)]);}));}
 for(let j=0;j<2;j++)for(let i=0;i<sides;i++){const k=(i+1)%sides;w.quad('rock',rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],[i*.33,j*.5,(i+1)*.33,j*.5,(i+1)*.33,(j+1)*.5,i*.33,(j+1)*.5],.75+r()*.25);}
 const top=add(center,[0,height*.93,0]);for(let i=0;i<sides;i++)w.tri(moss&&i%3!==0?'moss':'rock',rings[2][i],rings[2][(i+1)%sides],top,[0,0,1,0,.5,1],.85+r()*.15);
}
function prop(w:GeometryWriter,a:SilvaAsset,r:()=>number){
 const f=a.family,v=a.variant;
 if(['birch','beech','oak','spruce','fir'].includes(f)){tree(w,a,r);return;}
 if(f==='shrine'){
  // Weathered roadside stone marker, deliberately no new interactable or loot.
  const box=(cx:number,cy:number,cz:number,hx:number,hy:number,hz:number,m='rock')=>{
   const a:V=[cx-hx,cy-hy,cz-hz],b:V=[cx+hx,cy-hy,cz-hz],c:V=[cx+hx,cy+hy,cz-hz],d:V=[cx-hx,cy+hy,cz-hz],e:V=[cx-hx,cy-hy,cz+hz],f:V=[cx+hx,cy-hy,cz+hz],g:V=[cx+hx,cy+hy,cz+hz],h:V=[cx-hx,cy+hy,cz+hz];
   w.quad(m,a,d,c,b);w.quad(m,e,f,g,h);w.quad(m,a,e,h,d);w.quad(m,b,c,g,f);w.quad(m,d,h,g,c);
  };
  box(0,.12,0,.4,.12,.32);box(0,.35,0,.3,.11,.25);box(0,.83,0,.18,.45,.17);box(0,1.25,0,.28,.10,.22);
  box(0,1.57,0,.075,.28,.075);box(0,1.65,0,.25,.065,.075);
  for(let i=0;i<5;i++)rock(w,r,[(r()-.5)*.65,.23,(r()-.5)*.44],.12,.06,.10,true);
  return;
 }
 if(f==='rock'){const h=[.6,1.65,.78,.62,.18,.23,.95,1.3][v];rock(w,r,[0,0,0],v===5?.26:.67,h,.47,v!==0&&v!==4);if([3,5,6,7].includes(v))for(let i=0;i<3;i++)rock(w,r,[(r()-.5)*1.45,0,(r()-.5)*1.2],.24+r()*.24,h*(.3+r()*.55),.28,true);return;}
 if(f==='stump'){const rad=.29+v*.08,h=.38+v*.13;roots(w,v===0?'birch':'bark',r,rad);w.tube(v===0?'birch':'bark',[[0,0,0],[.02,h*.58,.03],[.06,h,.01]],[rad*1.16,rad*.87,rad*.8],9);const c:V=[.06,h+.012,.01];for(let ring=0;ring<5;ring++)for(let i=0;i<12;i++){const aa=i/12*TAU,bb=(i+1)/12*TAU,q=(a:number,s:number):V=>add(c,[Math.cos(a)*rad*s*.79,0,Math.sin(a)*rad*s*.79]);w.quad('wood',q(aa,ring/5),q(bb,ring/5),q(bb,(ring+1)/5),q(aa,(ring+1)/5),undefined,ring%2?.74:1);}return;}
 if(f==='log'){w.tube(v===0?'birch':'bark',[[-1.16,.22,0],[-.24,.31,.06],[1.08,.24,-.08]],[.24,.28,.19],8);for(let i=0;i<4;i++){const p:V=[-.7+i*.42,.29,.02];w.tube('bark',[p,add(p,[.21,.2,(i%2?1:-1)*.34])],[.08,.018],5);}for(let i=0;i<9;i++)rock(w,r,[-.9+i*.21,.40+r()*.06,-.07],.11,.07,.17,true);return;}
 if(f==='root'||f==='twigs'||f==='shrub'){
  const count=f==='root'?(v===3?8:5):f==='shrub'?8:4+v*3;
  for(let i=0;i<count;i++){const a=r()*TAU,l=.24+r()*(f==='root'?1.0:.7),p:V=[Math.cos(a)*l,0,Math.sin(a)*l],h=f==='shrub'?.45+r()*.64:f==='root'?.15:.06;
   const tip=add(p,[0,h,.04]),start:V=[(r()-.5)*.24,.025,(r()-.5)*.24];w.tube(f==='twigs'&&v===1?'birch':'bark',[start,mix(start,tip,.52).map((q,j)=>j===1?q+h*.25:q) as V,tip],[f==='root'?.08:.027,.025,.006],5);
   if(f==='shrub')for(let j=0;j<4;j++){const at=mix(start,tip,.25+j*.18);w.tube('bark',[at,add(at,[(r()-.5)*.36,.21,(r()-.5)*.36])],[.012,.004],3);if(v)w.blade('leaf',at,[r()-.5,.2,r()-.5],.11,.18);}
  }return;
 }
 if(f==='fern'){for(let i=0;i<9;i++){const a=i/9*TAU+r()*.2,d:V=[Math.cos(a),0,Math.sin(a)],s:V=[-d[2],0,d[0]],l=.35+r()*.38;let old:V=[0,.03,0];for(let j=1;j<=7;j++){const t=j/7,p:V=[d[0]*l*t,.04+Math.sin(t*Math.PI*.80)*l*.56,d[2]*l*t];w.blade(v?'leaf':'green',old,sub(p,old),.018,Math.hypot(...sub(p,old)));for(const sign of [-1,1])w.blade(v?'leaf':'green',p,add(mul(d,.5),mul(s,sign)),.045,(1-t*.75)*.18);old=p;}}return;}
 if(f==='moss'){for(let i=0;i<9;i++)rock(w,r,[(r()-.5)*.75,0,(r()-.5)*.75],.14+r()*.20,v?.12:.045,.16+r()*.14,true);return;}
 if(f==='fungi')for(let i=0;i<6;i++){const x=(r()-.5)*.56,z=(r()-.5)*.56,h=.10+r()*.22;w.tube('wood',[[x,0,z],[x,h,z]],[.038,.021],5);w.tube('fungi',[[x,h*.83,z],[x,h,z],[x,h+.07,z]],[.10,.14,.045],7);}
}
/** Bake diffuse terrain transitions and contact shadows into one compact
 * pixel atlas. Adjacent tile borders share the same blend; no shader passes. */
function terrainAtlas(map:FloorMap,land:ReturnType<typeof buildSilvaLand>){
 const N=Math.max(8,Math.min(96,Math.floor(4096/Math.max(map.width,map.height)))),W=map.width*N,H=map.height*N,buf=new Uint8Array(W*H*4);
 const mats=new Map(SILVA_GROUNDS.map(g=>[g.id,texture(g.id)]));
 const fract=(v:number)=>((v%128)+128)%128;
 const sample=(x:number,y:number,gx:number,gy:number):V=>{
  const tile=map.tiles[y]?.[x],m=mats.get(tile?.silva?.ground==='path'?'leaves':tile?.silva?.ground??'leaves')!;
  const b=m.image.data as Uint8Array,i=(fract(gy*2)*128+fract(gx*2))*4;return [b[i],b[i+1],b[i+2]];
 };
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const tile=map.tiles[y][x];if(!tile.silva)continue;
  const shade=tile.kind==='bush_wall'||tile.kind==='wall'?.16:.0;const pathEdge=land.edgeForCell(x,y);
  for(let py=0;py<N;py++)for(let px=0;px<N;px++){
   const gx=x*N+px,gy=y*N+py,fx=(px+.5)/N,fy=(py+.5)/N;
   const noise=Math.sin(gx*.19+Math.cos(gy*.15)*1.6)*.035+Math.cos(gy*.21+gx*.11)*.025;
   const edge=.20+noise;
   const dx=fx<edge?-1:fx>1-edge?1:0,dy=fy<edge?-1:fy>1-edge?1:0;
   const a=dx?Math.max(0,.5-(dx===-1?fx:1-fx)/edge*.5):0,b=dy?Math.max(0,.5-(dy===-1?fy:1-fy)/edge*.5):0;
   const nx=map.tiles[y]?.[x+dx]?.silva?x+dx:x,ny=map.tiles[y+dy]?.[x]?.silva?y+dy:y;
   let c=mix(mix(sample(x,y,gx,gy),sample(nx,y,gx,gy),a),mix(sample(x,ny,gx,gy),sample(nx,ny,gx,gy),a),b);
   // Instead of a square path tile, use actual distance to the smoothed
   // centreline, with a leaf-strewn shoulder and slightly wandering edges.
   const d=pathEdge(x+fx,y+fy)+noise*.7;
   const t=Math.max(0,Math.min(1,(.075-d)/.16)),pathMix=t*t*(3-2*t);
   if(pathMix>0){const p=mats.get('path')!.image.data as Uint8Array,i=(fract(gy*2)*128+fract(gx*2))*4;c=mix(c,[p[i],p[i+1],p[i+2]],pathMix*.91);}
   const sh=1-shade*Math.max(0,1-Math.hypot(fx-.5,fy-.5)*2.1);
   const at=(gy*W+gx)*4;buf[at]=c[0]*sh;buf[at+1]=c[1]*sh;buf[at+2]=c[2]*sh;buf[at+3]=255;
  }
 }
 for(const tex of mats.values())tex.dispose();
 const t=new THREE.DataTexture(buf,W,H);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
export function buildSilvaForest(root:THREE.Group,map:FloorMap){
 const w=new GeometryWriter(),textures:THREE.Texture[]=[],time={value:0};let cells=0;const land=buildSilvaLand(map);
 const ground=(x:number,z:number)=>land.height(x/CELL_SIZE,z/CELL_SIZE);
 const anchor=(x:number,z:number)=>{w.pos=[x,.012+ground(x,z),z];};
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const tile=map.tiles[y][x],s=tile.silva;if(!s)continue;cells++;
  const r=rng(s.seed??(x*17131+y*4111+417));const cx=(x+.5)*CELL_SIZE,cz=(y+.5)*CELL_SIZE;
  w.pos=[cx,.008,cz];w.scale=1;w.rotation=0;const m=CELL_SIZE/2;
  const u=x/map.width,v=y/map.height,du=1/map.width,dv=1/map.height;
  const Q=8;
  const vertices=Array.from({length:Q+1},(_,j)=>Array.from({length:Q+1},(_,i):V=>{const px=-m+i/Q*CELL_SIZE,pz=-m+j/Q*CELL_SIZE;return [px,ground(cx+px,cz+pz),pz];}));
  for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const u0=u+du*i/Q,v0=v+dv*j/Q,u1=u0+du/Q,v1=v0+dv/Q;w.quad('terrain',vertices[j][i],vertices[j+1][i],vertices[j+1][i+1],vertices[j][i+1],[u0,v0,u0,v1,u1,v1,u1,v0],1);}
  anchor(cx,cz);
  const a=silvaAsset(s.asset),blocked=tile.kind==='bush_wall'||tile.kind==='wall';
  if(a){w.scale=s.scale??1;w.rotation=(s.rotation??r()*360)*Math.PI/180;
    // Keep the walkable centre clear even for a decorative tree; blocked cells own their centre.
    if(!blocked){const side=r()>.5?1:-1;let px=cx+side*1.04,pz=cz+(r()-.5)*1.4;if(land.edge(px/CELL_SIZE,pz/CELL_SIZE)<.04){px=cx-side*1.12;pz=cz+.94;}anchor(px,pz);if(a.blocking)w.scale*=.52;}
    prop(w,a,r);
  }
  if(!blocked&&!a&&s.density==='sparse'&&s.ground!=='path'&&r()<.65){anchor(cx+(r()>.5?1:-1)*1.16,cz+(r()>.5?1:-1)*1.06);w.scale=.58+r()*.13;w.rotation=r()*TAU;tree(w,silvaAsset(r()<.7?'birch_young':'beech_young')!,r,true);}
  const count=s.density==='clearing'?2:s.density==='sparse'?3:4;
  for(let j=0;j<count;j++){const px=cx+(j%2?1:-1)*(.94+r()*.38),pz=cz+(r()-.5)*2.5;
   if(land.edge(px/CELL_SIZE,pz/CELL_SIZE)<.035)continue;anchor(px,pz);w.scale=.45+r()*.38;w.rotation=r()*TAU;const detail=silvaAsset(['fern_green','moss_pad','twigs_small','rock_rubble','fungi_cluster'][Math.floor(r()*5)])!;prop(w,detail,r);}
  if(blocked&&!a){anchor(cx,cz);w.scale=.8;w.rotation=r()*TAU;prop(w,silvaAsset('shrub_bare')!,r);}
 }
 if(!cells)return null;
 // Distant trunks need a continuous surface all the way to the fog, not the
 // bright edge of the old 90 m clearing plane.
 w.pos=[0,0,0];w.scale=1;w.rotation=0;
 const firstY=map.tiles.findIndex(row=>row.some(t=>t.silva))*CELL_SIZE;
 // Low rolling slope continues beyond the playable area, hiding the old
 // flat horizon. Inside the map it is just the original ground fallback.
 const farGround=(x:number,z:number)=>{
  const d=Math.max(0,-x,x-map.width*CELL_SIZE,z-map.height*CELL_SIZE);
  const fade=Math.min(1,d/12);return -.024+fade*fade*(1.9+.9*Math.sin(x*.13+z*.10)+.65*Math.cos(z*.17-x*.09));
 };
 for(let z=firstY;z<map.height*CELL_SIZE+42;z+=3)for(let x=-36;x<map.width*CELL_SIZE+36;x+=3){
  const pt=(px:number,pz:number):V=>[px,farGround(px,pz),pz];w.quad('leaves',pt(x,z),pt(x,z+3),pt(x+3,z+3),pt(x+3,z),[x/3,z/3,x/3,z/3+1,x/3+1,z/3+1,x/3+1,z/3],.83);
 }
 // Forest continues outside the playable border; simplified branches, no colliders.
 for(let y=Math.max(0,map.tiles.findIndex(row=>row.some(t=>t.silva)));y<=map.height+5;y+=2)for(let x=-5;x<=map.width+5;x+=2){
  if(x>=0&&x<map.width&&y<map.height)continue;
  const near=map.tiles[Math.min(map.height-1,Math.max(0,y))]?.[Math.min(map.width-1,Math.max(0,x))]?.silva;if(!near)continue;
  const r=rng(x*17913+y*6173),a=silvaAsset(['birch_tall','beech_old','spruce_tall','fir_tall'][Math.floor(r()*4)])!;
  w.pos=[(x+.5+(r()-.5)*1.4)*CELL_SIZE,0,(y+.5+(r()-.5)*1.4)*CELL_SIZE];if(monasteryFootprint(w.pos[0],w.pos[2])||(w.pos[0]>=0&&w.pos[0]<map.width*CELL_SIZE&&w.pos[2]<map.height*CELL_SIZE))continue;w.pos[1]=farGround(w.pos[0],w.pos[2]);w.rotation=r()*TAU;w.scale=.8+r()*.4;tree(w,a,r,true);
 }
 const group=new THREE.Group();group.name='SILVA · matný 3D les';
 for(const [id,b] of w.batches){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.color,3));g.computeVertexNormals();g.computeBoundingSphere();
  const tex=id==='terrain'?terrainAtlas(map,land):texture(id);textures.push(tex);
  const mat=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,metalness:0,side:THREE.DoubleSide});
  if(['leaf','needle','green','birch','bark','beech'].includes(id)){mat.onBeforeCompile=shader=>{shader.uniforms.silvaTime=time;shader.vertexShader='uniform float silvaTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n float sway = clamp(position.y*.19,0.,1.); transformed.x += sin(silvaTime*.9+position.x*.57+position.z*.42)*.045*sway; transformed.z += cos(silvaTime*.68+position.z*.6)*.025*sway;');};mat.customProgramCacheKey=()=> 'silva-wind-v1';}
  makeMatte(mat);
  const mesh=new THREE.Mesh(g,mat);mesh.name='SILVA '+id;group.add(mesh);
 }
 // Light drizzle only in the forest: one batched, camera-relative line mesh.
 const rainCount=180,rainRng=rng(12581),drops=Array.from({length:rainCount},()=>[rainRng()*18-9,rainRng()*8,rainRng()*18-9]);
 const rainPositions=new Float32Array(rainCount*6),rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
 const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xb4c6c7,transparent:true,opacity:.26,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;group.add(rain);
 // A small pooled mesh of drifting leaves. No objects/allocations per leaf frame;
 // only visible in Silva, fades into the ground and never participates in game rules.
 const lr=rng(39109),leafCount=26,leafPositions=new Float32Array(leafCount*18),leafColors=new Float32Array(leafCount*18);
 const leafSeeds=Array.from({length:leafCount},()=>[lr()*16-8,lr()*6,lr()*16-8,lr()*TAU,.028+lr()*.038]);
 const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.BufferAttribute(leafPositions,3));
 for(let i=0;i<leafCount;i++){const c=new THREE.Color([0x795139,0x9a7448,0x6d573c][i%3]);for(let j=0;j<6;j++)leafColors.set([c.r,c.g,c.b],i*18+j*3);}
 leafGeo.setAttribute('color',new THREE.BufferAttribute(leafColors,3));
 const drifting=new THREE.Mesh(leafGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.83,depthWrite:false}));drifting.frustumCulled=false;drifting.visible=false;group.add(drifting);
 root.add(group);group.userData.silvaTextures=textures;
 return {update:(t:number,x=0,z=0,wet=false,inside=false)=>{time.value=t;rain.visible=wet;
 drifting.visible=inside;
 if(inside){
  for(let i=0;i<leafSeeds.length;i++){
   const [dx,dy,dz,phase,sz]=leafSeeds[i],h=((dy-t*(.24+i%4*.04))%6+6)%6,px=x+(((dx-x+Math.sin(t*.48+phase)*.72+8)%16+16)%16-8),pz=z+(((dz-z+Math.cos(t*.32+phase)*.48+8)%16+16)%16-8);
   const py=h+ground(px,pz),a=t*.92+phase,b=Math.sin(t*.74+phase)*sz,ux=Math.cos(a)*sz,uz=Math.sin(a)*sz;
   leafPositions.set([px-ux,py,pz-uz,px+b,py+sz,pz-b,px+ux,py,pz+uz,px-ux,py,pz-uz,px+ux,py,pz+uz,px-b,py-sz,pz+b],i*18);
  }
  leafGeo.attributes.position.needsUpdate=true;
 }if(wet){rain.position.set(x,0,z);for(let i=0;i<drops.length;i++){const [dx,dy,dz]=drops[i],y=((dy-t*5.2)%8+8)%8;rainPositions.set([dx,y,dz,dx-.055,y+.28,dz+.018],i*6);}rainGeo.attributes.position.needsUpdate=true;}},cells,triangles:[...w.batches.values()].reduce((s,b)=>s+b.p.length/9,0)};
}
