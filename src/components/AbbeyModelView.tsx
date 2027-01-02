/** The model of the abbey, big and sharp, with the eye free round it (docs/MODEL-KLASTERA.md). It is opened from the
 * armchair at the table of the Cella and drawn by its own renderer at the full sharpness of the screen; the room stays
 * as it was behind it. Nothing here changes the game. */
import {useCallback,useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {MODEL_BOARD,abbeyKey,buildAbbeyModel,type AbbeyMark,type AbbeyModel,type AbbeyState} from '../game/abbeyModel';
import {ABBEY_FOV,clampEye,eyePosition,flyPerch,homeEye,labelRank,pickDistance,placeLabels,siteOnModel,slid,standingOf,turned,unnamed,zoomed,
 type AbbeyEye,type FlyPerch} from '../game/abbeyView';
import {churchSmall} from '../game/churchView';
import {siteById} from '../game/precinctData';

export interface AbbeyFly {
 /** Why the fly cannot go just now, or nothing. */
 why:string|null;
 go:(at:FlyPerch,name:string)=>void;
}
interface Props {
 abbey:AbbeyState;
 /** The hearth of the Foculus burns: it smokes. */
 hearth:boolean;
 /** The author also sees the names of what has no sign. */
 secrets:boolean;
 fly?:AbbeyFly;
 onClose:()=>void;
}
interface Stage {renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.PerspectiveCamera;model:AbbeyModel|null;
 eye:AbbeyEye;goal:AbbeyEye|null;moved:boolean;width:number;height:number}

export function AbbeyModelView({abbey,hearth,secrets,fly,onClose}:Props){
 const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),labels=useRef(new Map<string,HTMLButtonElement>());
 const stage=useRef<Stage|null>(null),hearthRef=useRef(hearth),abbeyRef=useRef(abbey);
 hearthRef.current=hearth;abbeyRef.current=abbey;
 const [marks,setMarks]=useState<AbbeyMark[]>([]),[picked,setPicked]=useState<string|null>(null),[names,setNames]=useState(true),[failed,setFailed]=useState(false);
 const namesRef=useRef(names),pickedRef=useRef(picked),marksRef=useRef(marks);
 namesRef.current=names;pickedRef.current=picked;marksRef.current=marks;
 const closeRef=useRef(onClose);closeRef.current=onClose;

 /** The eye put somewhere by hand; `glide` lets it travel there. */
 const look=useCallback((next:(e:AbbeyEye)=>AbbeyEye,glide=false)=>{
  const s=stage.current;if(!s)return;
  const e=clampEye(next(s.goal??s.eye),s.width/Math.max(1,s.height));
  s.moved=true;
  if(glide)s.goal=e;else{s.eye=e;s.goal=null;}
 },[]);
 const whole=useCallback(()=>{
  const s=stage.current;if(!s)return;
  setPicked(null);s.moved=false;s.goal=homeEye(s.width/Math.max(1,s.height));
 },[]);
 const choose=useCallback((id:string|null)=>{
  setPicked(id);
  const m=id?marksRef.current.find(q=>q.id===id):undefined;
  const s=stage.current;
  if(m&&s)look(e=>({...e,x:m.x,z:m.z,dist:Math.min(e.dist,pickDistance(s.width/Math.max(1,s.height)))}),true);
 },[look]);

 // The renderer, the lamps and the loop live as long as the window
 useEffect(()=>{
  const box=root.current!,view=canvas.current!;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({canvas:view,antialias:true,alpha:true});}catch{setFailed(true);return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(ABBEY_FOV,1,.01,40);
  scene.add(new THREE.HemisphereLight(0xdde6f2,0x4a3726,1.5));
  const sun=new THREE.DirectionalLight(0xfff0d6,2);sun.position.set(-1.2,1.8,.9);scene.add(sun);
  // the top of the table it lies on
  const wood=new THREE.MeshLambertMaterial({color:0x3a2415}),top=new THREE.BoxGeometry(MODEL_BOARD.w*1.5,.04,MODEL_BOARD.d*1.5);
  const table=new THREE.Mesh(top,wood);table.position.y=-.0205;scene.add(table);
  const s:Stage={renderer,scene,camera,model:null,eye:homeEye(1),goal:null,moved:false,width:1,height:1};
  stage.current=s;
  const size=()=>{
   const w=Math.max(1,box.clientWidth),h=Math.max(1,box.clientHeight);
   s.width=w;s.height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
   if(!s.moved){s.eye=homeEye(w/h);s.goal=null;}else s.eye=clampEye(s.eye,w/h);
  };
  size();
  const watch=new ResizeObserver(size);watch.observe(box);
  const at=new THREE.Vector3();
  let frame=0,last=performance.now(),shownAt=0;
  const draw=(now:number)=>{
   frame=requestAnimationFrame(draw);
   const dt=Math.min(.1,(now-last)/1000);last=now;
   if(s.goal){
    const k=1-Math.exp(-9*dt),g=s.goal,e=s.eye;
    const turn=Math.atan2(Math.sin(g.yaw-e.yaw),Math.cos(g.yaw-e.yaw));
    s.eye={yaw:e.yaw+turn*k,pitch:e.pitch+(g.pitch-e.pitch)*k,dist:e.dist+(g.dist-e.dist)*k,x:e.x+(g.x-e.x)*k,z:e.z+(g.z-e.z)*k};
    if(Math.abs(g.dist-e.dist)<.002&&Math.hypot(g.x-e.x,g.z-e.z)<.002&&Math.abs(turn)<.004){s.eye=g;s.goal=null;}
   }
   const p=eyePosition(s.eye);camera.position.set(p.x,p.y,p.z);camera.lookAt(s.eye.x,MODEL_BOARD.ground,s.eye.z);camera.updateMatrixWorld();
   s.model?.update(now/1000,hearthRef.current);
   renderer.render(scene,camera);
   // the names follow their places; which of them fit is asked a few times a second
   const want=[];
   const again=now-shownAt>150;
   for(const m of marksRef.current){
    const el=labels.current.get(m.id);if(!el)continue;
    at.set(m.x,m.top+.006,m.z).project(camera);
    const x=(at.x+1)/2*s.width,y=(1-at.y)/2*s.height;
    el.style.transform=`translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if(again)want.push({id:m.id,x,y,w:el.offsetWidth||80,h:el.offsetHeight||18,seen:at.z<1});
   }
   if(again){
    shownAt=now;
    const first=pickedRef.current,order=want.filter(w=>w.seen&&(namesRef.current||w.id===first))
     .sort((a,b)=>(a.id===first?-1:labelRank(a.id))-(b.id===first?-1:labelRank(b.id)));
    // the title and the buttons keep their room
    const corner=box.getBoundingClientRect(),taken=[...box.querySelectorAll('.abbey-head,.abbey-tools,.abbey-card')].map(el=>{
     const r=el.getBoundingClientRect();return {id:'',x:r.left-corner.left+r.width/2,y:r.bottom-corner.top,w:r.width,h:r.height};
    });
    const fit=placeLabels(order,s.width,s.height,taken);
    for(const [id,el] of labels.current){const on=fit.has(id);el.style.visibility=on?'visible':'hidden';}
   }
  };
  frame=requestAnimationFrame(draw);

  // One finger turns, two bring near and slide, a short touch asks what is there
  const fingers=new Map<number,{x:number;y:number}>();
  let travelled=0,many=false;
  const down=(e:PointerEvent)=>{
   e.preventDefault();view.setPointerCapture?.(e.pointerId);
   if(!fingers.size){travelled=0;many=false;}else many=true;
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});root.current?.focus({preventScroll:true});
  };
  const move=(e:PointerEvent)=>{
   const f=fingers.get(e.pointerId);if(!f)return;
   const dx=e.clientX-f.x,dy=e.clientY-f.y;
   if(fingers.size===1){
    travelled+=Math.abs(dx)+Math.abs(dy);
    if(travelled>6&&!many)look(eye=>e.buttons&2||e.shiftKey?slid(eye,dx,dy,s.height):turned(eye,dx,dy));
   }else if(fingers.size===2){
    const other=[...fingers].find(([id])=>id!==e.pointerId)![1];
    const before=Math.hypot(f.x-other.x,f.y-other.y),after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
    look(eye=>slid(zoomed(eye,before/Math.max(8,after)),dx/2,dy/2,s.height));
   }
   f.x=e.clientX;f.y=e.clientY;
  };
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const up=(e:PointerEvent)=>{
   if(!fingers.delete(e.pointerId)||fingers.size||many||travelled>6||e.button!==0||!s.model)return;
   const r=view.getBoundingClientRect();
   ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(ndc,camera);
   const hit=ray.intersectObject(s.model.group,true).find(h=>h.object.visible&&h.object.parent?.name!=='abbey-smoke');
   const site=hit&&siteOnModel(hit.point.x,hit.point.z);
   choose(site&&!unnamed(site.id,secrets)?site.id:null);
  };
  const cancel=(e:PointerEvent)=>{fingers.delete(e.pointerId);};
  const wheel=(e:WheelEvent)=>{e.preventDefault();look(eye=>zoomed(eye,Math.exp(e.deltaY*.0012)));};
  const menu=(e:Event)=>e.preventDefault();
  view.addEventListener('pointerdown',down);view.addEventListener('pointermove',move);view.addEventListener('pointerup',up);
  view.addEventListener('pointercancel',cancel);view.addEventListener('wheel',wheel,{passive:false});view.addEventListener('contextmenu',menu);
  return ()=>{
   cancelAnimationFrame(frame);watch.disconnect();
   view.removeEventListener('pointerdown',down);view.removeEventListener('pointermove',move);view.removeEventListener('pointerup',up);
   view.removeEventListener('pointercancel',cancel);view.removeEventListener('wheel',wheel);view.removeEventListener('contextmenu',menu);
   s.model?.dispose();top.dispose();wood.dispose();renderer.dispose();stage.current=null;
  };
 },[choose,look,secrets]);

 // The model is built after the window has painted, and again whenever the grounds change
 const key=abbeyKey(abbey);
 useEffect(()=>{
  const id=window.setTimeout(()=>{
   const s=stage.current;if(!s)return;
   const model=buildAbbeyModel(abbeyRef.current,{church:churchSmall,selfLit:.04});
   s.model?.dispose();s.model=model;s.scene.add(model.group);
   setMarks(model.marks.filter(m=>!unnamed(m.id,secrets)));
  },30);
  return ()=>window.clearTimeout(id);
 },[key,secrets]);

 // While the model is open the keys belong to it, none reaches the room behind
 useEffect(()=>{
  root.current?.focus({preventScroll:true});
  const onKey=(e:KeyboardEvent)=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.key==='Tab'||/^F\d+$/.test(e.key))return;
   e.stopImmediatePropagation();
   const k=e.key.toLowerCase();
   // a button with the focus is pressed the usual way
   if((k==='enter'||k===' ')&&document.activeElement instanceof HTMLButtonElement)return;
   e.preventDefault();
   if(k==='escape'){if(e.repeat)return;if(pickedRef.current)setPicked(null);else closeRef.current();}
   else if(k==='f'){if(!e.repeat)closeRef.current();}
   else if(k==='arrowleft'||k==='a'||k==='q')look(eye=>turned(eye,-40,0),true);
   else if(k==='arrowright'||k==='d'||k==='e')look(eye=>turned(eye,40,0),true);
   else if(k==='arrowup'||k==='w')look(eye=>turned(eye,0,-30),true);
   else if(k==='arrowdown'||k==='s')look(eye=>turned(eye,0,30),true);
   else if(k==='+'||k==='=')look(eye=>zoomed(eye,.8),true);
   else if(k==='-'||k==='_')look(eye=>zoomed(eye,1.25),true);
   else if(k==='r'||k==='0')whole();
   else if(k==='p')setNames(v=>!v);
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>window.removeEventListener('keydown',onKey,true);
 },[look,whole]);

 const site=picked?siteById(picked):undefined,standing=site&&standingOf(site,abbey.map),perch=site&&fly?flyPerch(site.id):null;
 const press=(act:()=>void)=>(e:React.MouseEvent<HTMLButtonElement>)=>{e.currentTarget.blur();root.current?.focus({preventScroll:true});act();};
 return <div className="abbey-view" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Model kláštera" data-testid="abbey-view"
   data-marks={marks.length}>
  <canvas ref={canvas} data-testid="abbey-canvas"/>
  <div className="abbey-names">
   {marks.map(m=><button type="button" key={m.id} tabIndex={-1} data-testid={'abbey-name-'+m.id} data-on={m.id===picked||undefined}
     ref={el=>{if(el)labels.current.set(m.id,el);else labels.current.delete(m.id);}} onClick={press(()=>choose(m.id))}>{m.name}</button>)}
  </div>
  <div className="abbey-head"><small>MONASTERIUM IN PARVO</small><strong>Model kláštera</strong></div>
  <div className="abbey-tools">
   <button type="button" data-testid="abbey-near" aria-label="Přiblížit" onClick={press(()=>look(e=>zoomed(e,.72),true))}>+</button>
   <button type="button" data-testid="abbey-far" aria-label="Oddálit" onClick={press(()=>look(e=>zoomed(e,1.39),true))}>−</button>
   <button type="button" data-testid="abbey-whole" onClick={press(whole)}>Celek</button>
   <button type="button" data-testid="abbey-names" aria-pressed={names} onClick={press(()=>setNames(v=>!v))}>Popisky</button>
   <button type="button" data-testid="abbey-close" onClick={onClose}>Zavřít</button>
  </div>
  {!marks.length&&!failed&&<p className="abbey-wait" role="status">Skládám model…</p>}
  {failed&&<p className="abbey-wait" role="alert">Tenhle prohlížeč model nevykreslí.</p>}
  {site?<div className="abbey-card" data-testid="abbey-card">
    <button type="button" className="abbey-card-x" aria-label="Zavřít popis" onClick={press(()=>setPicked(null))}>×</button>
    <small>{site.latin}</small><strong>{site.name}</strong>
    {standing&&<em>{standing}</em>}
    <p>{site.body}</p>
    {fly&&perch&&<>
     <button type="button" className="abbey-fly" data-testid="abbey-fly" disabled={!!fly.why} onClick={e=>{e.currentTarget.blur();fly.go(perch,site.name);}}>Přeletět muškou sem</button>
     {fly.why&&<small className="abbey-why">{fly.why}</small>}
    </>}
   </div>
   :<p className="abbey-hint">Táhnutím otáčej, kolečkem nebo dvěma prsty přibliž, klepnutím vyber stavbu.</p>}
 </div>;
}
