import React, { useEffect, useRef, useState } from 'react';
import { ViewportAnimState } from '../game/viewportAnimState';
import { Dungeon3DRenderer } from '../game/renderer3d';
import { GameState } from '../game/types';

interface DungeonViewportProps {
  stateRef: React.MutableRefObject<GameState>;
  animRef: React.MutableRefObject<ViewportAnimState>;
  hasHotspotAction: boolean;
  chunkReadyRef:React.MutableRefObject<(x:number,y:number)=>boolean>;
  onCanvasInteract: () => void;
  onCatInteract:()=>void;
}

const TONE_COLORS: Record<NonNullable<ViewportAnimState['floatingText']>['tone'], string> = {
  hit: '#f3d8a3',
  crit: '#ffcf6b',
  combo: '#ffb447',
  miss: '#96a5bd',
  heal: '#7ee0a8',
  fear: '#e8685c',
};

export const DungeonViewport: React.FC<DungeonViewportProps> = ({
  stateRef,
  animRef,
  hasHotspotAction,
  chunkReadyRef,
  onCanvasInteract,
  onCatInteract,
}) => {
  const [artStatus,setArtStatus]=useState<'loading'|'ready'|'degraded'>('loading');
  const [missing,setMissing]=useState<string[]>([]);
  const [dismissed,setDismissed]=useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const floatRef = useRef<HTMLDivElement | null>(null);
  const impactRef=useRef<HTMLDivElement|null>(null);
  const diceRef=useRef<HTMLDivElement|null>(null);
  const diceValueRef=useRef<HTMLSpanElement|null>(null);
  const diceDetailRef=useRef<HTMLSpanElement|null>(null);
  const rendererRef = useRef<Dungeon3DRenderer | null>(null);
  const interactRef = useRef(onCanvasInteract);
  interactRef.current = onCanvasInteract;

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const renderer = new Dungeon3DRenderer();
    rendererRef.current = renderer;
    chunkReadyRef.current=(x,y)=>renderer.isChunkReady(stateRef.current,x,y);
    const debugWindow=window as Window & {__subterraRender?:()=>unknown};
    if(import.meta.env.DEV&&new URLSearchParams(location.search).get('caveDev')==='1')debugWindow.__subterraRender=()=>renderer.caveDiagnostics();
    setArtStatus('loading');
    setMissing([]);
    let artworkActive=true;
    void renderer.artReady.then(report=>{
      if(!artworkActive)return;
      setMissing(report.missing);
      setArtStatus(report.missing.length?'degraded':'ready');
    });

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const resize = () => {
      if (!container) return;
      renderer.setViewportSize(container.clientWidth, container.clientHeight);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let lastTs = performance.now(),visualTime=lastTs/1000;
    let cancelNext: (() => void) | null = null;
    let active = true;

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const rawDt = (now - lastTs) / 1000;
      const frameDt = Math.min(Math.max(rawDt, 0), 0.1);
      lastTs = now;

      const anim = animRef.current;
      const stopped=Math.min(frameDt,anim.hitStop??0);
      anim.hitStop=Math.max(0,(anim.hitStop??0)-frameDt);
      const dt=frameDt-stopped;visualTime+=dt;
      if(anim.breach){anim.breach.life-=dt;if(anim.breach.life<=0)anim.breach=null;}
      if(anim.projectile){anim.projectile.life-=dt*2.9;if(anim.projectile.life<=0)anim.projectile=null;}
      if(anim.impact){anim.impact.life-=dt*2.35;if(anim.impact.life<=0)anim.impact=null;}
      if(anim.dice){anim.dice.life-=Math.max(0,rawDt);if(anim.dice.life<=0)anim.dice=null;}
      if(impactRef.current){const i=anim.impact;impactRef.current.style.opacity=i&&i.target!=='enemy'?String(Math.min(.64,i.life*.8)): '0';impactRef.current.dataset.kind=i?.kind??'hurt';}
      if(diceRef.current){const d=anim.dice;diceRef.current.style.opacity=d?String(Math.min(1,d.life*4)):'0';diceRef.current.dataset.mode=d?.mode??'normal';if(d&&diceValueRef.current&&diceDetailRef.current){diceValueRef.current.textContent=String(d.value);diceDetailRef.current.textContent=d.detail;}}
      if (anim.stepPulse > 0) anim.stepPulse = Math.max(0, anim.stepPulse - dt * 5.2);
      if (Math.abs(anim.turnPulse) > 0.005) {
        anim.turnPulse *= Math.pow(0.001, dt);
      } else {
        anim.turnPulse = 0;
      }
      if (anim.shake > 0) anim.shake = Math.max(0, anim.shake - dt * 26);
      if (anim.hitFlash > 0) anim.hitFlash = Math.max(0, anim.hitFlash - dt * 5.5);
      if (anim.weaponSwing) {
        const speed = anim.weaponSwing.kind === 'guard' ? 1.5 : 2.1;
        anim.weaponSwing.life -= dt * speed;
        if (anim.weaponSwing.life <= 0) anim.weaponSwing = null;
      }
      if (anim.floatingText) {
        anim.floatingText.life -= Math.max(0,rawDt) * 0.9;
        if (anim.floatingText.life <= 0) anim.floatingText = null;
      }

      // Update lightweight floating combat callout directly via DOM ref (zero React re-renders!)
      const floatEl = floatRef.current;
      if (floatEl) {
        const ft = anim.floatingText;
        if (ft && ft.life > 0) {
          const lift = (1 - Math.min(1, ft.life)) * 28;
          floatEl.style.opacity = String(Math.min(1, ft.life * 1.4));
          floatEl.style.transform = `translate(-50%, ${-lift}px)`;
          floatEl.style.color = TONE_COLORS[ft.tone] ?? '#f3d8a3';
          if (floatEl.textContent !== ft.text) floatEl.textContent = ft.text;
          floatEl.dataset.tone = ft.tone;
        } else {
          floatEl.style.opacity = '0';
        }
      }

      if (stateRef.current.mode !== 'title') {
        renderer.render(stateRef.current, visualTime, dt, anim);
      }

      cancelNext = renderer.scheduleNextFrame(tick);
    };

    // Draw first WebGL frame immediately so dungeon is visible on frame 0 without black startup flash
    tick();

    return () => {
      active = false;
      artworkActive=false;
      if (cancelNext) cancelNext();
      ro.disconnect();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      renderer.dispose();
      rendererRef.current = null;
      chunkReadyRef.current=()=>false;delete debugWindow.__subterraRender;
    };
  }, [stateRef, animRef,chunkReadyRef]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const renderer = rendererRef.current;
    if (!container || !renderer || artStatus==='loading' || (artStatus==='degraded'&&!dismissed)) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if(renderer.isPointOnCat(x/rect.width,y/rect.height,stateRef.current)){
      renderer.petCat();onCatInteract();return;
    }
    if (renderer.isPointInHotspot(x, y, stateRef.current)) {
      interactRef.current();
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className={`relative h-full w-full overflow-hidden bg-[#090706] ${
        hasHotspotAction ? 'cursor-pointer' : 'cursor-default'
      }`}
      data-testid="dungeon-viewport"
      data-art-status={artStatus}
    >
      {/* Isolated empty mount node for Three.js WebGL canvas */}
      <div
        ref={mountRef}
        aria-label="3D WebGL gotický pohled do podzemí kláštera"
        className="pixelated absolute inset-0 h-full w-full"
      />
      {artStatus==='loading'&&<div className="ap051-art-message" role="status"><div><strong>Načítám grafiku</strong><small>Scriptorium · Subterraneum v0.5.1</small><span className="ap051-loader"/></div></div>}
      {artStatus==='degraded'&&!dismissed&&<div className="ap051-art-message" role="alert" onClick={e=>e.stopPropagation()}><div>
        <strong>Nová grafika se nenačetla</strong>
        <small>{missing.join(' · ')}</small>
        <p>Nejde o zamýšlený vzhled hry. Spusť kompletní balík ve standardním prohlížeči přes START_SUBTERRANEUM.bat.</p>
        <button type="button" onClick={()=>window.location.reload()}>Načíst znovu</button>
        <button type="button" onClick={()=>setDismissed(true)}>Pokračovat se základní grafikou</button>
      </div></div>}
      {artStatus==='degraded'&&dismissed&&<span className="ap051-degraded">Náhradní grafika · v0.5.1</span>}
      <div ref={impactRef} className="subterra-contact-edge" data-kind="hurt" aria-hidden="true"/>
      <div ref={diceRef} className="subterra-dice-readout" data-mode="normal" aria-hidden="true"><span ref={diceValueRef} className="subterra-dice-face"/><span ref={diceDetailRef} className="subterra-dice-equation"/></div>
      {/* Crisp floating combat damage / combo callout (pointer-events-none, no backdrop-filter) */}
      <div
        ref={floatRef}
        className="ap05-float pointer-events-none absolute left-1/2 top-[34%] z-10 select-none font-serif text-lg font-bold tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
        style={{ opacity: 0 }}
      />
    </div>
  );
};
