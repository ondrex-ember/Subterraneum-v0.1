import type { EnemySpriteId, TileKind } from '../game/types';

export type EditorTool = 'brush' | 'rect' | 'fill' | 'roomStamp' | 'roomZone' | 'select' | 'eyedropper' | 'camera';

export interface TilePaletteItem {
  kind: TileKind;
  label: string;
  short: string;
  group: 'architecture' | 'transitions' | 'hazards' | 'interactive';
  fill: string;
  stroke: string;
  textColor: string;
  glyph: string;
}

export const TILE_PALETTE: TilePaletteItem[] = [
  // Architecture
  {
    kind: 'wall',
    label: 'Kamenná zeď',
    short: 'Zeď',
    group: 'architecture',
    fill: '#231c17',
    stroke: '#3a2f26',
    textColor: '#6f5f4f',
    glyph: '#',
  },
  {
    kind: 'bush_wall',
    label: 'Křoví / Trní (venek)',
    short: 'Křoví',
    group: 'architecture',
    fill: '#1e2c1e',
    stroke: '#324a31',
    textColor: '#7ea678',
    glyph: '♣',
  },
  {
    kind: 'floor',
    label: 'Dlažba / Podlaha',
    short: 'Podlaha',
    group: 'architecture',
    fill: '#3c3127',
    stroke: '#514335',
    textColor: '#a6957c',
    glyph: '·',
  },
  {
    kind: 'door_locked',
    label: 'Zamčená mříž',
    short: 'Mříž',
    group: 'architecture',
    fill: '#5c3c1e',
    stroke: '#c5a059',
    textColor: '#f7dca4',
    glyph: '╬',
  },
  {
    kind: 'door_open',
    label: 'Otevřená mříž',
    short: 'Průchod',
    group: 'architecture',
    fill: '#473624',
    stroke: '#947746',
    textColor: '#d9c49e',
    glyph: '╫',
  },
  {
    kind: 'secret_wall',
    label: 'Tajná zeď',
    short: 'Tajná',
    group: 'architecture',
    fill: '#3a2a36',
    stroke: '#b07ea3',
    textColor: '#e8c4df',
    glyph: '?',
  },
  {
    kind: 'sealed_deep',
    label: 'Zapečetěná brána',
    short: 'Brána',
    group: 'architecture',
    fill: '#5a1e18',
    stroke: '#d66c55',
    textColor: '#ffd4c7',
    glyph: 'X',
  },
  // Hazards
  {
    kind: 'water',
    label: 'Voda / Zatopení',
    short: 'Voda',
    group: 'hazards',
    fill: '#1f3f52',
    stroke: '#4f8db0',
    textColor: '#a5daf7',
    glyph: '≈',
  },
  {
    kind: 'gas',
    label: 'Důlní plyn / Zátuch',
    short: 'Plyn',
    group: 'hazards',
    fill: '#394624',
    stroke: '#8ea84c',
    textColor: '#d2e899',
    glyph: '☁',
  },
  // Interactive
  {
    kind: 'alcove',
    label: 'Výklenek s kořistí',
    short: 'Výklenek',
    group: 'interactive',
    fill: '#57421f',
    stroke: '#e0b65c',
    textColor: '#ffe7ad',
    glyph: '◆',
  },
  {
    kind: 'inscription',
    label: 'Nápis / Deska',
    short: 'Nápis',
    group: 'interactive',
    fill: '#3c3448',
    stroke: '#9a8cc2',
    textColor: '#dfd6f7',
    glyph: '¶',
  },
  {
    kind: 'shrine',
    label: 'Boží muka / Svatyně',
    short: 'Svatyně',
    group: 'interactive',
    fill: '#4b3f2b',
    stroke: '#d6be86',
    textColor: '#fff1cc',
    glyph: '✝',
  },
  // Transitions
  {
    kind: 'stairs_down',
    label: 'Schody dolů',
    short: 'Dolů',
    group: 'transitions',
    fill: '#2f3d47',
    stroke: '#7aa8c7',
    textColor: '#cbe8fc',
    glyph: '▼',
  },
  {
    kind: 'stairs_up',
    label: 'Schody nahoru',
    short: 'Nahoru',
    group: 'transitions',
    fill: '#3f4530',
    stroke: '#a6ba6d',
    textColor: '#e4f2b8',
    glyph: '▲',
  },
  {
    kind: 'hatch_up',
    label: 'Poklop / Žebřík nahoru',
    short: 'Poklop ↑',
    group: 'transitions',
    fill: '#3b4a33',
    stroke: '#8ebf75',
    textColor: '#d9f5ca',
    glyph: '⇑',
  },
  {
    kind: 'hatch_down',
    label: 'Poklop dolů',
    short: 'Poklop ↓',
    group: 'transitions',
    fill: '#34424d',
    stroke: '#6fa4c4',
    textColor: '#c7e8fc',
    glyph: '⇓',
  },
  {
    kind: 'foculus_up',
    label: 'Žebřík do Foculu',
    short: 'Foculus ↑',
    group: 'transitions',
    fill: '#593320',
    stroke: '#e38c52',
    textColor: '#ffdcc2',
    glyph: 'F',
  },
  {
    kind: 'monastery_up',
    label: 'Schody do kláštera',
    short: 'Klášter ↑',
    group: 'transitions',
    fill: '#593b25',
    stroke: '#d99e62',
    textColor: '#ffe3c4',
    glyph: 'K',
  },
];

