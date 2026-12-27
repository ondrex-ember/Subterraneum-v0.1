import React from 'react';
import type {MapView} from '../game/world/worldStore';
import { CaveFire, Direction, DungeonEnemy, WorldContainer } from '../game/types';
import {awarenessOf} from '../game/enemyRoaming';
import type {EnemyCrate} from '../game/enemyCrates';
import {FACILITIES} from '../game/monasteryData';

interface AutomapProps {
  floor: MapView;
  playerX: number;
  playerY: number;
  dir: Direction;
  enemies: DungeonEnemy[];
  visibleEnemies?:ReadonlySet<string>;
  containers?: WorldContainer[];
  crates?: EnemyCrate[];
  fires?: (CaveFire&{lit:boolean})[];
  seed: number;
}

const DIR_ROTATION: Record<Direction, number> = {
  0: 0,
  1: 90,
  2: 180,
  3: 270,
};

export const Automap: React.FC<AutomapProps> = ({
  floor,
  playerX,
  playerY,
  dir,
  enemies,
  visibleEnemies,
  containers = [],
  crates = [],
  fires = [],
  seed,
}) => {
  const ox=floor.originX??0,oy=floor.originY??0;
  const cell = 18;
  const pad = 8;
  const svgW = floor.width * cell + pad * 2;
  // An authored floor grows on the parchment as it is discovered; its unknown rest is neither drawn nor hinted at.
  const lastSeen = floor.explored.reduce((last, row, y) => (row.some(Boolean) ? y : last), 0);
  const rowsShown = floor.id === 3 || floor.id < 0 ? floor.height : Math.min(floor.height, Math.max(10, lastSeen + 1));
  const svgH = rowsShown * cell + pad * 2;

  return (
    <div className="ap03-map-card border border-[#c5a059]/30 bg-[#e6d7b9] p-3 text-[#2b2016] shadow-[inset_0_0_24px_rgba(92,66,34,0.28)]">
      <div className="mb-2 flex items-baseline justify-between gap-2 border-b border-[#6e5232]/30 pb-1.5">
        <div className="min-w-0">
          <div className="font-display text-[11px] font-bold leading-tight tracking-wide text-[#3b2918] uppercase">
            {floor.name}
          </div>
          <div className="text-[11px] text-[#5e4730]">
            {floor.era} · Žíla #{seed}
          </div>
        </div>
        <span className="font-mono-num text-[11px] font-semibold text-[#5e4730] shrink-0">
          {floor.id < 0 ? 'Klášter' : floor.id === 0 ? 'Povrch' : floor.id === 1 ? 'Patro I' : floor.id === 2 ? 'Patro II' : floor.id === 3 ? 'Subterra' : `Patro ${floor.id}`}
        </span>
      </div>

      <div className="flex justify-center">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={'h-auto w-full ' + (floor.id < 0 ? 'max-w-[310px]' : floor.id===3?'max-w-[310px]':'max-w-[230px]')}
          role="img"
          aria-label={`Pergamenová mapa: ${floor.name}`}
        >
          {/* Subtle parchment framing rule */}
          <rect
            x="2"
            y="2"
            width={svgW - 4}
            height={svgH - 4}
            fill="none"
            stroke="#8a6c45"
            strokeWidth="0.75"
            strokeOpacity="0.45"
          />

          {floor.tiles.map((row, y) =>
            row.map((tile, x) => {
              if (!floor.explored[y][x]) return null;
              const px = pad + x * cell;
              const py = pad + y * cell;

              const isWall =
                tile.kind === 'wall' ||
                tile.kind === 'bush_wall' ||
                tile.kind === 'secret_wall' ||
                tile.kind === 'fixture';

              let fill = floor.isOutdoors ? '#d2d4be' : '#f1e5cc';
              if (tile.site) fill = tile.site && ['foculus', 'hibernaculum', 'refectorium'].includes(tile.site) ? '#8a4a38' : '#c9b48a';
              else if (tile.yard === 'path') fill = '#efe3c4';
              else if (tile.yard === 'grass') fill = '#c3cba6';
              else if (tile.yard === 'bed') fill = '#9caa74';
              else if (tile.kind === 'fixture') fill = '#a87b47';
              else if (isWall) fill = floor.isOutdoors ? '#55634b' : '#4a3b2c';
              else if (tile.kind === 'water') fill = '#9ab9bd';
              else if (tile.kind === 'gas') fill = '#a7c6ab';
              else if (tile.kind==='breach'||tile.kind==='breach_return')fill='#668a6b';
              else if (tile.kind === 'sealed_deep') fill = '#6e241b';
              else if (tile.procedural) fill = '#e5d4b2';

              return (
                <g key={`${x}-${y}`}>
                  <rect
                    x={px}
                    y={py}
                    width={cell - 1}
                    height={cell - 1}
                    fill={fill}
                    stroke="#6e5232"
                    strokeOpacity={isWall ? 0.5 : 0.25}
                    strokeWidth="0.6"
                  />

                  {/* Locked grate */}
                  {tile.kind === 'door_locked' && (
                    <line
                      x1={px + 2}
                      y1={py + cell / 2}
                      x2={px + cell - 3}
                      y2={py + cell / 2}
                      stroke="#8c2d25"
                      strokeWidth="2.4"
                    />
                  )}

                  {/* Open door / opened secret */}
                  {(tile.kind === 'door_open' || tile.kind === 'secret_open') && (
                    <circle cx={px + cell / 2 - 0.5} cy={py + cell / 2 - 0.5} r="2.2" fill="#8a6c45" />
                  )}

                  {/* Stairs / Hatch */}
                  {tile.kind === 'hatch_down' && floor.id === -1 && <title>Moravský poklop · Staré sklepy</title>}
                  {tile.kind === 'foculus_up' && <title>Žebřík · Foculus</title>}
                  {(tile.kind === 'hatch_up' ||
                    tile.kind === 'stairs_up' ||
                    tile.kind === 'monastery_up' ||
                    tile.kind === 'foculus_up') && (
                    <text
                      x={px + cell / 2 - 0.5}
                      y={py + cell - 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#1f5c3a"
                    >
                      ▲
                    </text>
                  )}
                  {(tile.kind === 'hatch_down' ||
                    tile.kind === 'stairs_down' ||
                    tile.kind === 'monastery_down') && (
                    <text
                      x={px + cell / 2 - 0.5}
                      y={py + cell - 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#7c2d1f"
                    >
                      ▼
                    </text>
                  )}

                  {/* Uncollected Alcove / Shrine / Inscription */}
                  {tile.kind === 'alcove' && tile.loot && !tile.loot.collected && (
                    <circle cx={px + cell / 2 - 0.5} cy={py + cell / 2 - 0.5} r="3" fill="#b98324" />
                  )}
                  {(tile.kind === 'inscription' || tile.kind === 'shrine') && (
                    <text
                      x={px + cell / 2 - 0.5}
                      y={py + cell - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#4a3520"
                    >
                      †
                    </text>
                  )}

                  {tile.wallFacility?.face===2&&<g><title>{FACILITIES[tile.wallFacility.facility].label}</title><line x1={px+2} y1={py+cell-1} x2={px+cell-3} y2={py+cell-1} stroke="#517b7c" strokeWidth="2.7"/></g>}
                  {tile.wallFacility?.facility==='chest'&&<g><title>{FACILITIES.chest.label}</title><rect x={px+2} y={py+5} width={4} height={cell-11} fill="#8a5a2c" stroke="#4a3520" strokeWidth="1"/></g>}
                  {tile.facility && (
                    <g>
                      <title>{tile.note?.title}</title>
                      <circle cx={px + cell / 2} cy={py + cell / 2} r={3.5} fill="#e1c494" stroke="#67482b" strokeWidth="1" />
                    </g>
                  )}

                  {/* Chalk mark */}
                  {tile.chalkMark && (
                    <path
                      d={`M${px + 4} ${py + 4} L${px + cell - 5} ${py + cell - 5} M${px + cell - 5} ${py + 4} L${px + 4} ${py + cell - 5}`}
                      stroke="#3b2918"
                      strokeWidth="1.4"
                    />
                  )}
                </g>
              );
            })
          )}

          {floor.id === -1 && (
            <g fill="#4a3520" fontSize="9.5" fontWeight="bold" textAnchor="middle">
              <text x={pad + 3.5 * cell} y={pad + 4.3 * cell}>FOCULUS</text>
              <text x={pad + 9.5 * cell} y={pad + 4.3 * cell}>COQUINA</text>
              <text x={pad + 9.5 * cell} y={pad + 8.2 * cell} fontSize="8">HIBERNACULUM</text>
            </g>
          )}

          {/* Unlooted Deadbody Boxes / Dropped Packs on explored tiles */}
          {containers
            .filter((c) => !c.looted && c.floor === floor.id && floor.explored[c.y-oy]?.[c.x-ox])
            .map((c) => {
              const cx = pad + (c.x-ox) * cell + cell / 2 - 0.5;
              const cy = pad + (c.y-oy) * cell + cell / 2 - 0.5;
              return (
                <g key={c.id}>
                  <title>{c.label}</title>
                  <polygon
                    points={`${cx},${cy - 4.5} ${cx + 4.5},${cy} ${cx},${cy + 4.5} ${cx - 4.5},${cy}`}
                    fill="#c58b28"
                    stroke="#3b2415"
                    strokeWidth="0.9"
                  />
                </g>
              );
            })}

          {floor.id===3&&fires.filter(f=>floor.explored[f.y-oy]?.[f.x-ox]).map(f=>{
            const x=pad+(f.x-ox)*cell+cell/2,y=pad+(f.y-oy)*cell+cell/2;
            return <g key={f.x+','+f.y} transform={`translate(${x},${y})`}>
              <title>{f.stage==='camp'?'Tábořiště':f.stage==='hearth'?'Ohniště':'Oheň'} · {f.lit?'hoří':'vyhaslé'}</title>
              <path d="M -5 5 L 5 5 L 4 2 L 1 3 L -4 1 Z" fill="#604a35"/>
              <path d="M -3 1 Q -5 -2 -1 -6 L 0 -2 L 3 -5 Q 6 -1 3 2 Z" stroke="#67472d" strokeWidth=".7" fill={f.lit?'#df8a34':'#817c68'}/>
              {f.stage!=='fire'&&<ellipse cy="4" rx="6" ry="3" fill="none" stroke="#544a3b" strokeWidth="1.2"/>}
              {f.stage==='camp'&&<path d="M -7 0 L -4 -6 L -1 0 Z" fill="#b69862" stroke="#544a3b" strokeWidth=".8"/>}
            </g>;
          })}
          {crates
            .filter((c) => !c.opened && c.floor === floor.id && floor.explored[c.y - oy]?.[c.x - ox])
            .map((c) => {
              const x = pad + (c.x - ox) * cell + 3, y = pad + (c.y - oy) * cell + 3, w = cell - 7;
              return (
                <g key={c.id}>
                  <title>Zatlučená bedna</title>
                  <rect x={x} y={y} width={w} height={w} fill="#8a5a2c" stroke="#3b2415" strokeWidth="1.1" />
                  <path d={`M${x} ${y} L${x + w} ${y + w} M${x + w} ${y} L${x} ${y + w}`} stroke="#3b2415" strokeWidth="1" />
                </g>
              );
            })}
          {/* Awareness marks are only shown for genuinely visible actors. */}
          {enemies
            .filter(e=>!e.defeated&&e.hp>0&&e.floor===floor.id&&(visibleEnemies?visibleEnemies.has(e.id):floor.explored[e.y-oy]?.[e.x-ox])&&e.x>=ox&&e.x<ox+floor.width&&e.y>=oy&&e.y<oy+floor.height)
            .map(e=>{
              const a=awarenessOf(e,{seed}),cx=pad+(e.x-ox)*cell+cell/2-.5,cy=pad+(e.y-oy)*cell+cell/2-.5;
              const color=a.level==='alerted'?'#942b24':a.level==='suspicious'?'#bb842a':'#69594a';
              return <g key={e.id} transform={`translate(${cx} ${cy})`} data-awareness={a.level}>
                <title>{e.name} · {a.level==='alerted'?'Pronásleduje':a.level==='suspicious'?'Zpozorněl':'Netuší o tobě'}</title>
                {e.dnd.archetype==='humanoid'&&<path d="M0 -7 L-2 -3 L2 -3 Z" fill={color} transform={`rotate(${DIR_ROTATION[a.facing]})`}/>}
                <circle r="4.8" fill={color} stroke="#f5e6cc" strokeWidth="1"/>
                {a.level!=='unaware'&&<text x="0" y="2.8" fill="#fff3db" fontSize="7.5" fontWeight="bold" textAnchor="middle">{a.level==='suspicious'?'?':'!'}</text>}
              </g>;
            })}

          {/* Directional Player Arrow */}
          <g
            transform={`translate(${pad + (playerX-ox) * cell + cell / 2 - 0.5}, ${pad + (playerY-oy) * cell + cell / 2 - 0.5}) rotate(${DIR_ROTATION[dir]})`}
          >
            <polygon points="0,-6 4.8,5 0,2.5 -4.8,5" fill="#1e150e" stroke="#f7ebd2" strokeWidth="0.9" />
          </g>
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-[#5e4730]">
        <span>{floor.id===3?`Souřadnice ${playerX}, ${playerY}`:'▲ Nahoru · ▼ Dolů'}</span>
        <span>{floor.id === -1 ? '● Stanice · × Křída' : '◆ Kořist · × Křída'}</span>
        {floor.id!==-1&&<span className="w-full">? Zpozorněl · ! Pronásleduje · šipka směr hlídky</span>}
      </div>
    </div>
  );
};
