/** Genuine concave relief geometry, emitted into the chunk's existing floor, rock
 * and water material groups. No scene objects, lights, texture allocation or CSG.
 * The exterior square ring shares the main floor's 1.5 m subdivisions.
 */
import {CAVE_PIT,CAVE_POOL,CAVE_BUTTRESS,type CaveReliefKind} from './caveRelief';
import {TILE_METERS as S} from './coords';
export type ReliefPoint=[number,number,number];
export type ReliefSurface='floor'|'wall'|'ledge'|'water'|'void';
export type ReliefTriangle={a:ReliefPoint;b:ReliefPoint;c:ReliefPoint;surface:ReliefSurface};
const N=32,TAU=Math.PI*2;
const wave=(a:number,p:number)=>.57*Math.sin(3*a+p)+.26*Math.sin(7*a-p*1.7)+.17*Math.cos(11*a+p*.75);
const quad=(out:ReliefTriangle[],a:ReliefPoint,b:ReliefPoint,c:ReliefPoint,d:ReliefPoint,surface:ReliefSurface)=>{
 out.push({a,b,c,surface},{a,b:c,c:d,surface});
};
const cap=(out:ReliefTriangle[],ring:ReliefPoint[],center:ReliefPoint,surface:ReliefSurface,up=true)=>{
 for(let i=0;i<N;i++){const j=(i+1)%N;out.push({a:center,b:ring[up?j:i],c:ring[up?i:j],surface});}
};
/** Ordered perimeter clockwise in X/Z, each edge split into eight exact pieces. */
function perimeter(x0:number,z0:number,x1:number,z1:number):ReliefPoint[]{
 return Array.from({length:N},(_,i)=>{
  const t=(i%8)/8,d=i>>3;
  return d===0?[x0+(x1-x0)*t,0,z0]:d===1?[x1,0,z0+(z1-z0)*t]:
   d===2?[x1-(x1-x0)*t,0,z1]:[x0,0,z1-(z1-z0)*t];
 });
}
/** A circle (power 2) or a rounded square (power 4) of radius one in the given direction. */
const reach=(a:number,power:number)=>Math.pow(Math.abs(Math.cos(a))**power+Math.abs(Math.sin(a))**power,-1/power);
function excavation(kind:'cave_pit'|'cave_pool'):ReliefTriangle[]{
 const p=kind==='cave_pit'?CAVE_PIT:CAVE_POOL,dry=kind==='cave_pit',out:ReliefTriangle[]=[];
 const outer=perimeter(p.x0*S,p.y0*S,p.x1*S,p.y1*S);
 const angles=outer.map(([x,,z])=>Math.atan2(z-p.cz,x-p.cx));
 // The pool fills its four squares almost to the corners, so that who swims is over water.
 const power=dry?2:4;
 const ring=(radius:number,y:number,rough:number,dy:number,phase:number,shiftX=0,shiftZ=0)=>angles.map((a):ReliefPoint=>{
  const r=radius*reach(a,power)+rough*wave(a,phase);return [p.cx+shiftX+Math.cos(a)*r,y+dy*wave(a,phase+1.4),p.cz+shiftZ+Math.sin(a)*r];
 });
 const bands:{loop:ReliefPoint[];surface:ReliefSurface}[]=[{loop:outer,surface:'floor'}];
 if(dry){
  // A bell: a narrow throat, a ledge under it and a chamber below, wide enough to walk about.
  bands.push(
   {loop:ring(2.77,0,.12,0,.4),surface:'floor'},
   {loop:ring(2.58,-.38,.13,.06,.65),surface:'wall'},
   {loop:ring(2.46,-1.30,.14,.15,.9,.03,-.05),surface:'wall'},
   {loop:ring(2.34,CAVE_PIT.shelf,.13,.10,1.05,.04,-.05),surface:'wall'},
   // A broad, uneven shelf carved into the wall, not a floating disc.
   {loop:ring(1.88,CAVE_PIT.shelf-.12,.13,.10,1.15,.08,-.06),surface:'ledge'},
   {loop:ring(2.00,-3.12,.13,.12,1.12,.08,-.07),surface:'wall'},
   {loop:ring(2.30,-4.55,.20,.27,1.4,.06,-.08),surface:'wall'},
   // A second narrow broken calcite shelf lower down the bell, decorative only.
   {loop:ring(2.49,-5.30,.16,.12,1.65,.02,-.05),surface:'wall'},
   {loop:ring(2.17,-5.43,.22,.11,1.83,.04,-.05),surface:'ledge'},
   {loop:ring(2.62,-6.42,.20,.27,1.7,.02,-.05),surface:'wall'},
   {loop:ring(2.76,-8.25,.13,.23,1.9),surface:'wall'},
   {loop:ring(2.68,-CAVE_PIT.depth+.14,.10,.08,2),surface:'wall'}
  );
 }else{
  const waterLine=ring(2.78,CAVE_POOL.waterY,.05,0,1.7);
  bands.push(
   {loop:ring(2.90,0,.06,0,.4),surface:'floor'},
   {loop:ring(2.86,-.25,.05,.05,1.0),surface:'wall'},
   {loop:waterLine,surface:'wall'},
   {loop:ring(2.62,-1.60,.10,.09,2.1),surface:'wall'},
   {loop:ring(2.40,-2.60,.04,.03,2.5),surface:'wall'},
   {loop:ring(2.05,-3.50,.04,.03,2.8),surface:'wall'},
   {loop:ring(1.62,-CAVE_POOL.depth+.08,.10,.04,3.1),surface:'wall'}
  );
  // Share the waterline with the actual basin; no hidden plane stays at y=0.
  cap(out,waterLine,[p.cx,CAVE_POOL.waterY,p.cz],'water');
 }
 for(let k=1;k<bands.length;k++){
  const a=bands[k-1].loop,b=bands[k].loop;
  for(let i=0;i<N;i++){const j=(i+1)%N;quad(out,a[i],b[i],b[j],a[j],bands[k].surface);}
 }
 cap(out,bands.at(-1)!.loop,[p.cx,-p.depth,p.cz],'floor');
 if(!dry)for(const hole of POOL_DRAINS)drainHole(out,hole);
 return out;
}
/** Where the water gets away: dark mouths low in three sides of the basin, too narrow for anybody.
 * `at` is on the wall, `into` points out of the wall into the basin. */