export const TILE_STYLE_MAP: Record<string, TilePaletteItem> = Object.fromEntries(
  TILE_PALETTE.map((item) => [item.kind, item])
);

export const ENEMY_BRUSHES: { sprite: EnemySpriteId; label: string; badge: string; color: string }[] = [
  { sprite: 'smuggler', label: 'Pašerák', badge: 'P', color: '#d47948' },
  { sprite: 'wolf', label: 'Vlk', badge: 'V', color: '#9aa8b8' },
  { sprite: 'wraith', label: 'Přízrak', badge: 'W', color: '#9c7ce3' },
  { sprite: 'fire_guardian', label: 'Ohnivý strážce', badge: 'O', color: '#e8663a' },
  { sprite: 'giant_rat', label: 'Obří krysa', badge: 'K', color: '#b08e6b' },
  { sprite: 'giant_snake', label: 'Jeskynní zmije', badge: 'Z', color: '#70a868' },
  { sprite: 'spider_mother', label: 'Pavoučí matka', badge: 'M', color: '#b5a28c' },
  { sprite: 'spiderling', label: 'Mladý pavouk', badge: 'A', color: '#c34b35' },
  { sprite: 'giant_toad', label: 'Podzemní ropucha', badge: 'R', color: '#6b9e8a' },
];

export const CAVE_CELL_BRUSHES: { char: '#' | '.' | '~'; label: string; fill: string; stroke: string; glyph: string }[] = [
  { char: '#', label: 'Skalní masiv', fill: '#1c1816', stroke: '#352d28', glyph: '#' },
  { char: '.', label: 'Vysekaná podlaha', fill: '#3d332a', stroke: '#5c4d3f', glyph: '·' },
  { char: '~', label: 'Jeskynní voda', fill: '#1d3c4d', stroke: '#4c88ab', glyph: '≈' },
];

/**
 * Vertical alignment offsets between floors based on shared stairs/hatches
 * (matching the architectural plan "Severní část: co je nad sebou a pod sebou").
 * Offset (dx, dy) converts ghost floor tile (gx, gy) into current floor coords (gx + dx, gy + dy).
 */
export const VERTICAL_ALIGNMENT_OFFSETS: Record<string, { dx: number; dy: number; label: string }> = {
  // Floor 1 viewed with Floor 0 ghost: Floor 0 hatch_down (4,6) aligns directly over Floor 1 hatch_up (1,1) -> dx = -3, dy = -5
  '1<-0': { dx: -3, dy: -5, label: 'Křoviny (Patro 0) nad sklepy — poklop (4,6) ↔ (1,1)' },
  // Floor 0 viewed with Floor 1 ghost: inverse
  '0<-1': { dx: 3, dy: 5, label: 'Staré sklepy (Patro I) pod křovinami — (1,1) ↔ (4,6)' },
  // Floor 1 viewed with Floor 2 ghost: Floor 2 stairs_up (1,1) aligns directly under Floor 1 stairs_down (7,1) -> dx = +6, dy = 0
  '1<-2': { dx: 6, dy: 0, label: 'Zatopená krypta (Patro II) pod sklepy — schody (1,1) ↔ (7,1)' },
  // Floor 2 viewed with Floor 1 ghost: inverse
  '2<-1': { dx: -6, dy: 0, label: 'Staré sklepy (Patro I) nad kryptou — schody (7,1) ↔ (1,1)' },
};
