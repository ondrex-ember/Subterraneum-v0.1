import React, { useEffect, useRef, useState } from 'react';
import { ViewportAnimState } from '../game/viewportAnimState';
import { Dungeon3DRenderer } from '../game/renderer3d';
import {
  clampPitch,
  ControlSettings,
  createFreeCameraFromState,
  FreeCameraPose,
  getTileEyeOffsetY,
  isFreeTileWalkable,
  normalizeAngle,
  stepFree3DPosition,
  yawToCardinal,
} from '../game/freeLook';
import { DIR_TO_RAD } from '../game/raycasterMath';
import { Direction, GameState } from '../game/types';
import type {ActorContact} from '../game/bestiaryLocomotion';

interface DungeonViewportProps {
  stateRef: React.MutableRefObject<GameState>;
  animRef: React.MutableRefObject<ViewportAnimState>;
  hasHotspotAction: boolean;
  chunkReadyRef: React.MutableRefObject<(x: number, y: number) => boolean>;
  controlSettings: ControlSettings;
  modalOpen: boolean;
  onCanvasInteract: () => void;
  onCatInteract: () => void;
  onFreeStepTile: (dx: number, dy: number) => void;
  onFreeSetDir: (dir: Direction) => void;
  actorIdsRef:React.MutableRefObject<ReadonlySet<string>>;
  onActorContacts:(falls:ActorContact[])=>void;
}

const TONE_COLORS: Record<NonNullable<ViewportAnimState['floatingText']>['tone'], string> = {
  hit: '#f3d8a3',
  crit: '#ffcf6b',
  combo: '#ffb447',
  miss: '#96a5bd',
  heal: '#7ee0a8',
  fear: '#e8685c',
};

const FREE_KEYS = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyR',
  'KeyV',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'ShiftLeft',
  'ShiftRight',
]);

