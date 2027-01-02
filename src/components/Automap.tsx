import {SILVA_WEST,SILVA_CAVE,SILVA_BANK} from '../game/silvaOccidentalisData';
import {BANK,PALUS,PALUS_TUNNEL} from '../game/palusData';
import {isLacusMap} from '../game/lacusData';
import React from 'react';
import type {MapView} from '../game/world/worldStore';
import { CaveFire, Direction, DungeonEnemy, WorldContainer } from '../game/types';
import {awarenessOf} from '../game/enemyRoaming';
import type {EnemyCrate} from '../game/enemyCrates';
import {CELLA,FACILITIES,WING,inCella} from '../game/monasteryData';
import {PRECINCT,SITES,onMap} from '../game/precinctData';
import type {DungeonTile} from '../game/types';
import {cracksOn,crackSquares} from '../game/cracks';
import {UNDERCROFT} from '../game/undercroft';
import {UNDERCROFT_EDGES} from '../game/undercroftData';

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
  quests?: {questId:string;x:number;y:number;area:boolean;ready:boolean}[];
  seed: number;
  /** A floor the party is not on: no arrow, and `playerX`/`playerY` only say where to look. */
  still?: boolean;
  /** Draw every goal that fits, not only the near ones. */
  allQuests?: boolean;
}

const DIR_ROTATION: Record<Direction, number> = {
  0: 0,
  1: 90,
  2: 180,
  3: 270,
};

