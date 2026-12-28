/** SILVA ground forms: actual terrain-relative geometry, independent of the
 * movement grid. A single batched writer is shared by game and map editor. */
type V=[number,number,number];
export type GroundStamp={x:number;z:number;rx:number;rz:number;angle:number;moss:number;shade:number};
export interface SilvaFormWriter {
 localGround(x:number,z:number):number;
 stamp(x:number,z:number,rx:number,rz:number,moss:number,shade:number,angle?:number):void;
 tri(m:string,a:V,b:V,c:V,uv:number[],shade?:number,tint?:V):void;
 quad(m:string,a:V,b:V,c:V,d:V,uv?:number[],shade?:number,tint?:V):void;
 blade(m:string,at:V,dir:V,w:number,l:number,tint?:V):void;
}
const TAU=Math.PI*2;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const rand=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

/** Exposed root cross section: broad foot buried in soil; its uneven crown
 * becomes progressively shallower. Terrain is sampled on *both* flanks, not
 * only the centreline. The final section lies entirely below the ground. */
type RootNode={x:number;z:number;width:number;rise:number};
function rootRidge(w:SilvaFormWriter,nodes:RootNode[],m:string,seed:number){
 const r=rand(seed),rings:V[][]=[],us=[0];
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i],a=nodes[Math.max(0,i-1)],b=nodes[Math.min(nodes.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,sx=-dz/l,sz=dx/l;
  if(i)us.push(us[i-1]+Math.hypot(n.x-a.x,n.z-a.z)*1.5);
  const asym=(r()-.5)*.24;
  rings.push([-1,-.60,.05+asym,.65,1].map((k,j):V=>{
   const x=n.x+sx*n.width*k,z=n.z+sz*n.width*k;
   const h=j===0||j===4?-.058:n.rise*(j===2?1:.51)-.012;
   return [x,w.localGround(x,z)+h,z];
  }));
  // Dark litter where the wood meets soil; patchy, not perfectly circular moss collars.
  if(i>0)w.stamp(n.x,n.z,Math.max(.085,n.width*1.50),.15+n.width*.6,i===nodes.length-1?.73:.42+r()*.26,.16+r()*.10,Math.atan2(sz,sx));
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<4;j++){
  const a=rings[i][j],b=rings[i][j+1],c=rings[i+1][j+1],d=rings[i+1][j];
  const shade=(j===0||j===3?.77:.99)*(i===0?.9:1);
  // Warm bark on the crest, moss/soil colours toward the wet flanks.
  const tint:V=j===0||j===3?[.83,.96,.77]:[.97,.99,.94];
  w.quad(m,a,b,c,d,[j*.24,us[i],(j+1)*.24,us[i],(j+1)*.24,us[i+1],j*.24,us[i+1]],shade,tint);
 }
}
/** A flared base with tapering, curving buttress roots. Every root disappears
 * into the real ground, including on an uphill/downhill bank. */
