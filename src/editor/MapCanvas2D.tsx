import {silvaTrailLinks} from '../game/silvaTrails';
import {SILVA_GROUNDS,silvaAsset} from '../game/silvaData';
import {planSpiderNest} from '../game/spiderNest';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CaveRoomBlueprint,
  ProceduralZoneRect,
  RoomStampPreset,
  StaticFloorBlueprint,
} from '../game/mapBlueprints';
import { buildFloorFromBlueprint } from '../game/mapBlueprints';
import type { Direction, DungeonEnemy, FloorMap, WorldContainer } from '../game/types';
import { speciesOf, speciesOfEnemy } from '../game/enemyCatalog';
import type { EnemyCrate } from '../game/enemyCrates';
import { CAT_HOLE, type EditorTool, TILE_STYLE_MAP } from './palette';

export interface CameraMarker {
  x: number;
  y: number;
  dir: Direction;
}

export interface CanvasLayerVisibility {
  grid: boolean;
  entities: boolean;
  notesAndLoot: boolean;
  proceduralZone: boolean;
  rooms: boolean;
}

interface MapCanvas2DProps {
  mode: 'floors' | 'caveRooms';
  floorBp: StaticFloorBlueprint | null;
  ghostFloor?: { floor: FloorMap; dx: number; dy: number; label: string } | null;
  enemies: DungeonEnemy[];
  crates: EnemyCrate[];
  onPlaceCreature: (x: number, y: number) => void;
  containers: WorldContainer[];
  caveRoom: CaveRoomBlueprint | null;
  tool: EditorTool;
  activeRoomStamp?: RoomStampPreset | null;
  layers: CanvasLayerVisibility;
  selectedCell: { x: number; y: number } | null;
  camera: CameraMarker;
  onPaintCell: (x: number, y: number) => void;
  onPaintRect: (x0: number, y0: number, x1: number, y1: number) => void;
  onStampRoom?: (cx: number, cy: number) => void;
  onAddRoomZone?: (x0: number, y0: number, x1: number, y1: number) => void;
  onFloodFill: (x: number, y: number) => void;
  onSelectCell: (x: number, y: number) => void;
  onEyedropper: (x: number, y: number) => void;
  onPlaceCamera: (x: number, y: number) => void;
  onStrokeStart: () => void;
}

const DIR_ANGLES: Record<Direction, number> = {
  0: -Math.PI / 2,
  1: 0,
  2: Math.PI / 2,
  3: Math.PI,
};

