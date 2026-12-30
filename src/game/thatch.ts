/** A lean-to roof of thatch: bundles of straw laid in three courses down a slope, with ragged eaves. One mesh holds
 * every roof given to it. Goes with any canopy of this shape (shelterData.ts). */
import * as THREE from 'three';

/** The plan of the roof, the side it falls to and the height of the two eaves, in metres. */
export interface ThatchRoof {x0:number;x1:number;z0:number;z1:number;back:'N'|'S'|'W'|'E';low:number;high:number}

const COURSES=3,BUNDLE=.24,THICK=.14,STEP=.05,LAP=.16;
const roll=(a:number,b:number,c:number)=>{let n=Math.imul(a+193,374761393)^Math.imul(b+71,668265263)^Math.imul(c+13,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};

/** `straw` carries the shade of every bundle, so it has to take vertex colours. With `snow` a white cover lies on
 * top and leaves the eaves bare. */
export function thatchGeometry(roofs:readonly ThatchRoof[]):THREE.BufferGeometry{
 return pour(roofs,(roof,n,add)=>{
  const {length,depth}=span(roof),count=Math.max(1,Math.round(length/BUNDLE)),wide=length/count;
  for(let k=0;k<COURSES;k++)for(let i=0;i<count;i++){
   const low=k===0,top=k===COURSES-1;
   // the lower course is underneath: each one above laps over its upper end
   const d0=k*depth/COURSES-(low?roll(n,i,1)*.14:LAP+roll(n,i,k+2)*.08),d1=(k+1)*depth/COURSES+(top?roll(n,i,7)*.1:0);
   const shade=.82+roll(n,i,k+11)*.34;
   add(i*wide-.004,(i+1)*wide+.004,d0,d1,k*STEP+roll(n,i,k+23)*.025,THICK,shade);
  }
  // Straw hangs ragged from both eaves; from the yard this edge is what one sees of the roof
  for(let i=0;i<count*2;i++){
   const a=i*wide/2,high=.08+roll(n,i,41)*.2,low=.05+roll(n,i,43)*.12;
   add(a,a+wide/2-.015,depth-.09,depth+.02+roll(n,i,47)*.05,(COURSES-1)*STEP+THICK*.5-high,high,.95+roll(n,i,53)*.4);
   add(a,a+wide/2-.015,-.1-roll(n,i,59)*.05,.02,THICK*.5-low,low,.9+roll(n,i,61)*.35);
  }
 });
}
export function thatchSnowGeometry(roofs:readonly ThatchRoof[]):THREE.BufferGeometry{
 return pour(roofs,(roof,n,add)=>{
  const {length,depth}=span(roof),count=Math.max(1,Math.round(length/.7)),wide=length/count;
  for(let i=0;i<count;i++)add(i*wide,(i+1)*wide,.3+roll(n,i,31)*.25,depth-.01-roll(n,i,32)*.07,(COURSES-1)*STEP+THICK+.026+roll(n,i,33)*.012,.05,1);
 });
}
const span=(r:ThatchRoof)=>r.back==='N'||r.back==='S'?{length:r.x1-r.x0,depth:r.z1-r.z0}:{length:r.z1-r.z0,depth:r.x1-r.x0};

type Add=(a0:number,a1:number,d0:number,d1:number,lift:number,thick:number,shade:number)=>void;
/** Lays slabs given along the roof (`a`), up the slope from the low eave (`d`) and above its plane. */
function pour(roofs:readonly ThatchRoof[],lay:(roof:ThatchRoof,n:number,add:Add)=>void):THREE.BufferGeometry{
 const position:number[]=[],color:number[]=[];
 roofs.forEach((roof,n)=>{
  const {depth}=span(roof),rise=(roof.high-roof.low)/depth;
  const point=(a:number,d:number,up:number):[number,number,number]=>{
   const y=roof.low+rise*d+up;
   switch(roof.back){
    case 'N':return [roof.x0+a,y,roof.z0+d];
    case 'S':return [roof.x0+a,y,roof.z1-d];
    case 'W':return [roof.x0+d,y,roof.z0+a];
    case 'E':return [roof.x1-d,y,roof.z0+a];
   }
  };
  // Turning the slope round a mirrored pair of axes turns the faces inside out
  const mirrored=roof.back==='S'||roof.back==='W';
  lay(roof,n,(a0,a1,d0,d1,lift,thick,shade)=>{
   const c=[point(a0,d0,lift),point(a1,d0,lift),point(a1,d1,lift),point(a0,d1,lift),point(a0,d0,lift+thick),point(a1,d0,lift+thick),point(a1,d1,lift+thick),point(a0,d1,lift+thick)];
   for(const [p,q,r,s,light] of [[0,1,2,3,.9],[4,7,6,5,1],[0,4,5,1,.8],[2,6,7,3,.8],[0,3,7,4,.72],[1,5,6,2,.72]] as const){
    for(const tri of [[p,q,r],[p,r,s]]){
     for(const i of mirrored?[tri[0],tri[2],tri[1]]:tri){position.push(...c[i]);color.push(shade*light,shade*light,shade*light);}
    }
   }
  });
 });
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
 g.computeVertexNormals();
 return g;
}