export function rootedTree(w:SilvaFormWriter,m:string,r:()=>number,rad:number){
 // Consume the same fourteen random values as the original seven roots:
 // the rest of the tree's branch/canopy design retains its existing seed.
 const roots=Array.from({length:7},(_,i)=>({a:i/7*TAU+r()*.66,l:Math.min(1.70,rad*(2.15+r()*2.2))}));
 w.stamp(0,0,rad*1.7,rad*1.55,.65,.29);
 for(const [i,{a,l}] of roots.entries()){
  const seed=Math.floor((a+1)*10331+l*9981),rr=rand(seed),bend=(rr()-.5)*.62,dir=(t:number)=>a+bend*t;
  const start=rad*.53,end=Math.max(rad*1.30,l);
  const nodes=[0,.22,.46,.70,.87,1].map((t,j):RootNode=>{
   const d=mix(start,end,t),ang=dir(t),width=rad*[.57,.48,.34,.20,.095,.028][j]*(.86+rr()*.28);
   return {x:Math.cos(ang)*d,z:Math.sin(ang)*d,width:Math.max(.012,width),rise:rad*[.81,.49,.25,.115,.025,-.13][j]};
  });
  rootRidge(w,nodes,m,seed);
  if(rad>.23&&i%2===0){
   const b=nodes[2],ang=dir(.46)+(i%4===0?-1:1)*(.35+rr()*.37),len=(end-start)*(.34+rr()*.26);
   const fork=[0,.35,.74,1].map((t,j)=>({x:b.x+Math.cos(ang+t*.24)*len*t,z:b.z+Math.sin(ang+t*.24)*len*t,width:Math.max(.012,rad*[.22,.16,.075,.018][j]),rise:rad*[.21,.105,.025,-.10][j]}));
   rootRidge(w,fork,m,seed+17);
  }
  if(rad>.25&&i%2===0){const tip=nodes[4];grassTuft(w,rr,tip.x+.035,tip.z+.04,.14+rad*.18,4);}
 }
}
/** Detached old roots and root steps are exposed ridges, not sticks sticking up. */
export function exposedRoots(w:SilvaFormWriter,r:()=>number,variant:number){
 const n=variant===3?5:3+variant;
 for(let i=0;i<n;i++){
  const a=variant===3?Math.PI*.5+(r()-.5)*.45:r()*TAU,len=.46+r()*.60,offset=(i-(n-1)/2)*(variant===3?.26:.11),h=variant===3?.18:.10+r()*.045;
  const nodes=[0,.18,.42,.67,.87,1].map((t,j)=>{
   const d=(t-.5)*len,side=offset+Math.sin(t*5+i)*.10;
   return {x:Math.cos(a)*d-Math.sin(a)*side,z:Math.sin(a)*d+Math.cos(a)*side,width:[.022,.08,.105,.085,.043,.012][j],rise:h*[-.45,.46,1,.72,.24,-.45][j]};
  });
  rootRidge(w,nodes,'bark',Math.floor(r()*65535));
 }
}
export type RockShape='angular'|'round'|'long'|'slab'|'ledge'|'upright';
const rockProfiles:Record<RockShape,{sides:number;levels:number[];radii:number[];jitter:number;offset:number}>={
 angular:{sides:8,levels:[-.14,.13,.45,.79,.96],radii:[.76,.97,1,.79,.36],jitter:.22,offset:.21},
 round:{sides:11,levels:[-.18,.13,.40,.65,.86,.98],radii:[.64,.92,1,.92,.66,.28],jitter:.085,offset:.13},
 long:{sides:10,levels:[-.22,.13,.39,.66,.89,1],radii:[.71,.96,1,.86,.60,.21],jitter:.13,offset:.22},
 slab:{sides:9,levels:[-.22,.14,.56,.91],radii:[.88,1,.94,.75],jitter:.15,offset:.16},
 ledge:{sides:9,levels:[-.13,.15,.44,.69,.98],radii:[.92,1,.91,.94,.72],jitter:.20,offset:.29},
 upright:{sides:7,levels:[-.13,.17,.48,.78,1],radii:[.84,1,.90,.70,.36],jitter:.19,offset:.20},
};
export interface RockOptions {shape?:RockShape;moss?:boolean;angle?:number;grounded?:boolean;strata?:boolean}
/** Irregular stone profiles with correlated face offsets. Base rings sink
 * below the terrain while the upper mass stays coherent/solid. UVs follow
 * the actual rock faces, retaining stone-sized texels on large outcrops. */
