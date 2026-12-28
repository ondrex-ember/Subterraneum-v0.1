/** The heaven painted on a canvas: the stars in their places and the Moon in her true shape.
 * The dome over the open ground and the views out of the windows both draw from here. */
import * as THREE from 'three';
import {toHorizon,type Horizon,type Moon} from './astro';
import {STARS} from './starCatalogue';
import type {Sky} from './sky';

const TINT=['232,238,252','190,212,255','255,212,166'];
export interface StarDot extends Horizon{
 /** radius in degrees of the sky */
 size:number;
 alpha:number;
 rgb:string;
 /** bright enough to have a little glow round it */
 glow:boolean;
}
/** Every star above the horizon that the night shows now. */
export function starsUp(sky:Sky):StarDot[]{
 const out:StarDot[]=[];
 if(sky.stars<=0)return out;
 for(let i=0;i<STARS.length;i+=4){
  const at=toHorizon(STARS[i],STARS[i+1],sky.sidereal);
  if(at.elevation<1)continue;
  const mag=STARS[i+2],low=Math.min(1,at.elevation/14);
  // five steps of brightness, so that the figures of the sky stand out from the dust round them
  const [size,alpha]=mag<=.6?[.56,1]:mag<=1.6?[.46,1]:mag<=2.7?[.37,.96]:mag<=3.6?[.27,.7]:[.2,.45];
  out.push({...at,size,alpha:alpha*sky.stars*low,rgb:TINT[STARS[i+3]],glow:mag<=1.6});
 }
 return out;
}

/** The disc of the Moon: `r` in pixels, the lit edge turned the way one sees it. `squash` widens it
 * where the canvas is later stretched the other way. */
export function paintMoon(g:CanvasRenderingContext2D,moon:Pick<Moon,'lit'|'limb'>,x:number,y:number,r:number,squash=1):void{
 g.save();g.translate(x,y);g.scale(squash,1);g.rotate(moon.limb);
 // Drawn with the lit side up and then turned. The dark part is only just there, by the earth shine.
 g.fillStyle='rgba(120,134,168,.16)';g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
 if(moon.lit>.004){
  const lit=Math.min(1,moon.lit),terminator=r*(2*lit-1);
  g.beginPath();g.arc(0,0,r,Math.PI,Math.PI*2);
  // back along the line between day and night: it bulges with a full moon and hollows with a crescent
  g.ellipse(0,0,r,Math.max(.01,Math.abs(terminator)),0,0,Math.PI,terminator<0);
  g.closePath();g.fillStyle='#ecdfbd';g.fill();
  g.clip();
  g.rotate(-moon.limb);
  g.fillStyle='rgba(120,112,100,.28)';
  for(const [dx,dy,s] of [[-.34,-.28,.3],[.06,-.44,.22],[.22,-.1,.26],[-.2,.18,.2],[.42,.22,.16],[-.02,.46,.13]]){
   g.beginPath();g.arc(dx*r,dy*r,s*r,0,Math.PI*2);g.fill();
  }
 }
 g.restore();
}

/** A disc to hang in the sky of the open ground; `wear` puts tonight's Moon on it. `radius` is that of
 * the Moon herself, the picture round her carries a little of her glow. */
export function createMoonDisc(radius=1.04):THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>{
 const SIZE=256,R=64;
 const canvas=typeof document==='undefined'?null:document.createElement('canvas');
 if(canvas)canvas.width=canvas.height=SIZE;
 const texture=canvas?new THREE.CanvasTexture(canvas):null;
 if(texture)texture.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,fog:false,toneMapped:false});
 let worn='';
 material.userData.selfLit='moon';
 material.userData.wear=(moon:Pick<Moon,'lit'|'limb'>)=>{
  const g=canvas?.getContext('2d'),state=Math.round(moon.lit*200)+'|'+Math.round(moon.limb*60);
  if(!g||state===worn)return;
  worn=state;g.clearRect(0,0,SIZE,SIZE);
  const glow=g.createRadialGradient(SIZE/2,SIZE/2,R*.6,SIZE/2,SIZE/2,SIZE/2);
  glow.addColorStop(0,`rgba(190,204,240,${.26*moon.lit})`);glow.addColorStop(1,'rgba(190,204,240,0)');
  g.fillStyle=glow;g.fillRect(0,0,SIZE,SIZE);
  paintMoon(g,moon,SIZE/2,SIZE/2,R);
  texture!.needsUpdate=true;
 };
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(radius*SIZE/R,radius*SIZE/R),material);
 return mesh;
}
