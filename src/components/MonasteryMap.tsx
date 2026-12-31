/** The abbey on parchment, drawn from the core map, so it never falls behind what stands there. */
import {PLAN,SITES,WALLS,type SiteStyle} from '../game/precinctData';

const FILL:Partial<Record<SiteStyle,string>>={built:'#b9775c',church:'#b9775c',pond:'#9dbac4',beds:'#a9bd83',orchard:'#a9bd83',vines:'#a9bd83',graves:'#cdbf98',pen:'#d9c493',yard:'#e2cf9f'};
const W=PLAN.x1-PLAN.x0+1,H=PLAN.y1-PLAN.y0+1;
const {west:w,east:e,south:s,northWest:nw,northEast:ne,step,bulge:b}=WALLS;
const WALL=[[w,nw],[step,nw],[step,ne],[e,ne],[e,s],[b.east,s],[b.east,b.south],[b.west,b.south],[b.west,s],[w,s]].map(p=>p.join(',')).join(' ');

export function MonasteryMap({here}:{here?:string}){
 return <svg className="lib-map" viewBox={`${PLAN.x0} ${PLAN.y0} ${W} ${H}`} role="img" aria-label="Mapa kláštera sv. Carbuncula">
  <rect x={PLAN.x0} y={PLAN.y0} width={W} height={H} fill="#ead9b2"/>
  <rect x={PLAN.x0} y={PLAN.y0} width={W} height="3" fill="#9dbac4"/>
  <text x={(PLAN.x0+PLAN.x1)/2} y={PLAN.y0+2.2} textAnchor="middle" fontSize="1.9" fontStyle="italic" fill="#2f4f57">řeka Morava</text>
  <polygon points={WALL} fill="none" stroke="#4a3424" strokeWidth=".9"/>
  {SITES.map(site=>[[site.x,site.y,site.w,site.h],...(site.more??[])].map(([x,y,width,height],i)=>
   <rect key={site.id+i} x={x} y={y} width={width} height={height} fill={FILL[site.style]??'#dcc795'} stroke="#6b4d2e" strokeWidth=".18"/>))}
  {SITES.map(site=>{
   const size=Math.max(.7,Math.min(1.7,site.w/(site.name.length*.52))),top=site.id==='dvur'||site.id==='ambit';
   return <text key={site.id} x={site.x+site.w/2} y={top?site.y+1.2:site.y+site.h/2+size*.35} textAnchor="middle" fontSize={size} fill="#2b1c0f">{site.name}</text>;
  })}
  {SITES.filter(site=>site.id===here).map(site=><g key="here">
   <rect x={site.x} y={site.y} width={site.w} height={site.h} fill="none" stroke="#8c1f14" strokeWidth=".55"/>
   <text x={site.x+site.w/2} y={site.y+site.h-.8} textAnchor="middle" fontSize="1.2" fontWeight="700" fill="#8c1f14">✦ zde jsi</text>
  </g>)}
 </svg>;
}