export function stone(w:SilvaFormWriter,r:()=>number,center:V,width:number,height:number,depth:number,opt:RockOptions={}){
 const shape=opt.shape??'angular',f=rockProfiles[shape],n=f.sides,angle=opt.angle??r()*TAU,c=Math.cos(angle),s=Math.sin(angle),grounded=opt.grounded??center[1]===0;
 const gx=grounded?w.localGround(center[0],center[2]):center[1],rings:V[][]=[],baseAngles=Array.from({length:n},(_,i)=>i/n*TAU+(r()-.5)*.24),bumps=baseAngles.map(()=>1+(r()-.5)*f.jitter*2),driftX=(r()-.5)*f.offset,driftZ=(r()-.5)*f.offset;
 for(let j=0;j<f.levels.length;j++){
  const lvl=f.levels[j],t=j/(f.levels.length-1),fr=f.radii[j],offx=driftX*t*width,offz=driftZ*t*depth;
  rings.push(baseAngles.map((a,i):V=>{
   const ff=fr*bumps[i]*(1+(r()-.5)*f.jitter*.62),xx=Math.cos(a)*width*ff+offx,zz=Math.sin(a)*depth*ff+offz,x=center[0]+xx*c-zz*s,z=center[2]+xx*s+zz*c;
   const grade=grounded&&(shape==='slab'||shape==='long')?(w.localGround(x,z)-gx)*(shape==='slab'?.88:.51):0;
   const plane=gx+grade+lvl*height+height*(.13*Math.cos(a+.8)+.06*Math.sin(a*2.7+j))*t;
   // On a slope, the foot must remain buried, not hover above a sloping plane.
   const y=grounded?(j===0?Math.min(plane,w.localGround(x,z)-.065-Math.min(.12,height*.11)):j===1?Math.max(w.localGround(x,z)+.025,plane):Math.max(w.localGround(x,z)+.035,plane)):plane;
   return [x,y,z];
  }));
 }
 const baseMat=opt.strata||shape==='slab'||shape==='ledge'?'rock_strata':'rock',phase=r()*5;
 const face=(a:V,b:V,c:V,shade:number,m:string)=>{
  const ab:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ac:V=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],normal:V=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
  const axis=Math.abs(normal[1])>Math.max(Math.abs(normal[0]),Math.abs(normal[2]))*.9?1:Math.abs(normal[0])>Math.abs(normal[2])?0:2;
  const uv=(p:V):number[]=>axis===1?[p[0]*.91+phase,p[2]*.94+phase]:axis===0?[p[2]*.91+phase,p[1]*.83+phase]:[p[0]*.91+phase,p[1]*.83+phase];
  w.tri(m,a,b,c,[...uv(a),...uv(b),...uv(c)],shade);
 };
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  const k=(i+1)%n,a=rings[j][i],b=rings[j][k],cc=rings[j+1][k],d=rings[j+1][i],top=j>=rings.length-3;
  const material=opt.moss&&top&&Math.sin(i*1.37+phase+j*.58)>.06?'rock_moss':baseMat;
  const shade=(j===0?.78:j===1?.88:1)*(.92+r()*.10);
  if((i+j)%2){face(a,b,d,shade,material);face(b,cc,d,shade,material);}else{face(a,b,cc,shade,material);face(a,cc,d,shade,material);}
 }
 const top=rings.at(-1)!,tip:V=[center[0]+(driftX*width*c-driftZ*depth*s),top.reduce((sum,p)=>sum+p[1],0)/top.length+height*.045,center[2]+(driftX*width*s+driftZ*depth*c)];
 for(let i=0;i<n;i++)face(top[i],top[(i+1)%n],tip,1,opt.moss?'rock_moss':baseMat);
 if(grounded)w.stamp(center[0],center[2],width*1.24,depth*1.24,opt.moss?.63:.22,.30,angle);
}
/** Low, draped moss cushions and scattered grassy tufts soften contact edges. */
export function mossCushion(w:SilvaFormWriter,r:()=>number,x:number,z:number,rx:number,rz:number,h=.045){
 const angle=r()*TAU,pts:V[]=[],n=9;
 for(let i=0;i<n;i++){
  const a=i/n*TAU+angle,f=.72+r()*.38,px=x+Math.cos(a)*rx*f,pz=z+Math.sin(a)*rz*f;
  pts.push([px,w.localGround(px,pz)+.005,pz]);
 }
 const top:V=[x,w.localGround(x,z)+h,z];
 for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];w.tri('moss',a,b,top,[a[0]*2,a[2]*2,b[0]*2,b[2]*2,x*2,z*2],.80+r()*.16);}
 w.stamp(x,z,rx*1.5,rz*1.5,.76,.08);
}
export function grassTuft(w:SilvaFormWriter,r:()=>number,x:number,z:number,height:number,count=8){
 for(let i=0;i<count;i++){
  const a=r()*TAU,d=.025+r()*.12,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,py=w.localGround(px,pz)-.008;
  const h=height*(.51+r()*.48),spread=h*(.28+r()*.40),width=.013+r()*.021,ux=-Math.sin(a)*width,uz=Math.cos(a)*width;
  const p:V=[px,py,pz],b:V=[px+Math.cos(a)*spread*.38,py+h*.57,pz+Math.sin(a)*spread*.38],t:V=[px+Math.cos(a)*spread,py+h,pz+Math.sin(a)*spread];
  const tint:V=[.80+r()*.2,.87+r()*.1,.69+r()*.18],q=(v:V,k:number):V=>[v[0]+ux*k,v[1],v[2]+uz*k];
  w.quad('grass',q(p,-.6),q(p,.6),q(b,.55),q(b,-.55),[0,0,1,0,1,.57,0,.57],.88,tint);
  w.tri('grass',q(b,-.55),q(b,.55),t,[0,.57,1,.57,.5,1],1,tint);
 }
}

/** Nine arcing fronds with paired leaflets, also used beneath cave skylights. */
export function fernFronds(w:SilvaFormWriter,r:()=>number,x:number,z:number,size=1,material='green'){
 const ground=w.localGround(x,z);
 for(let i=0;i<9;i++){
  const a=i/9*TAU+r()*.2,dx=Math.cos(a),dz=Math.sin(a),l=(.35+r()*.38)*size;let old:V=[x,ground+.03*size,z];
  for(let j=1;j<=7;j++){
   const t=j/7,p:V=[x+dx*l*t,ground+.04*size+Math.sin(t*Math.PI*.80)*l*.56,z+dz*l*t];
   const dir:V=[p[0]-old[0],p[1]-old[1],p[2]-old[2]];
   w.blade(material,old,dir,.018*size,Math.hypot(...dir));
   for(const sign of [-1,1])w.blade(material,p,[dx*.5-dz*sign,0,dz*.5+dx*sign],.045*size,(1-t*.75)*.18*size);
   old=p;
  }
 }
}