export const POOL_DRAINS:readonly {at:ReliefPoint;into:ReliefPoint;w:number;h:number}[]=(()=>{
 const y=-3.04,r=2.40+(2.05-2.40)*((-2.60-y)/.90),tilt=(2.40-2.05)/.90;
 return [[Math.PI,.34,.24],[Math.PI*.5,.25,.20],[Math.PI*1.5,.20,.15]].map(([a,w,h])=>{
  const c=Math.cos(a),s=Math.sin(a),n=Math.hypot(1,tilt);
  const into:ReliefPoint=[-c/n,tilt/n,-s/n];
  return {at:[CAVE_POOL.cx+c*r+into[0]*.07,y+into[1]*.07,CAVE_POOL.cz+s*r+into[2]*.07],into,w,h};
 });
})();
function drainHole(out:ReliefTriangle[],{at,into,w,h}:{at:ReliefPoint;into:ReliefPoint;w:number;h:number}){
 const side:ReliefPoint=[-into[2],0,into[0]],len=Math.hypot(side[0],side[2]);side[0]/=len;side[2]/=len;
 const up:ReliefPoint=[into[1]*side[2]-into[2]*side[1],into[2]*side[0]-into[0]*side[2],into[0]*side[1]-into[1]*side[0]];
 const rim=Array.from({length:14},(_,i):ReliefPoint=>{
  const a=i/14*TAU,k=1+.16*wave(a,w*9),u=Math.cos(a)*w*k,v=Math.sin(a)*h*k;
  return [at[0]+side[0]*u+up[0]*v,at[1]+side[1]*u+up[1]*v,at[2]+side[2]*u+up[2]*v];
 });
 rim.forEach((b,i)=>{
  const c=rim[(i+1)%rim.length],e=[b[0]-at[0],b[1]-at[1],b[2]-at[2]],f=[c[0]-at[0],c[1]-at[1],c[2]-at[2]];
  const facing=(e[1]*f[2]-e[2]*f[1])*into[0]+(e[2]*f[0]-e[0]*f[2])*into[1]+(e[0]*f[1]-e[1]*f[0])*into[2];
  out.push({a:at,b:facing>0?b:c,c:facing>0?c:b,surface:'void'});
 });
}
/** An asymmetric limestone buttress: anchored east of the camp, leaning west over it and out over
 * the water into a thick overhang at the height of the existing gallery. Its top is flat enough to
 * stand on; the camp has head room underneath.
 */
function buttress():ReliefTriangle[]{
 const p=CAVE_BUTTRESS,out:ReliefTriangle[]=[];
 const ring=(cx:number,cz:number,y:number,rx:number,rz:number,power:number,rough:number,dy:number,phase:number)=>Array.from({length:N},(_,i):ReliefPoint=>{
  const a=i/N*TAU,r=reach(a,power)*(1+rough*wave(a,phase));
  return [cx+Math.cos(a)*rx*r,y+dy*wave(a,phase+1.5),cz+Math.sin(a)*rz*r];
 });
 const rings=[
  ring(p.baseX,p.cz,0,1.25,2.18,2,.11,0,.2),
  ring(p.baseX+.04,p.cz-.05,.42,1.33,2.00,2,.15,.09,.38),
  ring(p.baseX-.05,p.cz+.08,1.24,1.15,1.80,2,.14,.14,.75),
  ring(p.baseX-.80,p.cz-.07,2.09,1.70,1.75,2.4,.10,.10,.8),
  ring(p.baseX-2.00,p.cz-.05,2.63,3.20,2.30,3,.08,.09,1.1),
  ring(p.baseX-2.80,p.cz+.06,3.10,4.40,2.50,3,.07,.08,1.35),
  ring(p.baseX-2.90,p.cz,3.44,4.45,2.55,3.4,.05,.07,1.67),
  ring(p.baseX-2.85,p.cz-.05,p.upperY,4.20,2.35,3.4,.04,.02,1.85)
 ];
 for(let k=1;k<rings.length;k++)for(let i=0;i<N;i++){
  const j=(i+1)%N;quad(out,rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j],'wall');
 }
 cap(out,rings[0],[p.baseX,0,p.cz],'floor',false);
 cap(out,rings.at(-1)!,[p.baseX-2.85,p.upperY,p.cz-.05],'ledge');
 return out;
}
export const caveReliefTriangles=(kind:CaveReliefKind):ReliefTriangle[]=>kind==='cave_rock'?buttress():excavation(kind);
