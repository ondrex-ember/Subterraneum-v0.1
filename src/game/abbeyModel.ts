/** GOLDEN (docs/MODEL-KLASTERA.md): the living model of the abbey, a miniature built from the same data as the
 * grounds. The places come from SITES, the ground, the walls, the trees and the ways from the squares of the map
 * (with whatever the editor has painted into them), the water from the state of the ponds. A change there is a
 * change here, nothing is drawn twice.
 *
 * Pure three.js: no page, no storage, no game state beyond what `AbbeyState` names. Everything but the church and the
 * smoke is one mesh with colours on its corners, so a miniature costs a draw or two wherever it is put. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {MAIN_GATE,PLAN,PRECINCT_H,PRECINCT_W,SITES,YARD_GATES,gateOpen,type Site,type SiteStyle} from './precinctData';
import {PONDS,basinOf,slope,type PondState} from './ponds';
import {cemeterySquare,BIRCHES,HIGH_CROSS} from './cemeteryData';
import {gateSquare} from './shelterData';
import type {DungeonTile,FloorMap} from './types';

/** Metres of the model for one square of the map (3 m): about 1 : 273, the whole plan a little over a metre. */
export const MODEL_SQUARE=.011;
/** Model metres for a real metre along the ground, and upwards: heights a little taller, to be read from a chair. */
export const MODEL_PER_M=MODEL_SQUARE/3,MODEL_UP=MODEL_PER_M*1.4;
/** The board: how wide and deep it is and how high its ground lies over what it stands on. */
export const MODEL_BOARD={w:PRECINCT_W*MODEL_SQUARE+.024,d:PRECINCT_H*MODEL_SQUARE+.024,ground:.02} as const;

/** A point of the plan (squares, whole numbers are corners) on the model, whose middle is its origin. */
export const modelSpot=(x:number,y:number)=>({x:(x-PLAN.x0-PRECINCT_W/2)*MODEL_SQUARE,z:(y-PLAN.y0-PRECINCT_H/2)*MODEL_SQUARE});
/** And back. */
export const planSpot=(x:number,z:number)=>({x:x/MODEL_SQUARE+PRECINCT_W/2+PLAN.x0,y:z/MODEL_SQUARE+PRECINCT_H/2+PLAN.y0});

export interface AbbeyState {
 /** The grounds as the game has them (floor -2). */
 map:FloorMap;
 ponds?:PondState;
 snow:boolean;
}
/** Changes when the model has to be built again; cheap enough to be asked every frame. */
export function abbeyKey(s:AbbeyState):string{
 return [s.map.revision??'',gateOpen(s.map)?1:0,s.snow?1:0,...(s.ponds?.level??PONDS.map(p=>p.full)).map(l=>Math.round(l*20))].join(',');
}

/** A place of the model that can be named: its middle, the height of what stands there, and its words. */
export interface AbbeyMark {id:string;name:string;latin:string;body:string;style:SiteStyle;x:number;z:number;top:number;
 /** Triangles built for it: none would mean the place has no shape. */
 triangles:number}
export interface AbbeyModel {
 group:THREE.Group;
 marks:AbbeyMark[];
 /** Smoke over the Foculus while its hearth burns. */
 update(time:number,hearth:boolean):void;
 dispose():void;
}
export interface AbbeyOptions {
 sites?:readonly Site[];
 /** The church of the grounds in small; until it comes, and without it, a plain one stands there. */
 church?:()=>Promise<THREE.Object3D|null>;
 /** How bright the model is of itself, 0 to 1: a dim room needs more, a viewer with its own lamps less. */
 selfLit?:number;
}

const SNOW=0xdfe6ee;
const C={earth:0x8a6f4d,path:0xa88a62,trail:0x8a7050,walk:0xa69a86,grass:0x587539,wild:0x636f3a,scrub:0x58632f,bank:0xa89167,
 bed:0x4a3524,wood:0x6b4a2c,pale:0x9a7a4e,stone:0x9d9484,dark:0x6e665a,wall:0xb0a38c,roof:0x7e3b2a,slate:0x4f4a48,thatch:0xb99a54,
 straw:0xc9a95c,water:0x46707e,ice:0xa9c0cc,mud:0x5a4a33,leaf:0x3f5c2c,leaf2:0x56752f,conifer:0x2f4a2c,hedge:0x3d5a2d,herb:0x6f8f3c,
 brick:0x8a4a35,glow:0xff9a3c,glass:0x86a7a6,iron:0x3a3638,white:0xe8e2d4,forest:0x4d4d2c};