export const DungeonViewport: React.FC<DungeonViewportProps> = ({
  stateRef,
  animRef,
  hasHotspotAction,
  chunkReadyRef,
  controlSettings,
  modalOpen,
  onCanvasInteract,
  onCatInteract,
  onFreeStepTile,
  onFreeSetDir,
  actorIdsRef,onActorContacts,
}) => {
  const [artStatus, setArtStatus] = useState<'loading' | 'ready' | 'degraded'>('loading');
  const [missing, setMissing] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const floatRef = useRef<HTMLDivElement | null>(null);
  const impactRef = useRef<HTMLDivElement | null>(null);
  const diceRef = useRef<HTMLDivElement | null>(null);
  const diceValueRef = useRef<HTMLSpanElement | null>(null);
  const diceDetailRef = useRef<HTMLSpanElement | null>(null);
  const rendererRef = useRef<Dungeon3DRenderer | null>(null);
  const actorAudioRef=useRef(onActorContacts);actorAudioRef.current=onActorContacts;
  const interactRef = useRef(onCanvasInteract);
  interactRef.current = onCanvasInteract;
  const catInteractRef = useRef(onCatInteract);
  catInteractRef.current = onCatInteract;
  const freeStepRef = useRef(onFreeStepTile);
  freeStepRef.current = onFreeStepTile;
  const freeDirRef = useRef(onFreeSetDir);
  freeDirRef.current = onFreeSetDir;
  const settingsRef = useRef(controlSettings);
  settingsRef.current = controlSettings;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  const heldKeysRef = useRef<Set<string>>(new Set());
  const freePoseRef = useRef<FreeCameraPose>(createFreeCameraFromState(stateRef.current));
  const lastSyncRef = useRef<{ floor: number; x: number; y: number; mode: ControlSettings['cameraMode'] }>({
    floor: stateRef.current.floor,
    x: stateRef.current.x,
    y: stateRef.current.y,
    mode: controlSettings.cameraMode,
  });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });
  const suppressClickUntilRef = useRef(0);

  const isFree3D = controlSettings.cameraMode === 'free3d';

  // Release pointer lock cleanly whenever mode leaves free3d, combat starts, or any modal/pause opens
  useEffect(() => {
    const s = stateRef.current;
    const blocked =
      !isFree3D ||
      modalOpen ||
      s.mode !== 'playing' ||
      Boolean(s.activeEnemyId) ||
      Boolean(s.activeContainerId) ||
      Boolean(s.activeInscription);
    if (blocked) {
      heldKeysRef.current.clear();
      if (document.pointerLockElement && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch {
          // Ignore exit lock errors
        }
      }
    }
  }, [isFree3D, modalOpen, stateRef]);

  // Pointer Lock + Keyboard state listeners for Free 3D Mode
  useEffect(() => {
    const onPointerLockChange = () => {
      const container = containerRef.current;
      const locked = Boolean(
        document.pointerLockElement &&
          container &&
          (document.pointerLockElement === container || container.contains(document.pointerLockElement))
      );
      setPointerLocked(locked);
      if (!locked) {
        heldKeysRef.current.clear();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (settingsRef.current.cameraMode !== 'free3d') return;
      const container = containerRef.current;
      if (
        !document.pointerLockElement ||
        !container ||
        (document.pointerLockElement !== container && !container.contains(document.pointerLockElement))
      ) {
        return;
      }
      const s = stateRef.current;
      if (
        s.mode !== 'playing' ||
        modalOpenRef.current ||
        s.activeEnemyId ||
        s.activeContainerId ||
        s.activeInscription
      ) {
        return;
      }
      const sens = settingsRef.current.mouseSensitivity;
      const ySign = settingsRef.current.invertY ? 1 : -1;
      const pose = freePoseRef.current;
      const dyaw = e.movementX * 0.0024 * sens;
      const dpitch = e.movementY * 0.0022 * sens * ySign;
      pose.yaw = normalizeAngle(pose.yaw + dyaw);
      pose.pitch = clampPitch(pose.pitch + dpitch);
      pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dyaw * 6));
      pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dpitch * 6));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsRef.current.cameraMode !== 'free3d') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      const s = stateRef.current;
      if (
        s.mode !== 'playing' ||
        modalOpenRef.current ||
        s.activeEnemyId ||
        s.activeContainerId ||
        s.activeInscription
      ) {
        return;
      }
      if (e.code === 'Home') {
        e.preventDefault();
        freePoseRef.current.pitch = 0;
        return;
      }
      if (FREE_KEYS.has(e.code)) {
        if (
          e.code.startsWith('Arrow') ||
          e.code === 'PageUp' ||
          e.code === 'PageDown'
        ) {
          e.preventDefault();
        }
        heldKeysRef.current.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const clearKeys = () => {
      heldKeysRef.current.clear();
      dragRef.current.active = false;
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
    };
  }, [stateRef]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const renderer = new Dungeon3DRenderer();
    rendererRef.current = renderer;
    chunkReadyRef.current = (x, y) => renderer.isChunkReady(stateRef.current, x, y);
    const debugWindow = window as Window & { __subterraRender?: () => unknown };
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('caveDev') === '1') {
      debugWindow.__subterraRender = () => renderer.caveDiagnostics();
    }
    setArtStatus('loading');
    setMissing([]);
    let artworkActive = true;
    void renderer.artReady.then((report) => {
      if (!artworkActive) return;
      setMissing(report.missing);
      setArtStatus(report.missing.length ? 'degraded' : 'ready');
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

    let lastTs = performance.now();
    let visualTime = lastTs / 1000;
    let cancelNext: (() => void) | null = null;
    let active = true;

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const rawDt = (now - lastTs) / 1000;
      const frameDt = Math.min(Math.max(rawDt, 0), 0.1);
      lastTs = now;

      const anim = animRef.current;
      const stopped = Math.min(frameDt, anim.hitStop ?? 0);
      anim.hitStop = Math.max(0, (anim.hitStop ?? 0) - frameDt);
      const dt = frameDt - stopped;
      visualTime += dt;

      if (anim.breach) {
        anim.breach.life -= dt;
        if (anim.breach.life <= 0) anim.breach = null;
      }
      if (anim.projectile) {
        anim.projectile.life -= dt * 2.9;
        if (anim.projectile.life <= 0) anim.projectile = null;
      }
      if (anim.impact) {
        anim.impact.life -= dt * 2.35;
        if (anim.impact.life <= 0) anim.impact = null;
      }
      if (anim.dice) {
        anim.dice.life -= Math.max(0, rawDt);
        if (anim.dice.life <= 0) anim.dice = null;
      }
      if (impactRef.current) {
        const i = anim.impact;
        impactRef.current.style.opacity = i && i.target !== 'enemy' ? String(Math.min(0.64, i.life * 0.8)) : '0';
        impactRef.current.dataset.kind = i?.kind ?? 'hurt';
      }
      if (diceRef.current) {
        const d = anim.dice;
        diceRef.current.style.opacity = d ? String(Math.min(1, d.life * 4)) : '0';
        diceRef.current.dataset.mode = d?.mode ?? 'normal';
        if (d && diceValueRef.current && diceDetailRef.current) {
          diceValueRef.current.textContent = String(d.value);
          diceDetailRef.current.textContent = d.detail;
        }
      }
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
        anim.floatingText.life -= Math.max(0, rawDt) * 0.9;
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

      const curState = stateRef.current;
      const curMode = settingsRef.current.cameraMode;
      let activeFreePose: FreeCameraPose | null = null;

      if (curState.mode !== 'title') {
        if (curMode === 'free3d') {
          const pose = freePoseRef.current;
          const prevSync = lastSyncRef.current;
          const teleported =
            prevSync.mode !== 'free3d' ||
            prevSync.floor !== curState.floor ||
            Math.abs(curState.x - Math.floor(pose.x)) > 1 ||
            Math.abs(curState.y - Math.floor(pose.y)) > 1;
          if (teleported) {
            const fresh = createFreeCameraFromState(curState);
            pose.x = fresh.x;
            pose.y = fresh.y;
            pose.yaw = fresh.yaw;
            pose.pitch = 0;
            pose.eyeOffsetY = fresh.eyeOffsetY;
            pose.bobAmp = 0;
            pose.swayYaw = 0;
            pose.swayPitch = 0;
          }

          const freeControlBlocked =
            curState.mode !== 'playing' ||
            modalOpenRef.current ||
            Boolean(curState.activeEnemyId) ||
            Boolean(curState.activeContainerId) ||
            Boolean(curState.activeInscription);

          if (freeControlBlocked) {
            if (document.pointerLockElement && document.exitPointerLock) {
              try {
                document.exitPointerLock();
              } catch {
                // ignore
              }
            }
            heldKeysRef.current.clear();
            const k = 1 - Math.exp(-9 * dt);
            pose.x += (curState.x + 0.5 - pose.x) * k;
            pose.y += (curState.y + 0.5 - pose.y) * k;
            const targetYaw = DIR_TO_RAD[curState.dir];
            pose.yaw = normalizeAngle(pose.yaw + normalizeAngle(targetYaw - pose.yaw) * k);
            pose.pitch += (0 - pose.pitch) * k;
            pose.bobAmp *= Math.exp(-10 * dt);
          } else {
            const keys = heldKeysRef.current;
            const forward =
              (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
              (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
            const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
            const turnYaw =
              (keys.has('KeyE') || keys.has('ArrowRight') ? 1 : 0) -
              (keys.has('KeyQ') || keys.has('ArrowLeft') ? 1 : 0);
            const turnPitch =
              (keys.has('KeyR') || keys.has('PageUp') ? 1 : 0) -
              (keys.has('KeyV') || keys.has('PageDown') ? 1 : 0);
            const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');

            if (turnYaw !== 0) {
              const dy = turnYaw * 2.05 * dt;
              pose.yaw = normalizeAngle(pose.yaw + dy);
              pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dy * 4));
            }
            if (turnPitch !== 0) {
              const dp = turnPitch * 1.45 * dt;
              pose.pitch = clampPitch(pose.pitch + dp);
              pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dp * 4));
            }

            const moved = stepFree3DPosition(
              pose.x,
              pose.y,
              pose.yaw,
              { forward, strafe, sprint },
              dt,
              (tx, ty) => isFreeTileWalkable(curState, tx, ty, chunkReadyRef.current)
            );
            pose.x = moved.x;
            pose.y = moved.y;

            const speed = dt > 0.0001 ? moved.movedDistance / dt : 0;
            const targetBob = Math.min(1, speed / 1.45);
            pose.bobAmp += (targetBob - pose.bobAmp) * (1 - Math.exp(-10 * dt));
            if (speed > 0.05) {
              pose.bobPhase += dt * (sprint ? 11.2 : 8.4);
            }

            const curTx = Math.floor(pose.x);
            const curTy = Math.floor(pose.y);
            if (curTx !== curState.x || curTy !== curState.y) {
              const dx = Math.sign(curTx - curState.x);
              const dy = Math.sign(curTy - curState.y);
              if (dx !== 0) {
                freeStepRef.current(dx, 0);
              } else if (dy !== 0) {
                freeStepRef.current(0, dy);
              }

              const afterStep = stateRef.current;
              if (afterStep.floor !== curState.floor) {
                const fresh = createFreeCameraFromState(afterStep);
                pose.x = fresh.x;
                pose.y = fresh.y;
                pose.yaw = fresh.yaw;
                pose.pitch = 0;
              } else if (afterStep.x === curState.x && afterStep.y === curState.y) {
                pose.x = Math.max(curState.x + 0.14, Math.min(curState.x + 0.86, pose.x));
                pose.y = Math.max(curState.y + 0.14, Math.min(curState.y + 0.86, pose.y));
              }
            }

            const afterMove = stateRef.current;
            if (!afterMove.activeEnemyId && afterMove.mode === 'playing') {
              const nearestDir = yawToCardinal(pose.yaw);
              if (nearestDir !== afterMove.dir) {
                freeDirRef.current(nearestDir);
              }
            }
          }

          const latestState = stateRef.current;
          const targetEyeOffset = getTileEyeOffsetY(latestState, Math.floor(pose.x), Math.floor(pose.y));
          pose.eyeOffsetY += (targetEyeOffset - pose.eyeOffsetY) * (1 - Math.exp(-8 * dt));
          const swayDecay = Math.exp(-11 * dt);
          pose.swayYaw *= swayDecay;
          pose.swayPitch *= swayDecay;
          pose.active = true;

          lastSyncRef.current = {
            floor: latestState.floor,
            x: latestState.x,
            y: latestState.y,
            mode: 'free3d',
          };
          activeFreePose = pose;
        } else {
          lastSyncRef.current = {
            floor: curState.floor,
            x: curState.x,
            y: curState.y,
            mode: 'grid',
          };
        }

        renderer.render(stateRef.current, visualTime, dt, anim, activeFreePose);
        actorIdsRef.current=renderer.activeActorIds();
        const falls=renderer.drainActorContacts();
        if(falls.length&&stateRef.current.mode==='playing')actorAudioRef.current(falls);
      }

      cancelNext = renderer.scheduleNextFrame(tick);
    };

    // Draw first WebGL frame immediately so dungeon is visible on frame 0 without black startup flash
    tick();

    return () => {
      active = false;
      artworkActive = false;
      if (cancelNext) cancelNext();
      ro.disconnect();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      renderer.dispose();
      rendererRef.current = null;actorIdsRef.current=new Set();
      chunkReadyRef.current = () => false;
      delete debugWindow.__subterraRender;
    };
  }, [stateRef, animRef, chunkReadyRef, actorIdsRef]);

  const canFreeLookNow = () => {
    const s = stateRef.current;
    return (
      settingsRef.current.cameraMode === 'free3d' &&
      s.mode === 'playing' &&
      !modalOpenRef.current &&
      !s.activeEnemyId &&
      !s.activeContainerId &&
      !s.activeInscription &&
      artStatus !== 'loading' &&
      !(artStatus === 'degraded' && !dismissed)
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canFreeLookNow()) return;
    if (document.pointerLockElement) {
      if (e.button === 2 && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (!canFreeLookNow()) {
      drag.active = false;
      return;
    }
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;
    const sens = settingsRef.current.mouseSensitivity;
    const ySign = settingsRef.current.invertY ? 1 : -1;
    const pose = freePoseRef.current;
    const dyaw = dx * 0.0046 * sens;
    const dpitch = dy * 0.004 * sens * ySign;
    pose.yaw = normalizeAngle(pose.yaw + dyaw);
    pose.pitch = clampPitch(pose.pitch + dpitch);
    pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dyaw * 5));
    pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dpitch * 5));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (drag.moved) {
      suppressClickUntilRef.current = performance.now() + 180;
    }
    drag.active = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const renderer = rendererRef.current;
    if (!container || !renderer || artStatus === 'loading' || (artStatus === 'degraded' && !dismissed)) return;
    if (performance.now() < suppressClickUntilRef.current) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (canFreeLookNow()) {
      if (document.pointerLockElement) {
        if (renderer.isPointOnCat(0.5, 0.5, stateRef.current)) {
          renderer.petCat();
          catInteractRef.current();
          return;
        }
        interactRef.current();
        return;
      }
      if (renderer.isPointOnCat(x / rect.width, y / rect.height, stateRef.current)) {
        renderer.petCat();
        catInteractRef.current();
        return;
      }
      const target = mountRef.current ?? container;
      if (typeof target.requestPointerLock === 'function') {
        try {
          const maybePromise = target.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              if (renderer.isPointInHotspot(x, y, stateRef.current)) {
                interactRef.current();
              }
            });
          }
        } catch {
          if (renderer.isPointInHotspot(x, y, stateRef.current)) {
            interactRef.current();
          }
        }
      }
      return;
    }

    if (renderer.isPointOnCat(x / rect.width, y / rect.height, stateRef.current)) {
      renderer.petCat();
      catInteractRef.current();
      return;
    }
    if (renderer.isPointInHotspot(x, y, stateRef.current)) {
      interactRef.current();
    }
  };

  const s = stateRef.current;
  const showCrosshair =
    isFree3D &&
    s.mode === 'playing' &&
    !modalOpen &&
    !s.activeEnemyId &&
    !s.activeContainerId &&
    !s.activeInscription &&
    artStatus !== 'loading';

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => {
        if (isFree3D) e.preventDefault();
      }}
      className={`relative h-full w-full select-none overflow-hidden bg-[#090706] ${
        isFree3D
          ? pointerLocked
            ? 'cursor-none'
            : 'cursor-crosshair'
          : hasHotspotAction
          ? 'cursor-pointer'
          : 'cursor-default'
      }`}
      data-testid="dungeon-viewport"
      data-camera-mode={controlSettings.cameraMode}
      data-pointer-locked={pointerLocked ? '1' : '0'}
      data-art-status={artStatus}
    >
      {/* Isolated empty mount node for Three.js WebGL canvas */}
      <div
        ref={mountRef}
        aria-label="3D WebGL gotický pohled do podzemí kláštera"
        className="pixelated absolute inset-0 h-full w-full"
      />
      {/* Ultima Underworld-inspired brass center reticle in Free 3D Mode */}
      {showCrosshair && (
        <div
          aria-hidden="true"
          data-testid="free3d-crosshair"
          className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
        >
          <svg
            viewBox="0 0 28 28"
            className="h-7 w-7 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            fill="none"
          >
            <path
              d="M14 2v7M14 19v7M2 14h7M19 14h7"
              stroke={hasHotspotAction ? '#f7d58b' : '#c5a059'}
              strokeWidth={hasHotspotAction ? '2' : '1.5'}
              strokeLinecap="square"
              opacity={pointerLocked ? 0.92 : 0.72}
            />
            <rect
              x="12.5"
              y="12.5"
              width="3"
              height="3"
              transform="rotate(45 14 14)"
              fill={hasHotspotAction ? '#ffdfa0' : '#e6cf9e'}
              opacity={pointerLocked ? 0.95 : 0.75}
            />
          </svg>
        </div>
      )}
      {/* Subtle diegetic Free 3D desktop control hint (fades out once pointer-locked) */}
      {showCrosshair && !pointerLocked && (
        <div
          data-testid="free3d-hint"
          className="pointer-events-none absolute bottom-1.5 left-3 z-10 text-[10px] tracking-wide text-[#d4c2a1]/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        >
          Volný 3D · Klik zamkne myš nebo táhni pohled · WASD pohyb · R/V nahoru/dolů · F akce
        </div>
      )}
      {artStatus === 'loading' && (
        <div className="ap051-art-message" role="status">
          <div>
            <strong>Načítám grafiku</strong>
            <small>Scriptorium · Subterraneum v0.5.1</small>
            <span className="ap051-loader" />
          </div>
        </div>
      )}
      {artStatus === 'degraded' && !dismissed && (
        <div className="ap051-art-message" role="alert" onClick={(e) => e.stopPropagation()}>
          <div>
            <strong>Nová grafika se nenačetla</strong>
            <small>{missing.join(' · ')}</small>
            <p>Nejde o zamýšlený vzhled hry. Spusť kompletní balík ve standardním prohlížeči přes START_SUBTERRANEUM.bat.</p>
            <button type="button" onClick={() => window.location.reload()}>
              Načíst znovu
            </button>
            <button type="button" onClick={() => setDismissed(true)}>
              Pokračovat se základní grafikou
            </button>
          </div>
        </div>
      )}
      {artStatus === 'degraded' && dismissed && <span className="ap051-degraded">Náhradní grafika · v0.5.1</span>}
      <div ref={impactRef} className="subterra-contact-edge" data-kind="hurt" aria-hidden="true" />
      <div ref={diceRef} className="subterra-dice-readout" data-mode="normal" aria-hidden="true">
        <span ref={diceValueRef} className="subterra-dice-face" />
        <span ref={diceDetailRef} className="subterra-dice-equation" />
      </div>
      {/* Crisp floating combat damage / combo callout (pointer-events-none, no backdrop-filter) */}
      <div
        ref={floatRef}
        className="ap05-float pointer-events-none absolute left-1/2 top-[34%] z-10 select-none font-serif text-lg font-bold tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
        style={{ opacity: 0 }}
      />
    </div>
  );
};
