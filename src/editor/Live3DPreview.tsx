import {nestEnemies,linkStaticSpiders} from '../game/spiderNest';
import React, { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { createInitialGameState } from '../game/engine';
import { buildFloorFromBlueprint, type CaveRoomBlueprint, type StaticFloorBlueprint } from '../game/mapBlueprints';
import { Dungeon3DRenderer } from '../game/renderer3d';
import type { EnemyCrate } from '../game/enemyCrates';
import type { Direction, DungeonEnemy, FloorMap, GameState, WorldContainer } from '../game/types';
import type { ViewportAnimState } from '../game/viewportAnimState';
import type { CameraMarker } from './MapCanvas2D';

interface Live3DPreviewProps {
  mode: 'floors' | 'caveRooms';
  floorBp: StaticFloorBlueprint | null;
  allFloorBps: StaticFloorBlueprint[];
  enemies: DungeonEnemy[];
  crates: EnemyCrate[];
  containers: WorldContainer[];
  caveRoom: CaveRoomBlueprint | null;
  camera: CameraMarker;
  onMoveCamera: (next: CameraMarker) => void;
  onPlaytestFromHere?: () => void;
}

const DIR_LABELS: Record<Direction, string> = {
  0: 'Sever (S)',
  1: 'Východ (V)',
  2: 'Jih (J)',
  3: 'Západ (Z)',
};

const DIR_DELTAS: Record<Direction, { dx: number; dy: number }> = {
  0: { dx: 0, dy: -1 },
  1: { dx: 1, dy: 0 },
  2: { dx: 0, dy: 1 },
  3: { dx: -1, dy: 0 },
};

function buildPreviewGameState(
  mode: 'floors' | 'caveRooms',
  floorBp: StaticFloorBlueprint | null,
  allFloorBps: StaticFloorBlueprint[],
  enemies: DungeonEnemy[],
  containers: WorldContainer[],
  caveRoom: CaveRoomBlueprint | null,
  camera: CameraMarker,
  crates: EnemyCrate[]
): GameState {
  const base = createInitialGameState(1465, true);
  base.torchFuel = 92;
  base.activeEnemyId = null;
  base.activeContainerId = null;
  base.activeInscription = null;

  if (mode === 'floors' && floorBp) {
    for (const bp of allFloorBps) {
      base.floors[bp.id] = buildFloorFromBlueprint(bp);
    }
    base.floor = floorBp.id;
    const f = base.floors[floorBp.id];
    base.x = Math.max(0, Math.min(f.width - 1, camera.x));
    base.y = Math.max(0, Math.min(f.height - 1, camera.y));
    base.dir = camera.dir;
    base.enemies = linkStaticSpiders(structuredClone(enemies));
    base.containers = structuredClone(containers);
    base.crates = structuredClone(crates);
    // Mark entire floor explored so fog/visibility behaves predictably in editor preview
    f.explored = f.tiles.map((r) => r.map(() => true));
    return base;
  }

  // Cave room 16x16 live preview rendered in Floor 2 vaulted crypt/cave atmosphere
  if (mode === 'caveRooms' && caveRoom) {
    const tiles = caveRoom.rows.map((row) =>
      row.split('').map((ch) => ({
        kind: (ch === '#' ? 'wall' : ch === '~' ? 'water' : 'floor') as 'wall' | 'water' | 'floor',
      }))
    );
    const previewFloor: FloorMap = {
      id: 2,
      name: caveRoom.name,
      subtitle: 'Jeskynní místnost 16×16',
      era: 'Patro III · Náhled',
      isOutdoors: false,
      width: 16,
      height: 16,
      tiles,
      explored: tiles.map((r) => r.map(() => true)),
    };
    base.floors[2] = previewFloor;
    base.floor = 2;
    base.x = Math.max(0, Math.min(15, camera.x));
    base.y = Math.max(0, Math.min(15, camera.y));
    base.dir = camera.dir;
    base.enemies = caveRoom.spiderNest?nestEnemies(1465,0,0,tiles.flat(),[{x:caveRoom.anchor[0],y:caveRoom.anchor[1]}],caveRoom.spiderNest,2):[];
    base.containers = [];
    base.crates = [];
    return base;
  }

  return base;
}

export const Live3DPreview: React.FC<Live3DPreviewProps> = ({
  mode,
  floorBp,
  allFloorBps,
  enemies,
  crates,
  containers,
  caveRoom,
  camera,
  onMoveCamera,
  onPlaytestFromHere,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<GameState>(
    buildPreviewGameState(mode, floorBp, allFloorBps, enemies, containers, caveRoom, camera, crates)
  );
  const animRef = useRef<ViewportAnimState>({
    stepPulse: 0,
    turnPulse: 0,
    shake: 0,
    hitFlash: 0,
    weaponSwing: null,
    floatingText: null,
  });

  // Update preview GameState immediately on every edit
  stateRef.current = buildPreviewGameState(mode, floorBp, allFloorBps, enemies, containers, caveRoom, camera, crates);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const renderer = new Dungeon3DRenderer();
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
      const dt = Math.min(Math.max((now - lastTs) / 1000, 0), 0.1);
      lastTs = now;
      visualTime += dt;
      renderer.render(stateRef.current, visualTime, dt, animRef.current);
      // Preview has no audio mixer; discard model motion pulses to keep queues bounded.
      renderer.drainActorContacts();
      cancelNext = renderer.scheduleNextFrame(tick);
    };
    tick();

    return () => {
      active = false;
      if (cancelNext) cancelNext();
      ro.disconnect();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  const stepForward = (delta: 1 | -1) => {
    const v = DIR_DELTAS[camera.dir];
    const maxW = mode === 'floors' ? (floorBp?.rows[0]?.length ?? 1) : 16;
    const maxH = mode === 'floors' ? (floorBp?.rows.length ?? 1) : 16;
    const nx = Math.max(0, Math.min(maxW - 1, camera.x + v.dx * delta));
    const ny = Math.max(0, Math.min(maxH - 1, camera.y + v.dy * delta));
    onMoveCamera({ ...camera, x: nx, y: ny });
  };

  const turn = (delta: -1 | 1) => {
    const nextDir = ((((camera.dir + delta) % 4) + 4) % 4) as Direction;
    onMoveCamera({ ...camera, dir: nextDir });
  };

  return (
    <div className="flex flex-col border-b border-[#c5a059]/25 bg-[#090706]">
      <div className="flex items-center justify-between gap-2 border-b border-[#c5a059]/20 bg-[#17120e] px-3 py-1.5 text-xs">
        <span className="font-display text-[11px] font-semibold tracking-wider text-[#e8dcc4]">
          Živý 3D náhled
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-[#b5a389]">
            ({camera.x}, {camera.y}) · {DIR_LABELS[camera.dir]}
          </span>
          {mode === 'floors' && onPlaytestFromHere && (
            <button
              type="button"
              onClick={onPlaytestFromHere}
              data-testid="playtest-from-here"
              className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/45 bg-[#292016] px-2 py-0.5 text-[10px] font-medium text-[#f5e4c3] hover:border-[#c5a059] hover:bg-[#382b1d]"
              title="Spustit hru přímo na této pozici kamery"
            >
              <Play size={10} />
              <span>Hrát odsud</span>
            </button>
          )}
        </div>
      </div>

      <div ref={containerRef} className="relative h-[228px] w-full overflow-hidden bg-[#090706]">
        <div ref={mountRef} className="pixelated absolute inset-0 h-full w-full" />

        {/* Subtle bottom-right camera navigation controls */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-[#120e0b]/88 p-1 border border-[#c5a059]/30">
          <button
            type="button"
            onClick={() => turn(-1)}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Otočit vlevo"
          >
            ↺
          </button>
          <button
            type="button"
            onClick={() => stepForward(1)}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Krok vpřed"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => stepForward(-1)}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Krok vzad"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => turn(1)}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Otočit vpravo"
          >
            ↻
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-2 bg-[#120e0b]/80 px-2 py-1 text-[10px] text-[#c4b399]">
          Shift + klik na mapu přesune kameru
        </div>
      </div>
    </div>
  );
};