export const MapCanvas2D: React.FC<MapCanvas2DProps> = ({
  mode,
  floorBp,
  ghostFloor,
  enemies,
  crates,
  onPlaceCreature,
  containers,
  caveRoom,
  tool,
  activeRoomStamp,
  layers,
  selectedCell,
  camera,
  onPaintCell,
  onPaintRect,
  onStampRoom,
  onAddRoomZone,
  onFloodFill,
  onSelectCell,
  onEyedropper,
  onPlaceCamera,
  onStrokeStart,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(44);
  const [pan, setPan] = useState({ x: 48, y: 44 });
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [rectPreview, setRectPreview] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);

  const dragStateRef = useRef<{
    kind: 'none' | 'paint' | 'rect' | 'roomZone' | 'pan';
    startMouseX: number;
    startMouseY: number;
    startPanX: number;
    startPanY: number;
    rectStartX: number;
    rectStartY: number;
    lastPaintedKey: string;
  }>({
    kind: 'none',
    startMouseX: 0,
    startMouseY: 0,
    startPanX: 0,
    startPanY: 0,
    rectStartX: 0,
    rectStartY: 0,
    lastPaintedKey: '',
  });

  const mapWidth = mode === 'floors' ? (floorBp?.rows[0]?.length ?? 0) : 16;
  const mapHeight = mode === 'floors' ? (floorBp?.rows.length ?? 0) : 16;

  // Center map neatly whenever active floor or room changes
  const mapIdentity = mode === 'floors' ? `f:${floorBp?.id}:${mapWidth}x${mapHeight}` : `r:${caveRoom?.id}`;
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || mapWidth === 0 || mapHeight === 0) return;
    const availW = Math.max(300, wrap.clientWidth - 72);
    const availH = Math.max(260, wrap.clientHeight - 72);
    const fitZoom = Math.max(22, Math.min(54, Math.floor(Math.min(availW / mapWidth, availH / mapHeight))));
    setZoom(fitZoom);
    setPan({
      x: Math.round((wrap.clientWidth - mapWidth * fitZoom) * 0.5),
      y: Math.round((wrap.clientHeight - mapHeight * fitZoom) * 0.5),
    });
  }, [mapIdentity, mapWidth, mapHeight]);

  // Track Spacebar for quick canvas pan
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpaceDown(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const clientToCell = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left - pan.x;
      const py = clientY - rect.top - pan.y;
      const cx = Math.floor(px / zoom);
      const cy = Math.floor(py / zoom);
      if (cx < 0 || cy < 0 || cx >= mapWidth || cy >= mapHeight) return null;
      return { x: cx, y: cy };
    },
    [pan, zoom, mapWidth, mapHeight]
  );

  // Main Canvas Render Loop (redraws cleanly on state/hover/resize changes)
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Neutral dark drafting board background
      ctx.fillStyle = '#0e0b09';
      ctx.fillRect(0, 0, w, h);

      // Subtle drafting dots outside map bounds
      ctx.fillStyle = 'rgba(197, 160, 89, 0.08)';
      const step = Math.max(16, zoom);
      const offX = ((pan.x % step) + step) % step;
      const offY = ((pan.y % step) + step) % step;
      for (let gx = offX; gx < w; gx += step) {
        for (let gy = offY; gy < h; gy += step) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      // Draw Ghost Floor Overlay underneath/around current floor ("co je nad sebou a pod sebou")
      if (mode === 'floors' && ghostFloor) {
        const gf = ghostFloor.floor;
        ctx.save();
        for (let gy = 0; gy < gf.height; gy++) {
          for (let gx = 0; gx < gf.width; gx++) {
            const tile = gf.tiles[gy][gx];
            const isWall = tile.kind === 'wall' || tile.kind === 'bush_wall';
            const sx = pan.x + (gx + ghostFloor.dx) * zoom;
            const sy = pan.y + (gy + ghostFloor.dy) * zoom;
            ctx.fillStyle = isWall ? 'rgba(122, 168, 199, 0.05)' : 'rgba(122, 168, 199, 0.20)';
            ctx.fillRect(sx, sy, zoom, zoom);
            if (!isWall) {
              ctx.strokeStyle = 'rgba(143, 194, 230, 0.35)';
              ctx.lineWidth = 1;
              ctx.strokeRect(sx + 0.5, sy + 0.5, zoom - 1, zoom - 1);
            }
          }
        }
        // Dashed outline of ghost floor footprint
        ctx.strokeStyle = 'rgba(143, 194, 230, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(
          pan.x + ghostFloor.dx * zoom,
          pan.y + ghostFloor.dy * zoom,
          gf.width * zoom,
          gf.height * zoom
        );
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw Active Map Cells
      if (mode === 'floors' && floorBp) {
        const floor = buildFloorFromBlueprint(floorBp);
        for (let y = 0; y < floor.height; y++) {
          for (let x = 0; x < floor.width; x++) {
            const tile = floor.tiles[y][x];
            const style = TILE_STYLE_MAP[tile.kind] ?? {
              fill: '#3c3127',
              stroke: '#514335',
              textColor: '#d9c49e',
              glyph: '·',
            };
            const sx = pan.x + x * zoom;
            const sy = pan.y + y * zoom;

            ctx.fillStyle = tile.silva?SILVA_GROUNDS.find(g=>g.id===(tile.silva?.ground==='path'?'leaves':tile.silva?.ground))?.color??style.fill:style.fill;
            ctx.fillRect(sx, sy, zoom, zoom);
            if(tile.silva?.ground==='path'&&tile.kind==='floor'){
              ctx.save();ctx.beginPath();ctx.rect(sx,sy,zoom,zoom);ctx.clip();ctx.strokeStyle='#a28860';ctx.lineCap='round';ctx.lineJoin='round';
              for(const link of silvaTrailLinks(floor,x,y))for(let i=1;i<link.points.length;i++){const a=link.points[i-1],b=link.points[i];ctx.lineWidth=(a.width+b.width)*.5*zoom;ctx.beginPath();ctx.moveTo(pan.x+a.x*zoom,pan.y+a.y*zoom);ctx.lineTo(pan.x+b.x*zoom,pan.y+b.y*zoom);ctx.stroke();}
              ctx.restore();
            }
            if(tile.silva&&(tile.kind==='bush_wall'||tile.kind==='wall')){ctx.fillStyle='rgba(12,18,12,.42)';ctx.fillRect(sx,sy,zoom,zoom);}
            if(tile.silva?.asset&&zoom>=14){const a=silvaAsset(tile.silva.asset);ctx.fillStyle='#d2dabc';ctx.font='bold '+Math.max(9,zoom*.38)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(a&&['birch','beech','oak','spruce','fir'].includes(a.family)?'♠':a?.family==='rock'?'◆':'✦',sx+zoom/2,sy+zoom/2);}

            if (layers.grid) {
              ctx.strokeStyle = style.stroke;
              ctx.lineWidth = 1;
              ctx.strokeRect(sx + 0.5, sy + 0.5, zoom - 1, zoom - 1);
            }

            // Glyph
            if (zoom >= 20 && style.glyph !== '·' && !tile.silva?.asset) {
              ctx.fillStyle = style.textColor;
              ctx.font = `600 ${Math.max(10, Math.floor(zoom * 0.38))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(style.glyph, sx + zoom * 0.5, sy + zoom * 0.5);
            }

            // Small corner indicators for note / loot / lockDc / secretDc
            if (layers.notesAndLoot) {
              if (tile.loot) {
                ctx.fillStyle = '#f2c357';
                ctx.beginPath();
                ctx.arc(sx + zoom - 6, sy + 6, 3.2, 0, Math.PI * 2);
                ctx.fill();
              }
              if (tile.note) {
                ctx.fillStyle = '#a896de';
                ctx.fillRect(sx + 4, sy + 4, 5, 5);
              }
            }
            if (tile.catHole || tile.catLever || tile.barred) {
              ctx.save();
              ctx.fillStyle = CAT_HOLE.textColor;
              ctx.font = `700 ${Math.max(10, Math.floor(zoom * (tile.catHole ? 0.55 : 0.36)))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              if (tile.catHole) ctx.fillText(CAT_HOLE.glyph, sx + zoom * 0.5, sy + zoom * 0.56);
              else ctx.fillText(tile.catLever ? '⌐' : '▬', sx + zoom * 0.5, sy + zoom * 0.82);
              ctx.restore();
            }
            // Portal link indicator (⇄) for explicit cross-floor transitions
            if (tile.portal) {
              ctx.save();
              ctx.fillStyle = '#7cd7ff';
              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.textAlign = 'right';
              ctx.textBaseline = 'bottom';
              ctx.fillText(`⇄${tile.portal.targetFloor}`, sx + zoom - 3, sy + zoom - 2);
              ctx.restore();
            }
          }
        }

        // Named Room Zones (architectural labels matching Klášter sv. Carbuncula plan)
        if (layers.rooms && floorBp.rooms && floorBp.rooms.length > 0) {
          for (const room of floorBp.rooms) {
            const rx = pan.x + room.x0 * zoom;
            const ry = pan.y + room.y0 * zoom;
            const rw = (room.x1 - room.x0 + 1) * zoom;
            const rh = (room.y1 - room.y0 + 1) * zoom;
            ctx.save();
            ctx.fillStyle = `${room.color}18`;
            ctx.fillRect(rx, ry, rw, rh);
            ctx.strokeStyle = `${room.color}b5`;
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(rx + 1.5, ry + 1.5, rw - 3, rh - 3);
            ctx.setLineDash([]);
            // Compact label banner in top-left of room
            ctx.font = '600 10px "Cinzel", serif';
            const label = room.name.toUpperCase();
            const textW = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(17, 13, 10, 0.84)';
            ctx.fillRect(rx + 3, ry + 3, Math.min(rw - 6, textW + 8), 15);
            ctx.fillStyle = room.color;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(label, rx + 7, ry + 6, Math.max(24, rw - 14));
            ctx.restore();
          }
        }

        // Procedural Zone Hatched Overlay (shows where dynamic algorithm runs)
        if (layers.proceduralZone && floorBp.proceduralZone) {
          const pz: ProceduralZoneRect = floorBp.proceduralZone;
          const zx = pan.x + pz.x0 * zoom;
          const zy = pan.y + pz.y0 * zoom;
          const zw = (pz.x1 - pz.x0 + 1) * zoom;
          const zh = (pz.y1 - pz.y0 + 1) * zoom;
          ctx.save();
          ctx.fillStyle = 'rgba(214, 158, 72, 0.11)';
          ctx.fillRect(zx, zy, zw, zh);
          ctx.strokeStyle = 'rgba(227, 179, 98, 0.78)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(zx + 1, zy + 1, zw - 2, zh - 2);
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(242, 206, 138, 0.9)';
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('DYNAMICKÁ ZÓNA', zx + 5, zy + 4);
          ctx.restore();
        }

        // Entry markers (entryFromAbove / entryFromBelow)
        const drawEntryBadge = (pos: { x: number; y: number; dir: Direction } | undefined, label: string, color: string) => {
          if (!pos) return;
          const sx = pan.x + pos.x * zoom;
          const sy = pan.y + pos.y * zoom;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 2, sy + 2, zoom - 4, zoom - 4);
          ctx.fillStyle = color;
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(label, sx + 4, sy + zoom - 3);
          ctx.restore();
        };
        drawEntryBadge(floorBp.entryFromAbove, 'IN↓', '#7ce0a8');
        drawEntryBadge(floorBp.entryFromBelow, 'IN↑', '#7bc4f2');

        // Containers & Enemies
        if (layers.entities) {
          for (const c of containers) {
            const sx = pan.x + c.x * zoom;
            const sy = pan.y + c.y * zoom;
            ctx.save();
            ctx.fillStyle = '#c4964c';
            ctx.strokeStyle = '#140f0c';
            ctx.lineWidth = 1.5;
            const r = Math.max(5, zoom * 0.16);
            ctx.fillRect(sx + zoom - r * 2 - 4, sy + zoom - r * 2 - 4, r * 2, r * 2);
            ctx.strokeRect(sx + zoom - r * 2 - 4, sy + zoom - r * 2 - 4, r * 2, r * 2);
            ctx.restore();
          }

          for (const e of enemies) {
            const sx = pan.x + (e.x + 0.5) * zoom;
            const sy = pan.y + (e.y + 0.5) * zoom;
            const brush = speciesOfEnemy(e);
            const r = Math.max(8, zoom * 0.30);
            ctx.save();
            ctx.fillStyle = brush.color;
            ctx.strokeStyle = e.guardsObjective ? '#ffe184' : '#120c09';
            ctx.lineWidth = e.guardsObjective ? 2.5 : 1.8;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#120d0a';
            ctx.font = `700 ${Math.max(10, Math.floor(r * 1.15))}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(brush.badge, sx, sy + 0.5);
            if (e.caged) {
              // Bars across the badge: this one waits behind its grate
              ctx.strokeStyle = '#120d0a';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              for (const dx of [-0.62, 0.62]) {
                const half = Math.sqrt(1 - dx * dx) * r;
                ctx.moveTo(sx + dx * r, sy - half);
                ctx.lineTo(sx + dx * r, sy + half);
              }
              ctx.stroke();
            }
            ctx.restore();
          }

          for (const c of crates) {
            const { badge, color } = speciesOf(c.species);
            const w = zoom * 0.66;
            const sx = pan.x + (c.x + 0.5) * zoom - w / 2;
            const sy = pan.y + (c.y + 0.5) * zoom - w / 2;
            ctx.save();
            ctx.fillStyle = '#6d4826';
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.fillRect(sx, sy, w, w);
            ctx.strokeRect(sx, sy, w, w);
            ctx.fillStyle = '#ffe7bd';
            ctx.font = `700 ${Math.max(9, Math.floor(w * 0.5))}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badge + (c.count > 1 ? c.count : ''), sx + w / 2, sy + w / 2 + 1);
            ctx.restore();
          }
        }
      } else if (mode === 'caveRooms' && caveRoom) {
        // 16x16 Cave Room Stamp Canvas
        for (let y = 0; y < 16; y++) {
          const row = caveRoom.rows[y] ?? '';
          for (let x = 0; x < 16; x++) {
            const ch = row[x] ?? '#';
            const sx = pan.x + x * zoom;
            const sy = pan.y + y * zoom;
            const isBorder = x === 0 || y === 0 || x === 15 || y === 15;

            ctx.fillStyle = ch === '#' ? (isBorder ? '#161210' : '#211c19') : ch === '~' ? '#1d3c4d' : '#3d332a';
            ctx.fillRect(sx, sy, zoom, zoom);

            if (layers.grid) {
              ctx.strokeStyle = isBorder ? 'rgba(197,160,89,0.22)' : 'rgba(255,255,255,0.08)';
              ctx.lineWidth = 1;
              ctx.strokeRect(sx + 0.5, sy + 0.5, zoom - 1, zoom - 1);
            }

            if (ch === '~' && zoom >= 20) {
              ctx.fillStyle = '#a5daf7';
              ctx.font = `600 ${Math.max(10, Math.floor(zoom * 0.38))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('≈', sx + zoom * 0.5, sy + zoom * 0.5);
            }
          }
        }

        // Inner safe carving guide (1..14) + 4-edge procedural portal arrows
        ctx.save();
        ctx.strokeStyle = 'rgba(197, 160, 89, 0.55)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(pan.x + zoom, pan.y + zoom, 14 * zoom, 14 * zoom);
        ctx.setLineDash([]);

        // Portal edge labels (where Floor 3 algorithm connects tunnels)
        ctx.fillStyle = '#c5a059';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PORTÁL S', pan.x + 8 * zoom, pan.y + zoom * 0.5);
        ctx.fillText('PORTÁL J', pan.x + 8 * zoom, pan.y + 15.5 * zoom);
        ctx.fillText('Z', pan.x + zoom * 0.5, pan.y + 8 * zoom);
        ctx.fillText('V', pan.x + 15.5 * zoom, pan.y + 8 * zoom);

        // Authored spider colony: expose its full territory and actual spawn cells.
        if(caveRoom.spiderNest){
          const n=planSpiderNest(1465,caveRoom.rows.flatMap(row=>[...row].map(c=>({kind:c==='#'?'wall' as const:c==='~'?'water' as const:'floor' as const}))),[{x:caveRoom.anchor[0],y:caveRoom.anchor[1]}],caveRoom.spiderNest);
          if(n){
            ctx.fillStyle='rgba(190,166,135,.13)';ctx.fillRect(pan.x+n.x0*zoom,pan.y+n.y0*zoom,zoom*8,zoom*8);
            ctx.strokeStyle='#c9a989';ctx.setLineDash([3,3]);ctx.strokeRect(pan.x+n.x0*zoom,pan.y+n.y0*zoom,zoom*8,zoom*8);ctx.setLineDash([]);
            for(const [i,p] of [n.mother,...n.young].entries()){
              ctx.fillStyle=i===0?'#b8a48e':'#c34b35';ctx.beginPath();ctx.arc(pan.x+(p.x+.5)*zoom,pan.y+(p.y+.5)*zoom,Math.max(4,zoom*.24),0,Math.PI*2);ctx.fill();
              ctx.fillStyle='#160f0c';ctx.font='bold 10px monospace';ctx.fillText(i===0?'M':'A',pan.x+(p.x+.5)*zoom,pan.y+(p.y+.5)*zoom);
            }
          }
        }
        // Anchor marker
        const [ax, ay] = caveRoom.anchor;
        const asx = pan.x + (ax + 0.5) * zoom;
        const asy = pan.y + (ay + 0.5) * zoom;
        ctx.strokeStyle = '#ffd670';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(asx, asy, Math.max(7, zoom * 0.28), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd670';
        ctx.beginPath();
        ctx.arc(asx, asy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live 3D Camera Marker on 2D Canvas
      if (camera.x >= 0 && camera.y >= 0 && camera.x < mapWidth && camera.y < mapHeight) {
        const cx = pan.x + (camera.x + 0.5) * zoom;
        const cy = pan.y + (camera.y + 0.5) * zoom;
        const ang = DIR_ANGLES[camera.dir];
        const coneLen = zoom * 0.85;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(247, 213, 139, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, coneLen, -0.45, 0.45);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f7d58b';
        ctx.strokeStyle = '#120d0a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Rectangle drag preview
      if (rectPreview) {
        const x0 = Math.min(rectPreview.x0, rectPreview.x1);
        const y0 = Math.min(rectPreview.y0, rectPreview.y1);
        const x1 = Math.max(rectPreview.x0, rectPreview.x1);
        const y1 = Math.max(rectPreview.y0, rectPreview.y1);
        ctx.fillStyle = 'rgba(197, 160, 89, 0.24)';
        ctx.fillRect(pan.x + x0 * zoom, pan.y + y0 * zoom, (x1 - x0 + 1) * zoom, (y1 - y0 + 1) * zoom);
        ctx.strokeStyle = '#f5d285';
        ctx.lineWidth = 2;
        ctx.strokeRect(pan.x + x0 * zoom, pan.y + y0 * zoom, (x1 - x0 + 1) * zoom, (y1 - y0 + 1) * zoom);
      }

      // Selected Cell Outline
      if (selectedCell && selectedCell.x < mapWidth && selectedCell.y < mapHeight) {
        ctx.strokeStyle = '#ffe59c';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(
          pan.x + selectedCell.x * zoom + 1,
          pan.y + selectedCell.y * zoom + 1,
          zoom - 2,
          zoom - 2
        );
      }

      // Room Stamp Hover Preview
      if (
        mode === 'floors' &&
        tool === 'roomStamp' &&
        activeRoomStamp &&
        hover &&
        mapWidth >= 3 &&
        mapHeight >= 3
      ) {
        const rw = Math.min(activeRoomStamp.interiorW, mapWidth - 2);
        const rh = Math.min(activeRoomStamp.interiorH, mapHeight - 2);
        const x0 = Math.max(1, Math.min(mapWidth - 1 - rw, hover.x - Math.floor(rw / 2)));
        const y0 = Math.max(1, Math.min(mapHeight - 1 - rh, hover.y - Math.floor(rh / 2)));
        ctx.save();
        ctx.fillStyle = `${activeRoomStamp.color}2e`;
        ctx.fillRect(pan.x + x0 * zoom, pan.y + y0 * zoom, rw * zoom, rh * zoom);
        ctx.strokeStyle = activeRoomStamp.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(pan.x + x0 * zoom + 1, pan.y + y0 * zoom + 1, rw * zoom - 2, rh * zoom - 2);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f8ecd4';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${activeRoomStamp.label} (${rw * 3}×${rh * 3} m)`,
          pan.x + (x0 + rw / 2) * zoom,
          pan.y + (y0 + rh / 2) * zoom
        );
        ctx.restore();
      }

      // Hover Highlight
      if (hover && hover.x < mapWidth && hover.y < mapHeight && tool !== 'roomStamp') {
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          pan.x + hover.x * zoom + 0.5,
          pan.y + hover.y * zoom + 0.5,
          zoom - 1,
          zoom - 1
        );
      }

      // Coordinate Rulers along top & left of map
      ctx.fillStyle = '#9e8e76';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (let x = 0; x < mapWidth; x++) {
        ctx.fillText(String(x), pan.x + (x + 0.5) * zoom, pan.y - 6);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let y = 0; y < mapHeight; y++) {
        ctx.fillText(String(y), pan.x - 8, pan.y + (y + 0.5) * zoom);
      }

      ctx.restore();
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [
    mode,
    floorBp,
    ghostFloor,
    enemies,
    crates,
    containers,
    caveRoom,
    tool,
    activeRoomStamp,
    layers,
    selectedCell,
    camera,
    zoom,
    pan,
    hover,
    rectPreview,
    mapWidth,
    mapHeight,
  ]);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const nextZoom = Math.max(18, Math.min(72, zoom + (e.deltaY < 0 ? 4 : -4)));
    if (nextZoom === zoom) return;
    const scale = nextZoom / zoom;
    setPan({
      x: Math.round(mx - (mx - pan.x) * scale),
      y: Math.round(my - (my - pan.y) * scale),
    });
    setZoom(nextZoom);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);

    // Middle click or Space+Left click => Pan
    if (e.button === 1 || (e.button === 0 && spaceDown)) {
      dragStateRef.current = {
        kind: 'pan',
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        rectStartX: 0,
        rectStartY: 0,
        lastPaintedKey: '',
      };
      return;
    }

    const cell = clientToCell(e.clientX, e.clientY);
    if (!cell) return;

    // Right click => Quick Inspect cell
    if (e.button === 2) {
      onSelectCell(cell.x, cell.y);
      return;
    }

    if (e.button !== 0) return;

    // Shift+Click places the 3D preview camera directly on that tile
    if (e.shiftKey || tool === 'camera') {
      onPlaceCamera(cell.x, cell.y);
      return;
    }

    if (tool === 'select') {
      onSelectCell(cell.x, cell.y);
      return;
    }
    if (tool === 'eyedropper') {
      onEyedropper(cell.x, cell.y);
      return;
    }
    if (tool === 'fill') {
      onStrokeStart();
      onFloodFill(cell.x, cell.y);
      return;
    }
    if (tool === 'creature' && mode === 'floors') {
      onPlaceCreature(cell.x, cell.y);
      onSelectCell(cell.x, cell.y);
      return;
    }
    if (tool === 'roomStamp' && mode === 'floors' && onStampRoom) {
      onStrokeStart();
      onStampRoom(cell.x, cell.y);
      onSelectCell(cell.x, cell.y);
      return;
    }
    if (tool === 'roomZone' && mode === 'floors') {
      dragStateRef.current = {
        kind: 'roomZone',
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        rectStartX: cell.x,
        rectStartY: cell.y,
        lastPaintedKey: '',
      };
      setRectPreview({ x0: cell.x, y0: cell.y, x1: cell.x, y1: cell.y });
      return;
    }
    if (tool === 'rect') {
      dragStateRef.current = {
        kind: 'rect',
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        rectStartX: cell.x,
        rectStartY: cell.y,
        lastPaintedKey: '',
      };
      setRectPreview({ x0: cell.x, y0: cell.y, x1: cell.x, y1: cell.y });
      return;
    }

    // Brush tool
    onStrokeStart();
    dragStateRef.current = {
      kind: 'paint',
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      rectStartX: 0,
      rectStartY: 0,
      lastPaintedKey: `${cell.x},${cell.y}`,
    };
    onPaintCell(cell.x, cell.y);
    onSelectCell(cell.x, cell.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragStateRef.current;
    if (d.kind === 'pan') {
      setPan({
        x: Math.round(d.startPanX + (e.clientX - d.startMouseX)),
        y: Math.round(d.startPanY + (e.clientY - d.startMouseY)),
      });
      return;
    }

    const cell = clientToCell(e.clientX, e.clientY);
    setHover(cell);
    if (!cell) return;

    if (d.kind === 'paint') {
      const key = `${cell.x},${cell.y}`;
      if (key !== d.lastPaintedKey) {
        d.lastPaintedKey = key;
        onPaintCell(cell.x, cell.y);
      }
    } else if (d.kind === 'rect' || d.kind === 'roomZone') {
      setRectPreview({ x0: d.rectStartX, y0: d.rectStartY, x1: cell.x, y1: cell.y });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragStateRef.current;
    if (d.kind === 'rect' && rectPreview) {
      onStrokeStart();
      onPaintRect(rectPreview.x0, rectPreview.y0, rectPreview.x1, rectPreview.y1);
      setRectPreview(null);
    } else if (d.kind === 'roomZone' && rectPreview && onAddRoomZone) {
      onStrokeStart();
      onAddRoomZone(rectPreview.x0, rectPreview.y0, rectPreview.x1, rectPreview.y1);
      setRectPreview(null);
    }
    dragStateRef.current.kind = 'none';
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const cursorClass = spaceDown
    ? 'cursor-grab'
    : tool === 'select'
      ? 'cursor-default'
      : tool === 'eyedropper'
        ? 'cursor-crosshair'
        : 'cursor-cell';

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#0e0b09]">
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => setHover(null)}
        onContextMenu={(e) => e.preventDefault()}
        className={`block h-full w-full ${cursorClass}`}
        data-testid="map-builder-canvas"
      />

      {/* Quiet bottom status & zoom bar (no overlap at any width) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 bg-[#120e0b]/92 px-3 py-1.5 font-mono text-[11px] tabular-nums text-[#cfc1a8] border border-[#c5a059]/25">
          <span className="shrink-0">
            Pole: {hover ? `${hover.x}, ${hover.y}` : '—'}
          </span>
          <span className="shrink-0 text-[#c5a059]/40">·</span>
          <span className="shrink-0">
            Rozměr: {mapWidth}×{mapHeight} ({mapWidth * 3}×{mapHeight * 3} m)
          </span>
          <span className="shrink-0 text-[#c5a059]/40">·</span>
          <span className="shrink-0">1 pole = 3×3 m</span>
          {ghostFloor && (
            <>
              <span className="shrink-0 text-[#c5a059]/40">·</span>
              <span className="truncate text-[#8fc2e6]" title={`Průsvit: ${ghostFloor.label}`}>
                Průsvit: {ghostFloor.label}
              </span>
            </>
          )}
        </div>

        {/* Bottom-right zoom controls */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 bg-[#120e0b]/92 p-1 border border-[#c5a059]/25">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(18, z - 6))}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Oddálit"
          >
            −
          </button>
          <span className="w-11 text-center font-mono text-[11px] tabular-nums text-[#bfa986]">{zoom}px</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(72, z + 6))}
            className="h-7 w-7 cursor-pointer font-mono text-xs text-[#e8dcc4] hover:bg-[#2a2018]"
            title="Přiblížit"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
};