const hash=(a:number,b:number,c=0)=>{let n=(Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,2147483647))>>>0;n=Math.imul(n^(n>>>13),1274126177)>>>0;return ((n^(n>>>16))>>>0)/4294967296;};

/** Colour on the corners, and a share of it given off by itself. */
function selfLitMaterial(self:number):THREE.MeshLambertMaterial{
 const m=new THREE.MeshLambertMaterial({vertexColors:true});
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*${self.toFixed(3)};`);
 };
 m.customProgramCacheKey=()=>'abbey-'+self.toFixed(3);
 return m;
}

/** Gathers coloured pieces, all in the metres of the model. */
function pile(){
 const geos:THREE.BufferGeometry[]=[],color=new THREE.Color();let triangles=0,top=0;
 const add=(g:THREE.BufferGeometry,hex:number,x=0,y=0,z=0,ry=0)=>{
  const o=g.index?g.toNonIndexed():g;if(o!==g)g.dispose();
  o.deleteAttribute('uv');if(ry)o.rotateY(ry);o.translate(x,y,z);
  if(!o.getAttribute('normal'))o.computeVertexNormals();
  const p=o.getAttribute('position'),a=new Float32Array(p.count*3);color.setHex(hex);
  for(let i=0;i<p.count;i++){a[i*3]=color.r;a[i*3+1]=color.g;a[i*3+2]=color.b;top=Math.max(top,p.getY(i));}
  o.setAttribute('color',new THREE.BufferAttribute(a,3));geos.push(o);triangles+=p.count/3;
 };
 return {geos,add,count:()=>triangles,
  /** Starts counting the height anew and says what it was. */
  measure(){const was=top;top=0;return was;}};
}

/** A roof of two slopes over a rectangle, its ridge along the longer side. */
function gable(w:number,h:number,d:number):THREE.BufferGeometry{
 const along=w>=d,a=(along?w:d)/2,b=(along?d:w)/2;
 const P=(u:number,y:number,v:number)=>along?[u,y,v]:[v,y,-u];
 const A=P(-a,0,b),B=P(a,0,b),C_=P(a,h,0),D=P(-a,h,0),E=P(a,0,-b),F=P(-a,0,-b);
 const v=[...A,...B,...C_,...A,...C_,...D, ...E,...F,...D,...E,...D,...C_, ...B,...E,...C_, ...F,...A,...D];
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();
 return g;
}

export function buildAbbeyModel(state:AbbeyState,options:AbbeyOptions={}):AbbeyModel{
 const {map,ponds,snow}=state,sites=options.sites??SITES;
 const group=new THREE.Group();group.name='abbey-model';
 const P=pile(),S=MODEL_SQUARE,U=MODEL_UP,G=MODEL_BOARD.ground;
 const own:{dispose():void}[]=[];
 const snowed=(hex:number,k=.8)=>snow?new THREE.Color(hex).lerp(new THREE.Color(SNOW),k).getHex():hex;
 const roofOf=(hex:number)=>snowed(hex,.86);
 /** Places are given in squares of the plan, sizes in squares along the ground and in real metres upwards. */
 const box=(x:number,y:number,w:number,d:number,h:number,hex:number,lift=0,ry=0)=>{const p=modelSpot(x,y);P.add(new THREE.BoxGeometry(w*S,h*U,d*S),hex,p.x,G+lift*U+h*U/2,p.z,ry);};
 const cyl=(x:number,y:number,rt:number,rb:number,h:number,hex:number,n=7,lift=0)=>{const p=modelSpot(x,y);P.add(new THREE.CylinderGeometry(rt*S,rb*S,h*U,n),hex,p.x,G+lift*U+h*U/2,p.z);};
 const cone=(x:number,y:number,r:number,h:number,hex:number,n=5,lift=0,ry=0)=>{const p=modelSpot(x,y);P.add(new THREE.ConeGeometry(r*S,h*U,n),hex,p.x,G+lift*U+h*U/2,p.z,ry);};
 const roof=(x:number,y:number,w:number,d:number,h:number,lift:number,hex:number)=>{const p=modelSpot(x,y);P.add(gable(w*S,h*U,d*S),roofOf(hex),p.x,G+lift*U,p.z);};
 /** The squares of the ground, lying quads gathered into one piece. */
 const earth={position:[] as number[],color:[] as number[]},shade=new THREE.Color();
 const flat=(x0:number,y0:number,x1:number,y1:number,at:number,hex:number)=>{
  const a=modelSpot(x0,y0),b=modelSpot(x1,y1);shade.setHex(hex);
  for(const [x,z] of [[a.x,a.z],[a.x,b.z],[b.x,b.z],[a.x,a.z],[b.x,b.z],[b.x,a.z]]){earth.position.push(x,at,z);earth.color.push(shade.r,shade.g,shade.b);}
 };
 const tree=(x:number,y:number,h:number,r:number,seed:number)=>{
  const conifer=hash(seed,7)>.62;
  if(conifer)cone(x,y,r,h,snow&&hash(seed,8)>.4?snowed(C.conifer,.5):C.conifer,5,h*.12);
  else{const p=modelSpot(x,y);cyl(x,y,.07,.09,h*.45,C.wood,4);const g=new THREE.IcosahedronGeometry(r*S,0);g.scale(1,1.15,1);P.add(g,snow?snowed(0x8a7a62,.45):hash(seed,9)>.5?C.leaf:C.leaf2,p.x,G+h*U*.68,p.z,seed);}
 };

 // ── The board, the ground square by square, the walls and what grows ──
 {
  const {w,d}=MODEL_BOARD;
  P.add(new THREE.BoxGeometry(w,G-.002,d),C.wood,0,(G-.002)/2,0);
  for(const side of [-1,1]){P.add(new THREE.BoxGeometry(w,.008,.012),C.pale,0,G,side*(d/2-.006));P.add(new THREE.BoxGeometry(.012,.008,d-.024),C.pale,side*(w/2-.006),G,0);}
 }
 const siteGround:Record<SiteStyle,number>={found:C.earth,built:C.walk,yard:C.earth,pen:C.straw,barn:C.earth,vines:C.earth,pond:C.bank,pit:C.earth,
  athanor:C.earth,cloister:C.grass,church:C.walk,ruin:C.wild,well:C.walk,gate:C.path,beds:C.bed,orchard:C.grass,graves:C.grass};
 const styleAt=new Map(sites.map(s=>[s.id,s.style]));
 const groundOf=(t:DungeonTile,y:number):[number,number]=>{
  if(y<=PLAN.y0+2)return [t.note?.title==='Brod pod klášterem'?C.ice:snow?0x6f97ab:C.water,G-.0012];
  if(t.silva)return [snowed(t.silva.ground==='path'?C.path:C.forest,t.silva.ground==='path'?.45:.75),G];
  if(t.site){const style=styleAt.get(t.site);return [snowed(style?siteGround[style]:C.path,.7),G];}
  switch(t.yard){
   case 'path':return [snowed(C.path,.4),G];
   case 'trail':return [snowed(C.trail,.45),G];
   case 'walk':return [snowed(C.walk,.5),G];
   case 'wild':return [snowed(C.wild),G];
   case 'scrub':return [snowed(C.scrub),G];
   case 'bank':return [snowed(C.bank,.55),G];
   case 'pond':return [snowed(C.bank,.6),G];
   case 'bed':return [snowed(C.bed,.55),G];
   case 'tree':case 'hedge':return [snowed(C.wild),G];
   default:return [t.kind==='wall'||t.kind==='monastery_up'||t.kind==='fixture'?snowed(C.walk,.5):snowed(C.grass),G];
  }
 };
 const tile=(x:number,y:number)=>map.tiles[y-PLAN.y0]?.[x-PLAN.x0];
 const walled=(x:number,y:number)=>{const t=tile(x,y);return !!t&&(t.kind==='wall'||x===MAIN_GATE.x&&(MAIN_GATE.ys as readonly number[]).includes(y));};
 for(let y:number=PLAN.y0;y<=PLAN.y1;y++)for(let x:number=PLAN.x0;x<=PLAN.x1;x++){
  const t=tile(x,y);if(!t)continue;
  const [hex,at]=groundOf(t,y);flat(x,y,x+1,y+1,at,hex);
  const a=hash(x,y,1),b=hash(x,y,2),cx=x+.5,cy=y+.5;
  if(t.kind==='wall'){
   // a thin wall that joins its neighbours
   const h=3.6,cap=snowed(C.dark,.8);
   box(cx,cy,.42,.42,h,C.wall);box(cx,cy,.5,.5,.35,cap,h);
   if(walled(x+1,y)){box(cx+.5,cy,.6,.34,h,C.wall);box(cx+.5,cy,.6,.42,.35,cap,h);}
   if(walled(x,y+1)){box(cx,cy+.5,.34,.6,h,C.wall);box(cx,cy+.5,.42,.6,.35,cap,h);}
  }else if(t.kind==='bush_wall'){
   if(t.silva)tree(cx+(a-.5)*.35,cy+(b-.5)*.35,7+a*5,.42+b*.14,x*97+y);
   else if(t.yard==='tree')tree(cx+(a-.5)*.3,cy+(b-.5)*.3,6+a*4,.4+b*.14,x*97+y);
   else if(t.yard==='hedge')box(cx,cy,1,.5,1.3,snowed(C.hedge,.45));
   else if(t.yard==='bed'){box(cx,cy,.9,.9,.4,C.bed);if(a>.25)cone(cx,cy,.26,.6+b*.5,snow?snowed(C.herb,.6):C.herb,4,.4);}
   else if(a<.55)cone(cx+(a-.5)*.5,cy+(b-.5)*.5,.34,1+b,snow?snowed(C.leaf,.55):C.leaf,4);
  }else if(t.note?.well==='garden'){cyl(cx,cy,.4,.42,1,C.stone,8);cyl(cx,cy,.28,.28,1.05,C.iron,8);}
  else if(x===12&&y===25){cyl(cx,cy,.7,.75,.7,C.stone,8);cyl(cx,cy,.55,.55,.75,C.water,8);cyl(cx,cy,.12,.12,1.6,C.stone,5);}
 }

 {
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(earth.position,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(earth.position.map((_,i)=>i%3===1?1:0),3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(earth.color,3));P.geos.push(g);
 }

 // ── The places ──
 const rects=(s:Site)=>[[s.x,s.y,s.w,s.h] as const,...(s.more??[])];
 const posts=(x0:number,y0:number,x1:number,y1:number,h:number,hex:number,skip?:(x:number,y:number)=>boolean)=>{
  // a fence along one side of squares, a post on each and a rail between
  const across=y0===y1,n=Math.max(1,Math.round(across?x1-x0:y1-y0));
  for(let i=0;i<n;i++){
   const x=across?x0+i+.5:x0,y=across?y0:y0+i+.5;if(skip?.(x,y))continue;
   box(x,y,.16,.16,h*1.25,hex);box(x,y,across?1:.07,across?.07:1,h*.2,hex,h*.65);
  }
 };
 const fenceAround=(s:Site,inset:number,h:number,hex:number,skip?:(x:number,y:number)=>boolean)=>{
  const x0=s.x+inset,y0=s.y+inset,x1=s.x+s.w-inset,y1=s.y+s.h-inset;
  posts(x0,y0,x1,y0,h,hex,skip);posts(x0,y1,x1,y1,h,hex,skip);posts(x0,y0,x0,y1,h,hex,skip);posts(x1,y0,x1,y1,h,hex,skip);
 };
 /** A course of unfinished wall along a line: stretches of different heights, some stones still missing. */
 const course=(x0:number,y0:number,x1:number,y1:number,seed:number,low:number,more:number,thick=.35)=>{
  const across=Math.abs(x1-x0)>Math.abs(y1-y0),len=across?x1-x0:y1-y0,n=Math.max(1,Math.round(Math.abs(len)));
  for(let i=0;i<n;i++){
   if(hash(seed,i,5)>.9)continue;
   const t=(i+.5)/n;box(x0+(x1-x0)*t,y0+(y1-y0)*t,across?len/n:thick,across?thick:len/n,low+more*hash(seed,Math.floor(i/2),6),snowed(i%3?C.stone:C.wall,.3));
  }
 };
 const chimneys:{x:number;y:number;lift:number}[]=[];
 let standIn:THREE.BufferGeometry[]=[];
 const HOUSE:Record<string,{high:number;rise:number;roof?:number}>={foculus:{high:5.2,rise:4},cella:{high:5.2,rise:3.4},hibernaculum:{high:3.8,rise:2.2,roof:C.slate},refectorium:{high:6.2,rise:4.2},kridlo:{high:6,rise:3.6}};
 const shapes:Record<SiteStyle,(s:Site,n:number)=>void>={
  built(s){
   const how=HOUSE[s.id]??{high:5,rise:3.5};
   for(const [x,y,w,h] of rects(s)){
    box(x+w/2,y+h/2,w-.3,h-.3,how.high,snowed(C.wall,.15));roof(x+w/2,y+h/2,w-.05,h-.05,how.rise,how.high,how.roof??C.roof);
    for(let i=1;i<w-.5;i+=2)box(x+i+.2,y+h-.13,.5,.06,1.3,s.id==='hibernaculum'?C.glass:C.iron,s.id==='hibernaculum'?1.2:2);
   }
   if(s.id==='foculus'){const at={x:s.x+4,y:s.y+2.4,lift:how.high};box(at.x,at.y,.8,.8,how.rise+1.2,C.brick,how.high);chimneys.push({...at,lift:how.high+how.rise+1.2});}
  },
  found(s,n){
   const low=.5+hash(n,1)*.8,more=.7+hash(n,2)*1.2,x0=s.x+.35,y0=s.y+.35,x1=s.x+s.w-.35,y1=s.y+s.h-.35;
   course(x0,y0,x1,y0,n*9,low,more);course(x0,y1,(x0+x1)/2-.8,y1,n*9+1,low,more);course((x0+x1)/2+.8,y1,x1,y1,n*9+1,low,more);course(x0,y0,x0,y1,n*9+2,low,more);course(x1,y0,x1,y1,n*9+3,low,more);
   for(const [x,y] of [[x0,y0],[x1,y0],[x0,y1],[x1,y1]])box(x,y,.2,.2,2.2,C.pale);
   if(s.w>2&&s.h>3){
    // a scaffold against one side, a heap of stone and a stack of timber
    const x=hash(n,4)>.5?x0+.75:x1-.75,y=s.y+s.h*.4;
    for(const dy of [-1,0,1])box(x,y+dy,.14,.14,4,C.pale);for(const h of [1.9,3.6])box(x,y,.6,2.4,.2,snowed(C.pale,.35),h);
    for(let i=0;i<5;i++)box(s.x+s.w*.35+hash(n,i,7)*1.2,s.y+s.h*.68+hash(n,i,8)*.9,.5,.4,.4+hash(n,i,9)*.6,snowed(C.stone,.4),0,hash(n,i,10)*3);
    for(let i=0;i<3;i++)box(s.x+s.w*.68,s.y+s.h*.34+i*.3,Math.min(2,s.w*.3),.22,.35,C.wood);
   }
  },
  yard(s){
   const gates=new Set<string>(YARD_GATES),open=(x:number,y:number)=>gates.has(Math.floor(x)+','+Math.floor(Math.min(y,s.y+s.h-1)))||gates.has(Math.floor(Math.min(x,s.x+s.w-1))+','+Math.floor(y));
   fenceAround(s,.15,1.5,C.wood,open);
   for(let i=0;i<4;i++)cone(s.x+6+i*.9,s.y+5.4+(i%2)*.5,.45,1.6,snowed(C.straw,.5),6);
   cyl(s.x+9.4,s.y+7,1.1,1.15,.12,C.earth,12);
  },
  pen(s){
   const [gx,gy]=gateSquare(s),gate=(x:number,y:number)=>(s.entry==='S'&&y>s.y+s.h-.5&&Math.floor(x)===gx)||(s.entry==='N'&&y<s.y+.5&&Math.floor(x)===gx)
    ||(s.entry==='W'&&x<s.x+.5&&Math.floor(y)===gy)||(s.entry==='E'&&x>s.x+s.w-.5&&Math.floor(y)===gy);
   fenceAround(s,.12,1,C.pale,gate);
   if(s.id==='columbarium'){const x=s.x+s.w/2,y=s.y+s.h/2;cyl(x,y,.12,.12,3,C.wood,5);box(x,y,1,1,1.4,C.white,3);cone(x,y,.9,1.3,roofOf(C.roof),4,4.4,Math.PI/4);return;}
   // a lean-to of thatch against the side across from the gate
   const across=s.entry==='N'||s.entry==='S',deep=Math.min(1.3,(across?s.h:s.w)*.55),w=across?s.w-.3:deep,d=across?deep:s.h-.3;
   const x=across?s.x+s.w/2:s.entry==='W'?s.x+s.w-deep/2-.15:s.x+deep/2+.15,y=across?(s.entry==='S'?s.y+deep/2+.15:s.y+s.h-deep/2-.15):s.y+s.h/2;
   for(const a of [-1,1])for(const b of [-1,1])box(x+a*(w/2-.1),y+b*(d/2-.1),.13,.13,1.9,C.wood);
   box(x,y,w,d,.45,roofOf(C.thatch),1.9);
  },
  barn(s){
   const cx=s.x+s.w/2,cy=s.y+s.h/2;box(cx,cy,s.w-.5,s.h-.5,1.5,C.stone);
   for(let i=0;i<=4;i++)for(const k of [-1,1])box(s.x+.35+i*(s.w-.7)/4,cy+k*(s.h/2-.35),.18,.18,2.8,C.wood,1.5);
   for(const k of [-1,1])box(cx,cy+k*(s.h/2-.35),s.w-.6,.16,.25,C.wood,4.2);
   // rafters, no thatch yet
   for(let i=0;i<=4;i++){const x=s.x+.35+i*(s.w-.7)/4;for(let j=0;j<5;j++){const t=(j+.5)/5;for(const k of [-1,1])box(x,cy+k*(s.h/2-.35)*(1-t),.14,(s.h/2-.35)/5+.08,.22,C.pale,4.4+t*2.6);}}
   box(cx,cy,s.w-.6,.18,.25,C.wood,7.1);
  },
  vines(s){
   fenceAround(s,.15,.9,C.pale);
   for(let r=0;r<Math.floor(s.h-1);r++){
    const y=s.y+.9+r;box(s.x+s.w/2,y,s.w-1,.35,.2,C.bed);
    for(let i=0;i<s.w-1;i++){box(s.x+.9+i,y,.1,.1,1.5,C.pale);if(!snow)box(s.x+1.3+i,y,.62,.3,.6,hash(i,r,4)>.5?C.leaf2:C.leaf,.6);}
   }
  },
  pond(s){
   // the basin, and the water that stands in it just now
   const i=PONDS.findIndex(p=>p.site===s.id),p=PONDS[i],b=p?basinOf(p):{cx:s.x+s.w/2,cy:s.y+s.h/2,rx:s.w/2-.4,ry:s.h/2-.4};
   const disc=(rx:number,ry:number,at:number,hex:number)=>{const c=modelSpot(b.cx,b.cy),g=new THREE.CircleGeometry(1,20).rotateX(-Math.PI/2);g.scale(rx*S,1,ry*S);P.add(g,hex,c.x,at,c.z);};
   disc(b.rx+.35,b.ry+.35,G+.0004,snowed(C.bank,.5));disc(b.rx,b.ry,G+.0008,snowed(C.mud,.3));
   const level=p?ponds?.level[i]??p.full:0;
   if(!p||level>p.bed+.02){
    // where the bottom climbs over the water's height, the water ends
    let lo=0,hi=1;if(p)for(let k=0;k<20;k++){const mid=(lo+hi)/2;if(p.bed*slope(mid)<level)lo=mid;else hi=mid;}else lo=1;
    disc(b.rx*lo,b.ry*lo,G+.0012,snow?C.ice:C.water);
   }
   for(let k=0;k<18;k++){if(hash(k,s.w,6)<.35)continue;const a=k/18*Math.PI*2;cone(b.cx+Math.cos(a)*(b.rx+.15),b.cy+Math.sin(a)*(b.ry+.15),.14,1.2+hash(k,s.w,7),C.straw,4);}
  },
  pit(s){const x=s.x+s.w/2,y=s.y+s.h/2;cyl(x,y,.75,.8,.6,C.stone,9);cone(x,y,.95,1.9,roofOf(C.straw),8,.6);},
  athanor(s){const x=s.x+s.w/2,y=s.y+s.h/2;cyl(x,y,.4,.52,1.6,C.brick,8);cyl(x,y,.22,.38,1,C.brick,8,1.6);box(x-.48,y,.08,.28,.5,C.glow,.35);},
  well(s){
   const x=s.x+s.w/2,y=s.y+s.h/2;cyl(x,y,.5,.54,1,C.stone,9);cyl(x,y,.38,.38,1.05,C.iron,9);
   for(const k of [-1,1])box(x+k*.55,y,.14,.14,2.8,C.wood);box(x,y,1.2,.1,.18,C.wood,2.1);roof(x,y,1.7,1.2,1,2.8,C.roof);
  },
  gate(s){
   for(const [x,y,w,h] of rects(s)){
    const cx=x+w/2,cy=y+h/2;box(cx,cy,w-.1,h-.1,7.6,snowed(C.wall,.15));box(cx,cy,w+.06,h+.06,.35,C.dark,5.1);
    cone(cx,cy,w*.86,4,roofOf(C.roof),4,7.6,Math.PI/4);box(cx+w/2-.02,cy,.08,.4,1.1,C.iron,5.6);
   }
   const [y0,y1]=MAIN_GATE.ys,x=MAIN_GATE.x+.5,mid=(y0+y1+1)/2;box(x,mid,1,2.4,1.8,C.wall,4);
   // the leaves of the gate: barred across the way, or swung back into the yard
   if(gateOpen(map))for(const y of [y0+.1,y1+.9])box(x+.75,y,.9,.16,3.8,C.wood);else{box(x,mid,.22,2,3.8,C.wood);box(x+.14,mid,.1,2,.35,C.iron,1.9);}
  },
  ruin(s){
   const x0=s.x+.35,y0=s.y+.35,x1=s.x+s.w-.35,y1=s.y+s.h-.35;
   course(x0,y0,x1,y0,301,1.2,3,.5);course(x0,y1,x1,y1,302,.6,2,.5);course(x0,y0,x0,y1,303,1,3,.5);course(x1,y0,x1,y1,304,1.4,5,.5);
   for(let i=0;i<14;i++)box(s.x+1+hash(i,3,11)*(s.w-2),s.y+1+hash(i,3,12)*(s.h-2),.5,.4,.3+hash(i,3,13)*.7,snowed(C.stone,.4),0,hash(i,3,14)*3);
   tree(s.x+s.w/2-.4,s.y+s.h/2,6,.6,55);
  },
  cloister(s){
   // the walk round the garth under its lean-to roofs, the library a storey over its north side
   const cx=s.x+s.w/2,cy=s.y+s.h/2;
   for(const [x,y,w,d,high] of [[cx,s.y+1,s.w,2,7.6],[cx,s.y+s.h-1,s.w,2,4.2],[s.x+1,cy,2,s.h-4,4.2],[s.x+s.w-1,cy,2,s.h-4,4.2]] as const){
    box(x,y,w-.2,d-.2,high,snowed(C.wall,.15));roof(x,y,w,d,high>6?2.6:1.6,high,C.roof);
    const along=w>d,n=Math.floor((along?w:d)/1.5);for(let i=0;i<n;i++){const t=(i+.5)/n-.5,inner=along?(y<cy?d/2-.08:-d/2+.08):(x<cx?w/2-.08:-w/2+.08);box(along?x+t*(w-1):x+inner,along?y+inner:y+t*(d-1),along?.5:.06,along?.06:.5,2.4,C.iron,.4);}
   }
   for(const [x,y] of [[-2.6,-2.6],[2.6,2.6]])tree(cx+x,cy+y,8.5,.9,Math.round(x*10));
   for(const a of [-1,1])for(const b of [-1,1])box(cx+a*2.2,cy+b*2.2,1.8,1.8,.3,snowed(C.bed,.5));
   cyl(cx,cy,.7,.75,.8,C.stone,8);cyl(cx,cy,.52,.52,.86,C.water,8);
  },
  church(s){
   // the plain church that stands until the carved one has come
   const before=P.geos.length;
   for(const [x,y,w,h] of rects(s)){box(x+w/2,y+h/2,w-.4,h-2.5,9,snowed(C.wall,.15));roof(x+w/2,y+h/2,w,h-2,5.5,9,C.slate);}
   box(s.x+3,s.y+s.h/2,4,4,17,C.wall);cone(s.x+3,s.y+s.h/2,3,8,roofOf(C.slate),4,17,Math.PI/4);
   standIn=P.geos.slice(before);
  },
  graves(s){
   for(let row=0;row<s.h;row++)for(let col=0;col<s.w;col++){
    const q=cemeterySquare(col,row),x=s.x+col+.5,y=s.y+row+.5;
    if(q==='wall')box(x,y,row===0||row===s.h-1?1:.28,row===0||row===s.h-1?.28:1,1.1,snowed(C.stone,.4));
    else if(q==='grave'){box(x,y+.1,.34,.6,.2,snowed(C.bed,.6));box(x,y-.3,.09,.09,1.2,C.wood);box(x,y-.3,.42,.08,.16,C.wood,.8);}
    else if(q==='chapel'&&cemeterySquare(col-1,row)!=='chapel'&&cemeterySquare(col,row-1)!=='chapel'){box(x+.5,y+1,1.8,2.8,4,C.wall);roof(x+.5,y+1,2,3,2.4,4,C.roof);box(x+.5,y-.42,.5,.08,2,C.iron);}
   }
   for(const [col,row] of BIRCHES){cyl(s.x+col,s.y+row,.08,.11,4,C.white,4);cone(s.x+col,s.y+row,.55,3,snow?snowed(C.leaf2,.6):C.leaf2,5,3.2);}
   const [hc,hr]=HIGH_CROSS;box(s.x+hc,s.y+hr,.18,.18,4,C.stone);box(s.x+hc,s.y+hr,1,.16,.4,C.stone,2.9);
  },
  beds(s){
   fenceAround(s,.12,.8,C.pale);
   for(let r=0;r<s.h-1;r++){
    const y=s.y+1+r*((s.h-2)/Math.max(1,s.h-2));box(s.x+s.w/2,y,s.w-1.4,.5,.3,C.bed);
    for(let i=0;i<(s.w-1.4)*1.4;i++)if(hash(i,r,s.w)>.2)cone(s.x+.9+i/1.4,y,.2,.4+hash(i,r,8)*.6,snow?snowed(C.herb,.7):s.id==='zelna'?C.leaf2:C.herb,4,.3);
   }
  },
  orchard(s){
   fenceAround(s,.15,1,C.pale);
   for(let r=0;r<Math.floor((s.h-2)/2);r++)for(let i=0;i<Math.floor(s.w/2.2);i++){const x=s.x+1.4+i*2.2,y=s.y+1.5+r*2;cyl(x,y,.09,.11,1.8,C.wood,4);const p=modelSpot(x,y),g=new THREE.IcosahedronGeometry((.62+hash(i,r,3)*.18)*S,0);P.add(g,snow?snowed(0x7d6a52,.4):hash(i,r,4)>.5?C.leaf2:C.herb,p.x,G+2.9*U,p.z,i+r);}
   for(let i=0;i<Math.floor(s.w/1.4);i++){const x=s.x+1+i*1.3,y=s.y+s.h-.7;box(x,y,.5,.4,.4,C.wood);cone(x,y,.35,.9,snowed(C.straw,.5),7,.4);}
  },
 };

 const marks:AbbeyMark[]=[];
 sites.forEach((s,n)=>{
  const before=P.count();P.measure();
  shapes[s.style](s,n);
  const all=rects(s),x0=Math.min(...all.map(r=>r[0])),y0=Math.min(...all.map(r=>r[1])),x1=Math.max(...all.map(r=>r[0]+r[2])),y1=Math.max(...all.map(r=>r[1]+r[3]));
  const at=modelSpot((x0+x1)/2,(y0+y1)/2);
  marks.push({id:s.id,name:s.name,latin:s.latin,body:s.body,style:s.style,x:at.x,z:at.z,top:Math.max(G,P.measure()),triangles:P.count()-before});
 });

 // ── Put together ──
 const material=selfLitMaterial(options.selfLit??.22);own.push(material);
 const plain=new Set(standIn);
 const solid=mergeGeometries(P.geos.filter(g=>!plain.has(g))),rest=standIn.length?mergeGeometries(standIn):null;
 for(const g of P.geos)g.dispose();
 const add=(g:THREE.BufferGeometry|null,name:string)=>{if(!g)return null;own.push(g);const m=new THREE.Mesh(g,material);m.name=name;group.add(m);return m;};
 add(solid,'abbey-ground');
 const plainChurch=add(rest,'abbey-church-plain');

 const puffs=new THREE.Group();puffs.name='abbey-smoke';group.add(puffs);
 {
  const smoke=new THREE.MeshBasicMaterial({color:0xd9d4ca,transparent:true,opacity:.42,depthWrite:false}),ball=new THREE.IcosahedronGeometry(S*.34,0);own.push(smoke,ball);
  for(const c of chimneys){const p=modelSpot(c.x,c.y);for(let i=0;i<5;i++){const o=new THREE.Mesh(ball,smoke);o.userData={x:p.x,y:G+c.lift*U,z:p.z,phase:i/5};puffs.add(o);}}
  puffs.visible=false;
 }

 let gone=false;
 const church=sites.find(s=>s.style==='church');
 if(church&&options.church)void options.church().then(model=>{
  if(gone||!model)return;
  const copy=model.clone(true),twins=new Map<THREE.Material,THREE.Material>(),self=options.selfLit??.22;
  copy.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
   const was=mesh.material as THREE.MeshStandardMaterial;
   let m=twins.get(was) as THREE.MeshStandardMaterial|undefined;
   if(!m){
    m=was.clone();twins.set(was,m);own.push(m);
    if(snow&&m.name.includes('roofing')){m.map=null;m.normalMap=null;m.color.setHex(SNOW);}
    m.metalness=0;m.roughness=1;
    m.emissive=m.color.clone();m.emissiveMap=m.map;m.emissiveIntensity=self;
   }
   mesh.material=m;
  });
  const at=modelSpot(church.x,church.y);
  copy.position.set(at.x,G,at.z);copy.scale.set(MODEL_PER_M,MODEL_UP,MODEL_PER_M);copy.name='abbey-church';
  group.add(copy);if(plainChurch)plainChurch.visible=false;
 }).catch(()=>{/* the plain church stays */});

 return {
  group,marks,
  update(time,hearth){
   puffs.visible=hearth;if(!hearth)return;
   for(const o of puffs.children){
    const {x,y,z,phase}=o.userData as {x:number;y:number;z:number;phase:number},t=(time*.16+phase)%1;
    o.position.set(x+t*t*.02+Math.sin((t+phase)*9)*.0015,y+t*.045,z-t*t*.012);o.scale.setScalar(.45+t*1.3);
   }
  },
  dispose(){gone=true;group.removeFromParent();for(const o of own)o.dispose();group.clear();},
 };
}
