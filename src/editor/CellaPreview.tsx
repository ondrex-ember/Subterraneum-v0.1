import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildMonasteryLevel,type HomeVisual} from '../game/monasteryGeometry';
import {loadMonasteryArt,type MonasteryArt} from '../game/monasteryArt';
import {createMonasteryFloor,createMonasteryState} from '../game/monasteryData';
import {getPresetAtmosphere} from '../game/titleAtmosphere';
import {computeSky} from '../game/sky';
import {loadLocalTexture} from '../game/localArtLoader';
import {cellaLayoutKey,type CellaLayout} from '../game/cellaLayout';
import type {Direction} from '../game/types';

export type CellaCamera={x:number;y:number;dir:Direction};
interface Props{layout:CellaLayout;camera:CellaCamera;view:'orbit'|'eye';night:boolean;fire:boolean;roof:boolean}
const CENTRE=new THREE.Vector3(97.5,0,10.5);
const disposeArt=(art:MonasteryArt)=>{art.materials.forEach(m=>m.dispose());art.textures.forEach(t=>t.dispose());art.geometries.forEach(g=>g.dispose());};
/** Cutaway uses the game's own room builder and art, not a second set of furniture models.
 * An actual isolated game playtest is available from the editor for player collision/interaction. */
export function CellaPreview(props:Props){
 const mount=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
 const [status,setStatus]=useState('Připravuji 3D scénu…');
 useEffect(()=>{
  if(!mount.current)return;
  const host=mount.current;let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}
  catch{setStatus('WebGL není dostupné. Půdorys a export zůstávají funkční.');return;}
  renderer.setPixelRatio(1);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.30;
  host.append(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x171613);
  const camera=new THREE.PerspectiveCamera(48,1,.08,70),orbit=new OrbitControls(camera,renderer.domElement);
  camera.position.set(108,20,28);orbit.target.copy(CENTRE);orbit.enableDamping=true;orbit.minDistance=9;orbit.maxDistance=32;orbit.maxPolarAngle=Math.PI/2-.06;
  orbit.enablePan=false;orbit.update();
  const ambient=new THREE.HemisphereLight(0xffefd6,0x423a31,2.1);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xffe6bd,1.2);sun.position.set(94,18,0);scene.add(sun);
  const root=new THREE.Group();scene.add(root);
  const lightsRoot=new THREE.Group();scene.add(lightsRoot);
  const cut=new THREE.Plane(new THREE.Vector3(0,-1,0),3.12);
  const roomPlanes=[new THREE.Plane(new THREE.Vector3(1,0,0),-89.8),new THREE.Plane(new THREE.Vector3(-1,0,0),105.25),new THREE.Plane(new THREE.Vector3(0,0,1),-2.8),new THREE.Plane(new THREE.Vector3(0,0,-1),18.25)];
  let active=true,frame=0,timer=0,art:MonasteryArt|null=null,visual:HomeVisual|null=null,fireMap:THREE.Texture|null=null,flameMat:THREE.SpriteMaterial|null=null;
  let key='',view:Props['view']|null=null,lastEye='',orbitAt=camera.position.clone();
  let lamps:{source:HomeVisual['lights'][number];light:THREE.PointLight}[]=[];
  const home=createMonasteryState();home.chest={places:24,items:{}};home.stove={lit:true,heat:7200,basket:8};
  const day=getPresetAtmosphere('sunny_day'),night=getPresetAtmosphere('moonlit_night');
  const skyDay=computeSky(day,new Date(2026,6,6,13)),skyNight=computeSky(night,new Date(2026,6,6,23));
  const clearRoom=()=>{
   visual?.dispose();visual=null;const geometries=new Set<THREE.BufferGeometry>();
   root.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});geometries.forEach(g=>g.dispose());
   root.clear();lightsRoot.clear();lamps=[];
  };
  const makeFlame=()=>{if(!flameMat)return null;const sp=new THREE.Sprite(flameMat);sp.center.set(.5,.145);return sp;};
  const rebuild=()=>{
   clearRoom();
   const map=createMonasteryFloor(latest.current.layout);
   // Only the Cella's architecture is needed here; the real game keeps the complete monastery.
   for(let y=0;y<map.tiles.length;y++)for(let x=0;x<map.tiles[y].length;x++)if(x<29||x>35||y>6)map.tiles[y][x]={kind:'wall'};
   visual=buildMonasteryLevel(root,map,art,makeFlame);
   for(const source of visual.lights)if(source.x>=89.8&&source.x<=105.3&&source.z>=2.7&&source.z<=18.4){
    const l=new THREE.PointLight(source.color,source.baseIntensity,source.distance,2);l.position.set(source.x,source.y,source.z);lightsRoot.add(l);lamps.push({source,light:l});
   }
   key=cellaLayoutKey(latest.current.layout);
  };
  try{rebuild();setStatus('3D geometrie · načítám materiály');}catch(e){setStatus('Náhled se nepodařilo sestavit: '+(e instanceof Error?e.message:'chyba')); }
  const fireUrl=new URL('../assets/subterraneum/effects/flame-a.png',import.meta.url).href;
  void Promise.allSettled([loadMonasteryArt(renderer.capabilities.getMaxAnisotropy()),loadLocalTexture(fireUrl)]).then(([a,f])=>{
   if(!active){if(a.status==='fulfilled')disposeArt(a.value);if(f.status==='fulfilled')f.value.dispose();return;}
   if(a.status==='fulfilled')art=a.value;
   if(f.status==='fulfilled'){fireMap=f.value;fireMap.colorSpace=THREE.SRGBColorSpace;fireMap.magFilter=THREE.NearestFilter;flameMat=new THREE.SpriteMaterial({map:fireMap,transparent:true,depthWrite:false});}
   try{rebuild();setStatus(art?'':'Materiály se nenačetly; zobrazeny náhradní barvy.');}catch{setStatus('3D náhled: chyba při načítání materiálů.');}
  });
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const fit=Math.min(1,800/w,500/h);renderer.setSize(Math.round(w*fit),Math.round(h*fit),false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  const tick=(ms:number)=>{
   if(!active)return;
   const p=latest.current;
   if(cellaLayoutKey(p.layout)!==key){try{rebuild();}catch(e){setStatus('Náhled: '+(e instanceof Error?e.message:'chyba'));key=cellaLayoutKey(p.layout);}}
   if(p.view!==view){
    if(view==='orbit')orbitAt=camera.position.clone();
    if(p.view==='orbit'){camera.position.copy(orbitAt);orbit.target.copy(CENTRE);orbit.enabled=true;orbit.update();}
    else{orbit.enabled=false;lastEye='';}
    view=p.view;
   }
   if(view==='orbit'){orbit.update();renderer.clippingPlanes=p.roof?roomPlanes:[...roomPlanes,cut];}
   else{
    renderer.clippingPlanes=[];
    const c=p.camera,k=[c.x,c.y,c.dir].join('/');
    if(k!==lastEye){camera.position.set((c.x+.5)*3,1.65,(c.y+.5)*3);camera.lookAt(camera.position.x+[0,1,0,-1][c.dir],1.65,camera.position.z+[-1,0,1,0][c.dir]);lastEye=k;}
   }
   ambient.intensity=p.night?.56:1.75;sun.intensity=p.night?.13:1.05;home.stove!.lit=p.fire;
   visual?.update(home,ms/1000,3,32,p.night?skyNight:skyDay,camera.position);
   for(const {source,light} of lamps){light.color.setHex(source.color);light.intensity=source.baseIntensity;light.distance=source.distance;}
   renderer.render(scene,camera);timer=window.setTimeout(()=>{if(active)frame=requestAnimationFrame(tick);},40);
  };
  frame=requestAnimationFrame(tick);
  return ()=>{active=false;clearTimeout(timer);cancelAnimationFrame(frame);ro.disconnect();orbit.dispose();clearRoom();if(art)disposeArt(art);flameMat?.dispose();fireMap?.dispose();renderer.dispose();renderer.domElement.remove();};
 },[]);
 return <div className="ce-three-frame"><div ref={mount} className="ce-three" data-testid="cella-preview"/>{status&&<span className="ce-preview-status" role="status">{status}</span>}</div>;
}