const CELL = 18, PAD = 8;
/** Squares of the big outdoor map shown at once, and how far one walks before the window moves on. */
const SPAN = 37, STEP = 6;
const HOUSES = new Set(['foculus', 'hibernaculum', 'refectorium', 'kridlo']);
function groundFill(t: DungeonTile): string {
  if (t.gate) return t.site ? '#6e4a2c' : '#efe3c4';
  if (t.site) return HOUSES.has(t.site) || t.site === 'kostel' ? '#8a4a38' : t.site === 'morava' || t.site.startsWith('piscina') ? '#9ab9bd' : t.site === 'brod' ? '#c3cfc4' : t.site === 'vinohrad' || t.site === 'sad' || t.site === 'zelna' || t.site === 'zahradaOsetrovny' ? '#aebb86' : '#c9b48a';
  if (t.kind === 'wall') return '#4a3b2c';
  if (t.kind === 'monastery_up') return '#d9a441';
  switch (t.yard) {
    case 'pond': return '#adb59c';
    case 'path': case 'trail': return '#efe3c4';
    case 'walk': return '#ddd0b2';
    case 'bank': return '#ddd2b0';
    case 'bed': return '#9caa74';
    case 'hedge': return '#6f8a55';
    case 'tree': return '#7d8a62';
    case 'scrub': return t.kind === 'bush_wall' ? '#55634b' : '#d2d4be';
    case 'wild': return '#ccd0ae';
  }
  if (t.silva) return t.kind === 'bush_wall' ? '#55634b' : '#c7cfa9';
  return '#c3cba6';
}
/** The ground of the big map in long strips instead of thousands of squares; drawn again only when the window moves. */
const Grounds = React.memo(function Grounds({ tiles, x0, y0 }: { tiles: DungeonTile[][]; x0: number; y0: number }) {
  const strips: React.ReactElement[] = [], marks: React.ReactElement[] = [];
  for (let y = y0; y < y0 + SPAN; y++) {
    const row = tiles[y];
    for (let x = x0; row && x < x0 + SPAN && x < row.length; ) {
      const fill = groundFill(row[x]);
      let n = 1;
      while (x + n < x0 + SPAN && x + n < row.length && groundFill(row[x + n]) === fill) n++;
      strips.push(<rect key={x + ',' + y} x={PAD + x * CELL} y={PAD + y * CELL} width={n * CELL + 0.6} height={CELL + 0.6} fill={fill} />);
      x += n;
    }
    for (let x = x0; row && x < x0 + SPAN && x < row.length; x++) {
      const t = row[x], sign = t.kind === 'hatch_down' ? '▼' : t.kind === 'monastery_up' ? '▲' : t.kind === 'shrine' ? '†' : t.chalkMark ? '×' : '';
      if (sign) marks.push(<text key={x + ',' + y} x={PAD + (x + 0.5) * CELL} y={PAD + (y + 0.85) * CELL} textAnchor="middle" fontSize="18" fontWeight="700" fill={sign === '▲' ? '#1f5c3a' : sign === '▼' ? '#7c2d1f' : '#3b2918'}>{sign}</text>);
    }
  }
  const names = SITES.filter((s) => s.id !== 'dvur' && s.id !== 'ambit').flatMap((s) => {
    const at = onMap(s.x + s.w / 2, s.y + s.h / 2), long = s.w * CELL, size = Math.min(17, long / (s.name.length * 0.56));
    return at.x < x0 || at.x > x0 + SPAN || at.y < y0 || at.y > y0 + SPAN || size < 8 ? [] : [
      <text key={s.id} x={PAD + at.x * CELL} y={PAD + at.y * CELL + 5} textAnchor="middle" fontSize={size} fontWeight="700" fill={HOUSES.has(s.id) ? '#f7ebd2' : '#3b2918'}>{s.name}</text>,
    ];
  });
  return <g>{strips}{marks}{names}</g>;
});
const windowStart = (at: number, size: number) => Math.max(0, Math.min(size - SPAN, Math.round((at - SPAN / 2) / STEP) * STEP));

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
  quests = [],
  seed,
  still = false,
  allQuests = false,
}) => {
  const ox=floor.originX??0,oy=floor.originY??0;
  const cell = CELL;
  const pad = PAD;
  const big = floor.id === PRECINCT;
  const largeStatic = floor.id===PALUS || floor.id===PALUS_TUNNEL || floor.id===SILVA_WEST;
  // In a wide window of the cave the squares are small; the arrow and the goals keep their size.
  const grow = floor.id === 3 ? Math.max(1, floor.width / 30) : 1;
  const wx0 = big||largeStatic ? windowStart(playerX, floor.width) : 0, wy0 = big||largeStatic ? windowStart(playerY, floor.height) : 0;
  // The north wing is kept beside the refectory, on the map it stands where it belongs: north of the Foculus
  const away = (x: number) => floor.id === -1 && x >= WING.x0;
  // The Cella likewise: it stands west of the Foculus, so the sheet grows that way once it has been entered
  const cella = (x: number) => floor.id === -1 && inCella(x);
  const west = floor.id === -1 && floor.explored.some(row => row.slice(CELLA.x0, CELLA.x1).some(Boolean)) ? CELLA.dx - CELLA.x0 : 0;
  const mapX = (x: number) => (away(x) ? x - WING.dx : cella(x) ? x - CELLA.dx : x), mapY = (x: number, y: number) => (away(x) ? y - WING.dy : y);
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
          {floor.id === PRECINCT ? 'Povrch' : floor.id < 0 ? 'Klášter' : floor.id === 0 ? 'Povrch' : floor.id === 1 ? 'Patro I' : floor.id === 2 ? 'Patro II' : floor.id === 3 ? 'Subterra' : floor.id === 4 ? 'Pod studnou' : floor.id === 5 ? 'Pod kostelem' : isLacusMap(floor) ? 'Patro III' : floor.id===PALUS?'Povrch':floor.id===PALUS_TUNNEL?'Pod Moravou':floor.id===SILVA_WEST?'Povrch':floor.id===SILVA_CAVE?'Lesní sluj':`Patro ${floor.id}`}
        </span>
      </div>

      <div className="flex justify-center">
        <svg
          viewBox={big||largeStatic ? `${PAD + wx0 * cell} ${PAD + wy0 * cell} ${Math.min(SPAN,floor.width) * cell} ${Math.min(SPAN,floor.height) * cell}` : floor.id === -1 ? `${-west * cell} ${-WING.dy * cell} ${(18 + west) * cell + pad * 2} ${(10 + WING.dy) * cell + pad * 2}` : `0 0 ${svgW} ${svgH}`}
          className={'h-auto w-full ' + (floor.id < 0 ? 'max-w-[310px]' : floor.id===3||largeStatic?'max-w-[310px]':'max-w-[230px]')}
          role="img"
          aria-label={`Pergamenová mapa: ${floor.name}`}
        >
          {/* Subtle parchment framing rule */}
          {big && <Grounds tiles={floor.tiles} x0={wx0} y0={wy0} />}
          {big&&floor.tiles[BANK.y]?.[BANK.x]?.portal?.targetFloor===PALUS&&<g><title>Vstup do močálů u brodu</title><circle cx={pad+(BANK.x+.5)*cell} cy={pad+(BANK.y+.5)*cell} r={4} fill="#c58a42" stroke="#533d25" strokeWidth="1"/></g>}
          {big&&floor.tiles[SILVA_BANK.y]?.[SILVA_BANK.x]?.portal?.targetFloor===SILVA_WEST&&<g><title>Vstup do západního lesa</title><circle cx={pad+(SILVA_BANK.x+.5)*cell} cy={pad+(SILVA_BANK.y+.5)*cell} r={4} fill="#73804f" stroke="#533d25" strokeWidth="1"/></g>}
          <rect
            x={2 - west * cell}
            y={floor.id === -1 ? 2 - WING.dy * cell : 2}
            width={(floor.id === -1 ? (18 + west) * cell + pad * 2 : svgW) - 4}
            height={(floor.id === -1 ? (10 + WING.dy) * cell + pad * 2 : svgH) - 4}
            fill="none"
            stroke="#8a6c45"
            strokeWidth="0.75"
            strokeOpacity="0.45"
          />

          {!big && floor.tiles.map((row, y) =>
            row.map((tile, x) => {
              // The Cella's east wall is the Foculus' west wall: drawn once, from the Foculus' side
              if (!floor.explored[y][x] || floor.id === -1 && x < WING.x0 && (x > 17 || y > 9) && !(cella(x) && x < CELLA.x1 && y <= CELLA.y1)) return null;
              const px = pad + mapX(x) * cell;
              const py = pad + mapY(x, y) * cell;

              const isWall =
                tile.kind === 'wall' ||
                tile.kind === 'bush_wall' ||
                tile.kind === 'secret_wall' ||
                tile.kind === 'fixture';

              let fill = floor.isOutdoors ? '#d2d4be' : '#f1e5cc';
              if (tile.kind === 'fixture') fill = '#a87b47';
              else if (isWall) fill = floor.isOutdoors ? '#55634b' : '#4a3b2c';
              else if (tile.kind === 'water') fill = '#9ab9bd';
              else if (tile.kind === 'cave_pit') fill = '#211d1a';
              else if (tile.kind === 'cave_pool') fill = '#466b79';
              else if (tile.kind === 'cave_rock') fill = '#827360';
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
                  {largeStatic&&tile.portal&&<g><title>{tile.portal.label}</title><circle cx={px+cell/2-.5} cy={py+cell/2-.5} r={3.5} fill="#c58a42" stroke="#533d25" strokeWidth="1"/></g>}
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

          {/* Thin walls between two walked squares under the church */}
          {floor.id === UNDERCROFT && UNDERCROFT_EDGES.map(([ax, ay, bx, by]) => {
            if (!floor.explored[ay]?.[ax] && !floor.explored[by]?.[bx]) return null;
            const x = pad + bx * cell - 0.5, y = pad + by * cell - 0.5, across = ax !== bx;
            return <line key={`${ax},${ay},${bx},${by}`} x1={x} y1={y} x2={across ? x : x + cell} y2={across ? y + cell : y} stroke="#4a3b2c" strokeWidth="2.2" />;
          })}

          {!big && typeof floor.id==='number' && cracksOn(floor.id).filter(c=>crackSquares(c).every(s=>floor.explored[s.y]?.[s.x])).map(c=>{
            const east=c.side==='E',x=pad+(c.x+(east?1:0))*cell-.5,y=pad+(c.y+(east?0:1))*cell-.5,s=cell/4;
            return <g key={`crack-${c.x}-${c.y}`} data-testid="map-crack"><title>Puklina v podlaze · jen skokem</title>
              <path d={east?`M${x} ${y} l2 ${s} l-3 ${s} l3 ${s} l-2 ${s}`:`M${x} ${y} l${s} 2 l${s} -3 l${s} 3 l${s} -2`} fill="none" stroke="#1c120b" strokeWidth="2.2" strokeLinejoin="bevel"/>
            </g>;
          })}

          {floor.id === -1 && (
            <g fill="#4a3520" fontSize="9.5" fontWeight="bold" textAnchor="middle">
              <text x={pad + 3.5 * cell} y={pad + 4.3 * cell}>FOCULUS</text>
              <text x={pad + 9.5 * cell} y={pad + 4.3 * cell}>COQUINA</text>
              <text x={pad + 9.5 * cell} y={pad + 8.2 * cell} fontSize="8">HIBERNACULUM</text>
              <text x={pad + 5.5 * cell} y={pad - 6.2 * cell} fontSize="8">ALA</text>
              {west > 0 && <text x={pad - 2.5 * cell} y={pad + 4.3 * cell} fontSize="8">CELLA</text>}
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
          {/* Quest goals are inked in only once the party is close. */}
          {quests.map(q=>{
            if(!allQuests&&Math.abs(q.x-playerX)+Math.abs(q.y-playerY)>(q.area?20:14)||q.x<ox||q.y<oy||q.x>=ox+floor.width||q.y>=oy+floor.height)return null;
            const x=pad+(q.x-ox)*cell+cell/2-.5,y=pad+(q.y-oy)*cell+cell/2-.5,ink=q.ready?'#3f6b2a':'#8c2d25';
            return <g key={q.questId} data-testid="map-quest"><title>{q.area?'Tady někde':'Cíl zakázky'}</title>
              {q.area?<circle cx={x} cy={y} r={cell*2.5} fill="none" stroke={ink} strokeWidth={1.6*grow} strokeDasharray={`${4*grow} ${3*grow}`}/>
                :<path transform={`translate(${x} ${y}) scale(${grow})`} d="M0 -7L6 0L0 7L-6 0Z" fill="none" stroke={ink} strokeWidth="2.2"/>}
            </g>;
          })}
          {!still && <g
            data-testid="map-party"
            transform={`translate(${pad + (mapX(playerX)-ox) * cell + cell / 2 - 0.5}, ${pad + (mapY(playerX, playerY)-oy) * cell + cell / 2 - 0.5}) rotate(${DIR_ROTATION[dir]}) scale(${big ? 2 : grow})`}
          >
            <polygon points="0,-6 4.8,5 0,2.5 -4.8,5" fill="#1e150e" stroke="#f7ebd2" strokeWidth="0.9" />
          </g>}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-[#5e4730]">
        {floor.id!==3&&<span>▲ Nahoru · ▼ Dolů</span>}
        <span>{floor.id === -1 ? '● Stanice · × Křída' : '◆ Kořist · × Křída'}</span>
        {floor.id!==-1&&<span className="w-full">? Zpozorněl · ! Pronásleduje · šipka směr hlídky</span>}
        {!still&&<span className="w-full" data-testid="map-coords">Souřadnice {playerX}, {playerY} · patro {floor.id}</span>}
      </div>
    </div>
  );
};
