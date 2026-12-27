import {SilvaInspector} from './SilvaPanel';
import {planSpiderNest} from '../game/spiderNest';
import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Crosshair,
  ExternalLink,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ITEM_CATALOG, ITEM_IDS, itemName, type ItemId } from '../game/itemCatalog';
import {
  buildFloorFromBlueprint,
  CORE_PROTECTED_FLOOR_IDS,
  ROOM_ZONE_COLORS,
  type CaveRoomBlueprint,
  type FloorStatsSummary,
  type StaticFloorBlueprint,
  type ValidationIssue,
} from '../game/mapBlueprints';
import type {
  ContainerIconKind,
  Direction,
  DungeonEnemy,
  DungeonTile,
  FloorId,
  FloorRoomZone,
  FloorVisualTheme,
  TileKind,
  WorldContainer,
} from '../game/types';
import type { SpeciesId } from '../game/enemyCatalog';
import { asTraining, type EnemyCrate } from '../game/enemyCrates';
import { CrateInspector, SpeciesOptions } from './CreaturePanel';
import { TILE_PALETTE } from './palette';

/** Grates that only a lever opens, as "x,y". */
const barredGates = (bp: StaticFloorBlueprint | null): string[] => Object.entries(bp?.tileProps ?? {}).filter(([, p]) => p.barred).map(([k]) => k);

interface InspectorPanelProps {
  mode: 'floors' | 'caveRooms';
  floorBp: StaticFloorBlueprint | null;
  allFloors: StaticFloorBlueprint[];
  caveRoom: CaveRoomBlueprint | null;
  selectedCell: { x: number; y: number } | null;
  enemyAtCell: DungeonEnemy | null;
  crateAtCell: EnemyCrate | null;
  onUpdateCrate: (crate: EnemyCrate) => void;
  onDeleteCrate: (id: string) => void;
  containerAtCell: WorldContainer | null;
  issues: ValidationIssue[];
  stats: FloorStatsSummary | null;
  caveOpenCount: number;
  onUpdateTile: (x: number, y: number, updater: (tile: DungeonTile) => DungeonTile) => void;
  onUpdateFloorMeta: (patch: Partial<StaticFloorBlueprint>) => void;
  onResizeFloor: (width: number, height: number) => void;
  onSetFloorEntry: (which: 'entryFromAbove' | 'entryFromBelow', x: number, y: number, dir: Direction) => void;
  onLinkPortalBidirectional: (
    fromX: number,
    fromY: number,
    toFloorId: FloorId,
    toX: number,
    toY: number,
    toDir: Direction,
    label?: string
  ) => void;
  onJumpToFloorCell: (floorId: FloorId, x: number, y: number) => void;
  onUpdateRoomZones: (rooms: FloorRoomZone[]) => void;
  onOpenNewFloorModal: () => void;
  onDeleteFloor: (floorId: FloorId) => void;
  onUpdateEnemy: (enemy: DungeonEnemy) => void;
  onDeleteEnemy: (id: string) => void;
  onAddEnemyAtCell: (species: SpeciesId, x: number, y: number) => void;
  onUpdateContainer: (container: WorldContainer) => void;
  onDeleteContainer: (id: string) => void;
  onAddContainerAtCell: (x: number, y: number) => void;
  onUpdateCaveRoom: (updater: (room: CaveRoomBlueprint) => CaveRoomBlueprint) => void;
  onJumpToCell: (x: number, y: number) => void;
}

const LOOT_OPTIONS: { id: ItemId | 'grose'; label: string }[] = [
  { id: 'grose', label: 'Groše' },
  ...ITEM_IDS.map((id) => ({ id, label: ITEM_CATALOG[id].name.cs })),
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  mode,
  floorBp,
  allFloors,
  caveRoom,
  selectedCell,
  enemyAtCell,
  crateAtCell,
  onUpdateCrate,
  onDeleteCrate,
  containerAtCell,
  issues,
  stats,
  caveOpenCount,
  onUpdateTile,
  onUpdateFloorMeta,
  onResizeFloor,
  onSetFloorEntry,
  onLinkPortalBidirectional,
  onJumpToFloorCell,
  onUpdateRoomZones,
  onOpenNewFloorModal,
  onDeleteFloor,
  onUpdateEnemy,
  onDeleteEnemy,
  onAddEnemyAtCell,
  onUpdateContainer,
  onDeleteContainer,
  onAddContainerAtCell,
  onUpdateCaveRoom,
  onJumpToCell,
}) => {
  const [tab, setTab] = useState<'inspector' | 'validation' | 'meta'>('inspector');
  const [newLootItem, setNewLootItem] = useState<ItemId | 'grose'>('grose');
  const [newSpecies, setNewSpecies] = useState<SpeciesId>('smuggler');
  const [resizeW, setResizeW] = useState<number>(floorBp?.rows[0]?.length ?? 11);
  const [resizeH, setResizeH] = useState<number>(floorBp?.rows.length ?? 10);

  // Sync resize inputs when active floor changes
  React.useEffect(() => {
    if (floorBp) {
      setResizeW(floorBp.rows[0]?.length ?? 11);
      setResizeH(floorBp.rows.length ?? 10);
    }
  }, [floorBp?.id, floorBp?.rows.length, floorBp?.rows[0]?.length]);

  const floor = mode === 'floors' && floorBp ? buildFloorFromBlueprint(floorBp) : null;
  const selectedTile =
    floor && selectedCell && selectedCell.y < floor.height && selectedCell.x < floor.width
      ? floor.tiles[selectedCell.y][selectedCell.x]
      : null;

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#16110d]">
      {/* Segmented panel tabs */}
      <div className="flex border-b border-[#c5a059]/25 bg-[#120e0b]">
        <button
          type="button"
          onClick={() => setTab('inspector')}
          className={`flex-1 cursor-pointer py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'inspector'
              ? 'border-b-2 border-[#c5a059] bg-[#1e1712] text-[#f5e6c8]'
              : 'text-[#a8987f] hover:text-[#e8dcc4]'
          }`}
        >
          Inspektor
        </button>
        <button
          type="button"
          onClick={() => setTab('validation')}
          className={`flex-1 cursor-pointer py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'validation'
              ? 'border-b-2 border-[#c5a059] bg-[#1e1712] text-[#f5e6c8]'
              : 'text-[#a8987f] hover:text-[#e8dcc4]'
          }`}
        >
          Validace {issues.length > 0 ? `(${issues.length})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setTab('meta')}
          className={`flex-1 cursor-pointer py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'meta'
              ? 'border-b-2 border-[#c5a059] bg-[#1e1712] text-[#f5e6c8]'
              : 'text-[#a8987f] hover:text-[#e8dcc4]'
          }`}
        >
          {mode === 'floors' ? 'Patro' : 'Místnost'}
        </button>
      </div>

      {/* Scrollable panel body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5 text-xs text-[#e8dcc4]">
        {tab === 'inspector' && mode === 'floors' && (
          <div className="space-y-4">
            {!selectedCell || !selectedTile ? (
              <p className="text-[#a8987f]">
                Klikni pravým tlačítkem nebo nástrojem Výběr (V) na libovolnou dlaždici pro úpravu vlastností, nápisů,
                kořisti a nepřátel.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-[#c5a059]/20 pb-2">
                  <span className="font-display text-xs font-semibold tracking-wider text-[#f3e4c6]">
                    Dlaždice ({selectedCell.x}, {selectedCell.y})
                  </span>
                  <span className="font-mono text-[11px] text-[#b3a086]">{selectedTile.kind}</span>
                </div>

                {/* Tile Kind */}
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b5a389]">Typ pole</span>
                  <select
                    value={selectedTile.kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as TileKind;
                      onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({ ...t, kind: nextKind }));
                    }}
                    className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f0e2c8]"
                  >
                    {TILE_PALETTE.map((item) => (
                      <option key={item.kind} value={item.kind}>
                        {item.label} ({item.kind})
                      </option>
                    ))}
                  </select>
                </label>

                {floorBp?.isOutdoors&&<SilvaInspector tile={selectedTile} onChange={updater=>onUpdateTile(selectedCell.x,selectedCell.y,updater)}/>}
                {/* Lock / Secret DC */}
                {selectedTile.kind === 'door_locked' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b5a389]">Obtížnost zámku (lockDc)</span>
                    <input
                      type="number"
                      min={5}
                      max={25}
                      value={selectedTile.lockDc ?? 13}
                      onChange={(e) =>
                        onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                          ...t,
                          lockDc: Number(e.target.value) || 13,
                        }))
                      }
                      className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 font-mono tabular-nums text-[#f0e2c8]"
                    />
                  </label>
                )}

                {(selectedTile.kind === 'door_locked' || selectedTile.kind === 'door_open') && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b5a389]">Čím se otevře</span>
                    <select
                      value={selectedTile.barred ? 'barred' : selectedTile.lockKey ?? ''}
                      onChange={(e) => {
                        const key = e.target.value as ItemId | '' | 'barred';
                        onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                          ...t,
                          lockKey: key && key !== 'barred' ? key : undefined,
                          barred: key === 'barred' ? true : undefined,
                        }));
                      }}
                      className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 text-[#f0e2c8]"
                    >
                      <option value="">Sklepní klíč, paklíč nebo síla</option>
                      <option value="bestiary_key">Jen {itemName('bestiary_key')}</option>
                      {selectedTile.kind === 'door_locked' && <option value="barred">Nic, jen kočičí páka zevnitř</option>}
                    </select>
                  </label>
                )}

                {selectedTile.kind === 'wall' && selectedTile.loot && (
                  <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedTile.looseBrick)}
                      onChange={(e) =>
                        onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({ ...t, looseBrick: e.target.checked ? true : undefined }))
                      }
                    />
                    <span>Kořist je za viklavou cihlou</span>
                  </label>
                )}

                {selectedTile.kind === 'wall' && !floorBp?.isOutdoors && (
                  <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                    <input
                      type="checkbox"
                      data-testid="cat-hole"
                      checked={Boolean(selectedTile.catHole)}
                      onChange={(e) => onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({ ...t, catHole: e.target.checked ? true : undefined }))}
                    />
                    <span>Díra u podlahy, projde jen kočka</span>
                  </label>
                )}

                {selectedTile.kind === 'floor' && !floorBp?.isOutdoors && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b5a389]">Kočičí páka</span>
                    <select
                      value={selectedTile.catLever ?? ''}
                      onChange={(e) => onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({ ...t, catLever: e.target.value || undefined }))}
                      className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 text-[#f0e2c8]"
                    >
                      <option value="">Žádná</option>
                      {[...new Set([...barredGates(floorBp), ...(selectedTile.catLever ? [selectedTile.catLever] : [])])].map((k) => (
                        <option key={k} value={k}>
                          Zvedne mříž ({k})
                        </option>
                      ))}
                    </select>
                    <span className="block text-[10px] leading-snug text-[#8f7f66]">Kořist a nápis na podlaze sebere a přečte také jen kočka.</span>
                  </label>
                )}

                {selectedTile.kind === 'floor' && !floorBp?.isOutdoors && (
                  <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedTile.lamp)}
                      onChange={(e) => onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({ ...t, lamp: e.target.checked ? true : undefined }))}
                    />
                    <span>Visí tu lucerna</span>
                  </label>
                )}

                {selectedTile.kind === 'secret_wall' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b5a389]">Obtížnost odhalení (secretDc)</span>
                    <input
                      type="number"
                      min={5}
                      max={25}
                      value={selectedTile.secretDc ?? 12}
                      onChange={(e) =>
                        onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                          ...t,
                          secretDc: Number(e.target.value) || 12,
                        }))
                      }
                      className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 font-mono tabular-nums text-[#f0e2c8]"
                    />
                  </label>
                )}

                {/* Quick entry assignment */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSetFloorEntry('entryFromAbove', selectedCell.x, selectedCell.y, 1)}
                    className="flex-1 cursor-pointer border border-[#c5a059]/30 bg-[#1f1812] px-2 py-1.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059]"
                  >
                    Vstup shora sem
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetFloorEntry('entryFromBelow', selectedCell.x, selectedCell.y, 0)}
                    className="flex-1 cursor-pointer border border-[#c5a059]/30 bg-[#1f1812] px-2 py-1.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059]"
                  >
                    Vstup zdola sem
                  </button>
                </div>

                {/* Cross-Floor Portal Linker */}
                <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-medium text-[#e6d5b8]">
                      <ArrowRightLeft size={12} className="text-[#7cd7ff]" />
                      <span>Portál / Přechod mezi patry</span>
                    </span>
                    {selectedTile.portal ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                            const copy = { ...t };
                            delete copy.portal;
                            return copy;
                          })
                        }
                        className="cursor-pointer text-[11px] text-[#d97e73] hover:underline"
                      >
                        Odebrat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const other = allFloors.find((f) => f.id !== floorBp?.id) ?? floorBp;
                          if (!other) return;
                          const defTarget = other.entryFromAbove ?? other.entryFromBelow ?? { x: 1, y: 1, dir: 1 as Direction };
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            portal: {
                              targetFloor: other.id,
                              targetX: defTarget.x,
                              targetY: defTarget.y,
                              targetDir: defTarget.dir,
                              label: `Přejít: ${other.name}`,
                            },
                          }));
                        }}
                        data-testid="add-portal-btn"
                        className="cursor-pointer text-[11px] text-[#c5a059] hover:underline"
                      >
                        + Propojit
                      </button>
                    )}
                  </div>

                  {selectedTile.portal && (
                    <div className="space-y-2 border border-[#7cd7ff]/25 bg-[#120e0b] p-2.5">
                      <label className="block space-y-1">
                        <span className="text-[10px] text-[#a8987f]">Cílové patro</span>
                        <select
                          value={selectedTile.portal.targetFloor}
                          onChange={(e) => {
                            const nextFid = Number(e.target.value) as FloorId;
                            const targetBp = allFloors.find((f) => f.id === nextFid);
                            const defPos = targetBp?.entryFromAbove ?? targetBp?.entryFromBelow ?? { x: 1, y: 1, dir: 1 as Direction };
                            onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                              ...t,
                              portal: {
                                targetFloor: nextFid,
                                targetX: defPos.x,
                                targetY: defPos.y,
                                targetDir: defPos.dir,
                                label: targetBp ? `Přejít: ${targetBp.name}` : t.portal?.label,
                                narrative: t.portal?.narrative,
                              },
                            }));
                          }}
                          className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1 text-[11px] text-[#f0e2c8]"
                        >
                          {allFloors.map((f) => (
                            <option key={f.id} value={f.id}>
                              Patro {f.id}: {f.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="grid grid-cols-3 gap-1.5">
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-[#a8987f]">Cíl X</span>
                          <input
                            type="number"
                            min={0}
                            max={31}
                            value={selectedTile.portal.targetX}
                            onChange={(e) =>
                              onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                                ...t,
                                portal: t.portal ? { ...t.portal, targetX: Math.max(0, Number(e.target.value) || 0) } : undefined,
                              }))
                            }
                            className="w-full border border-[#c5a059]/30 bg-[#100c09] px-1.5 py-1 font-mono text-[11px] tabular-nums"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-[#a8987f]">Cíl Y</span>
                          <input
                            type="number"
                            min={0}
                            max={31}
                            value={selectedTile.portal.targetY}
                            onChange={(e) =>
                              onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                                ...t,
                                portal: t.portal ? { ...t.portal, targetY: Math.max(0, Number(e.target.value) || 0) } : undefined,
                              }))
                            }
                            className="w-full border border-[#c5a059]/30 bg-[#100c09] px-1.5 py-1 font-mono text-[11px] tabular-nums"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-[#a8987f]">Směr</span>
                          <select
                            value={selectedTile.portal.targetDir ?? 1}
                            onChange={(e) =>
                              onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                                ...t,
                                portal: t.portal ? { ...t.portal, targetDir: Number(e.target.value) as Direction } : undefined,
                              }))
                            }
                            className="w-full border border-[#c5a059]/30 bg-[#100c09] px-1.5 py-1 font-mono text-[11px]"
                          >
                            <option value={0}>S (↑)</option>
                            <option value={1}>V (→)</option>
                            <option value={2}>J (↓)</option>
                            <option value={3}>Z (←)</option>
                          </select>
                        </label>
                      </div>

                      <input
                        type="text"
                        value={selectedTile.portal.label ?? ''}
                        placeholder="Popisek akce [F] (např. Sestoupit do katakomb)"
                        onChange={(e) =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            portal: t.portal ? { ...t.portal, label: e.target.value } : undefined,
                          }))
                        }
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1 text-[11px]"
                      />

                      <div className="flex gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onLinkPortalBidirectional(
                              selectedCell.x,
                              selectedCell.y,
                              selectedTile.portal!.targetFloor,
                              selectedTile.portal!.targetX,
                              selectedTile.portal!.targetY,
                              selectedTile.portal!.targetDir ?? 1,
                              selectedTile.portal!.label
                            )
                          }
                          data-testid="link-bidirectional-btn"
                          className="flex-1 cursor-pointer border border-[#7cd7ff]/40 bg-[#16232b] px-2 py-1 text-[10px] font-medium text-[#b9e8ff] hover:border-[#7cd7ff]"
                        >
                          Propojit obousměrně
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onJumpToFloorCell(
                              selectedTile.portal!.targetFloor,
                              selectedTile.portal!.targetX,
                              selectedTile.portal!.targetY
                            )
                          }
                          className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/30 bg-[#1f1812] px-2 py-1 text-[10px] text-[#e8dcc4] hover:border-[#c5a059]"
                          title="Přejít v editoru na cílové pole"
                        >
                          <ExternalLink size={10} />
                          <span>Cíl</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Tile Note */}
                <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#e6d5b8]">Nápis / Popis místa</span>
                    {selectedTile.note ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                            const copy = { ...t };
                            delete copy.note;
                            return copy;
                          })
                        }
                        className="cursor-pointer text-[11px] text-[#d97e73] hover:underline"
                      >
                        Odebrat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            note: { title: 'Nový nápis', body: '' },
                          }))
                        }
                        className="cursor-pointer text-[11px] text-[#c5a059] hover:underline"
                      >
                        + Přidat nápis
                      </button>
                    )}
                  </div>
                  {selectedTile.note && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Nadpis"
                        value={selectedTile.note.title}
                        onChange={(e) =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            note: { ...(t.note ?? { title: '', body: '' }), title: e.target.value },
                          }))
                        }
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f0e2c8]"
                      />
                      <input
                        type="text"
                        placeholder="Latinský citát (volitelně)"
                        value={selectedTile.note.latin ?? ''}
                        onChange={(e) =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            note: {
                              ...(t.note ?? { title: '', body: '' }),
                              latin: e.target.value || undefined,
                            },
                          }))
                        }
                        className="w-full border border-[#c5a059]/25 bg-[#100c09] px-2.5 py-1 text-[11px] text-[#d9c49e]"
                      />
                      <textarea
                        rows={3}
                        placeholder="Text desky nebo popisu..."
                        value={selectedTile.note.body}
                        onChange={(e) =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            note: { ...(t.note ?? { title: '', body: '' }), body: e.target.value },
                          }))
                        }
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#e8dcc4]"
                      />
                    </div>
                  )}
                </div>

                {/* Tile Loot */}
                <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#e6d5b8]">Kořist na dlaždici</span>
                    {selectedTile.loot ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                            const copy = { ...t };
                            delete copy.loot;
                            return copy;
                          })
                        }
                        className="cursor-pointer text-[11px] text-[#d97e73] hover:underline"
                      >
                        Odebrat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            loot: {
                              id: `loot_${floorBp?.id}_${selectedCell.x}_${selectedCell.y}`,
                              label: 'Skrytá schránka',
                              items: [{ item: 'grose', amount: 5 }],
                              collected: false,
                            },
                          }))
                        }
                        className="cursor-pointer text-[11px] text-[#c5a059] hover:underline"
                      >
                        + Přidat kořist
                      </button>
                    )}
                  </div>
                  {selectedTile.loot && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={selectedTile.loot.label}
                        onChange={(e) =>
                          onUpdateTile(selectedCell.x, selectedCell.y, (t) => ({
                            ...t,
                            loot: t.loot ? { ...t.loot, label: e.target.value } : undefined,
                          }))
                        }
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 text-xs text-[#f0e2c8]"
                      />
                      <div className="space-y-1">
                        {selectedTile.loot.items.map((entry, idx) => (
                          <div key={`${entry.item}-${idx}`} className="flex items-center gap-1.5">
                            <span className="flex-1 truncate text-[#dcd0b8]">
                              {entry.item === 'grose' ? 'Groše' : ITEM_CATALOG[entry.item]?.name.cs ?? entry.item}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={entry.amount}
                              onChange={(e) => {
                                const amt = Math.max(1, Number(e.target.value) || 1);
                                onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                                  if (!t.loot) return t;
                                  const items = t.loot.items.map((it, i) => (i === idx ? { ...it, amount: amt } : it));
                                  return { ...t, loot: { ...t.loot, items } };
                                });
                              }}
                              className="w-14 border border-[#c5a059]/30 bg-[#100c09] px-1.5 py-0.5 text-right font-mono tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                                  if (!t.loot) return t;
                                  return { ...t, loot: { ...t.loot, items: t.loot.items.filter((_, i) => i !== idx) } };
                                })
                              }
                              className="cursor-pointer p-1 text-[#b5a389] hover:text-[#e57c70]"
                              title="Smazat položku"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <select
                          value={newLootItem}
                          onChange={(e) => setNewLootItem(e.target.value as ItemId | 'grose')}
                          className="min-w-0 flex-1 border border-[#c5a059]/25 bg-[#100c09] px-2 py-1 text-[11px]"
                        >
                          {LOOT_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTile(selectedCell.x, selectedCell.y, (t) => {
                              if (!t.loot) return t;
                              return {
                                ...t,
                                loot: { ...t.loot, items: [...t.loot.items, { item: newLootItem, amount: 1 }] },
                              };
                            })
                          }
                          className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/40 bg-[#251d16] px-2.5 py-1 text-[11px] text-[#f0e2c8] hover:border-[#c5a059]"
                        >
                          <Plus size={12} /> Přidat
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {crateAtCell && <CrateInspector crate={crateAtCell} onChange={onUpdateCrate} onDelete={() => onDeleteCrate(crateAtCell.id)} />}
                {/* Enemy on Selected Cell */}
                <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#e6d5b8]">Nepřítel na poli</span>
                    {enemyAtCell && (
                      <button
                        type="button"
                        onClick={() => onDeleteEnemy(enemyAtCell.id)}
                        className="cursor-pointer text-[11px] text-[#d97e73] hover:underline"
                      >
                        Smazat nepřítele
                      </button>
                    )}
                  </div>
                  {enemyAtCell ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={enemyAtCell.name}
                        onChange={(e) => onUpdateEnemy({ ...enemyAtCell, name: e.target.value })}
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={enemyAtCell.subtitle}
                        onChange={(e) => onUpdateEnemy({ ...enemyAtCell, subtitle: e.target.value })}
                        className="w-full border border-[#c5a059]/25 bg-[#100c09] px-2.5 py-1 text-[11px] text-[#cbbba0]"
                      />
                      <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
                        <label className="space-y-0.5">
                          <span className="text-[#a8987f]">HP</span>
                          <input
                            type="number"
                            min={1}
                            value={enemyAtCell.maxHp}
                            onChange={(e) => {
                              const hp = Math.max(1, Number(e.target.value) || 1);
                              onUpdateEnemy({ ...enemyAtCell, hp, maxHp: hp });
                            }}
                            className="w-full border border-[#c5a059]/25 bg-[#100c09] px-1.5 py-1 tabular-nums"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[#a8987f]">AC</span>
                          <input
                            type="number"
                            min={5}
                            value={enemyAtCell.ac}
                            onChange={(e) =>
                              onUpdateEnemy({ ...enemyAtCell, ac: Math.max(5, Number(e.target.value) || 10) })
                            }
                            className="w-full border border-[#c5a059]/25 bg-[#100c09] px-1.5 py-1 tabular-nums"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[#a8987f]">Útok</span>
                          <input
                            type="number"
                            value={enemyAtCell.atkBonus}
                            onChange={(e) =>
                              onUpdateEnemy({ ...enemyAtCell, atkBonus: Number(e.target.value) || 0 })
                            }
                            className="w-full border border-[#c5a059]/25 bg-[#100c09] px-1.5 py-1 tabular-nums"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[#a8987f]">XP</span>
                          <input
                            type="number"
                            min={0}
                            value={enemyAtCell.xpReward}
                            onChange={(e) =>
                              onUpdateEnemy({ ...enemyAtCell, xpReward: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full border border-[#c5a059]/25 bg-[#100c09] px-1.5 py-1 tabular-nums"
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                        <input
                          type="checkbox"
                          checked={Boolean(enemyAtCell.guardsObjective)}
                          onChange={(e) =>
                            onUpdateEnemy({
                              ...enemyAtCell,
                              guardsObjective: e.target.checked ? 'carbunculus' : undefined,
                              guardian: e.target.checked ? true : undefined,
                            })
                          }
                        />
                        <span>Strážce hlavního cíle (Carbunculus)</span>
                      </label>
                      <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                        <input
                          type="checkbox"
                          checked={Boolean(enemyAtCell.caged)}
                          onChange={(e) => onUpdateEnemy({ ...enemyAtCell, caged: e.target.checked ? true : undefined })}
                        />
                        <span>V kleci, dokud je mříž zavřená</span>
                      </label>
                      <label className="flex items-center gap-2 text-[11px] text-[#d5c5a8]">
                        <input
                          type="checkbox"
                          checked={Boolean(enemyAtCell.training)}
                          onChange={(e) =>
                            onUpdateEnemy(e.target.checked ? asTraining(structuredClone(enemyAtCell)) : { ...enemyAtCell, training: undefined })
                          }
                        />
                        <span>Zkouška: bez zkušeností a kořisti</span>
                      </label>
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <select
                        value={newSpecies}
                        onChange={(e) => setNewSpecies(e.target.value as SpeciesId)}
                        className="min-w-0 flex-1 border border-[#c5a059]/25 bg-[#100c09] px-2 py-1 text-[11px]"
                      >
                        <SpeciesOptions />
                      </select>
                      <button
                        type="button"
                        onClick={() => onAddEnemyAtCell(newSpecies, selectedCell.x, selectedCell.y)}
                        className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/40 bg-[#251d16] px-2.5 py-1 text-[11px] text-[#f0e2c8] hover:border-[#c5a059]"
                      >
                        <Plus size={12} /> Umístit
                      </button>
                    </div>
                  )}
                </div>

                {/* Container on Selected Cell */}
                <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#e6d5b8]">Kontejner / Tělo na poli</span>
                    {containerAtCell ? (
                      <button
                        type="button"
                        onClick={() => onDeleteContainer(containerAtCell.id)}
                        className="cursor-pointer text-[11px] text-[#d97e73] hover:underline"
                      >
                        Smazat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddContainerAtCell(selectedCell.x, selectedCell.y)}
                        className="cursor-pointer text-[11px] text-[#c5a059] hover:underline"
                      >
                        + Přidat tělo / vak
                      </button>
                    )}
                  </div>
                  {containerAtCell && (
                    <div className="space-y-2">
                      <select
                        value={containerAtCell.kind}
                        onChange={(e) =>
                          onUpdateContainer({ ...containerAtCell, kind: e.target.value as ContainerIconKind })
                        }
                        className="w-full border border-[#c5a059]/25 bg-[#100c09] px-2 py-1 text-[11px]"
                      >
                        <option value="corpse">Padlé tělo (corpse)</option>
                        <option value="dropped_pack">Odhozený vak (dropped_pack)</option>
                        <option value="ash_pile">Hromada popela (ash_pile)</option>
                      </select>
                      <input
                        type="text"
                        value={containerAtCell.label}
                        onChange={(e) => onUpdateContainer({ ...containerAtCell, label: e.target.value })}
                        className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={containerAtCell.subtitle}
                        onChange={(e) => onUpdateContainer({ ...containerAtCell, subtitle: e.target.value })}
                        className="w-full border border-[#c5a059]/25 bg-[#100c09] px-2.5 py-1 text-[11px] text-[#cbbba0]"
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'inspector' && mode === 'caveRooms' && caveRoom && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#c5a059]/20 pb-2">
              <span className="font-display text-xs font-semibold tracking-wider text-[#f3e4c6]">
                {caveRoom.name}
              </span>
              <span className="font-mono text-[11px] text-[#b3a086]">id: {caveRoom.id}</span>
            </div>

            <div className="flex items-center justify-between bg-[#110d0a] px-2.5 py-2 border border-[#c5a059]/20">
              <span className="text-[#c5b59c]">
                Kotva (anchor): <b className="font-mono text-[#f5d285]">({caveRoom.anchor[0]}, {caveRoom.anchor[1]})</b>
              </span>
              {selectedCell && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCaveRoom((r) => ({ ...r, anchor: [selectedCell.x, selectedCell.y] }))
                  }
                  className="cursor-pointer border border-[#c5a059]/40 bg-[#251d16] px-2 py-1 text-[11px] text-[#f0e2c8] hover:border-[#c5a059]"
                >
                  Přesunout na ({selectedCell.x}, {selectedCell.y})
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Název místnosti</span>
              <input
                type="text"
                value={caveRoom.name}
                onChange={(e) => onUpdateCaveRoom((r) => ({ ...r, name: e.target.value }))}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Titulek nápisu v místnosti</span>
              <input
                type="text"
                value={caveRoom.note.title}
                onChange={(e) =>
                  onUpdateCaveRoom((r) => ({ ...r, note: { ...r.note, title: e.target.value } }))
                }
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Text nápisu / atmosféra</span>
              <textarea
                rows={4}
                value={caveRoom.note.body}
                onChange={(e) =>
                  onUpdateCaveRoom((r) => ({ ...r, note: { ...r.note, body: e.target.value } }))
                }
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>

            <div className="border border-[#c5a059]/30 p-2.5 space-y-2">
              <div className="font-display text-xs text-[#e8dcc4]">Pavoučí hnízdo · Aranea (8×8)</div>
              {caveRoom.spiderNest ? <>
                <p className="text-[11px] text-[#c5b6a0]">Matka: ({caveRoom.spiderNest.x}, {caveRoom.spiderNest.y})</p>
                <label className="flex items-center justify-between text-xs">Mláďata (2–6)
                  <input type="number" min={2} max={6} value={caveRoom.spiderNest.young}
                    onChange={e=>onUpdateCaveRoom(r=>({...r,spiderNest:{...r.spiderNest!,young:Math.min(6,Math.max(2,Math.trunc(Number(e.target.value)||2)))}}))}
                    className="w-16 border border-[#c5a059]/40 bg-[#100c09] px-2 py-1"/>
                </label>
                {!planSpiderNest(1465,caveRoom.rows.flatMap(row=>[...row].map(c=>({kind:c==='#'?'wall' as const:c==='~'?'water' as const:'floor' as const}))),[{x:caveRoom.anchor[0],y:caveRoom.anchor[1]}],caveRoom.spiderNest)&&<p className="text-[11px] text-red-300">Nedostatek souvislých suchých polí. Přesuň matku nebo vysekej další prostor.</p>}
                <button className="text-xs text-[#d89784] hover:underline" onClick={()=>onUpdateCaveRoom(r=>{const next={...r};delete next.spiderNest;return next;})}>Odstranit hnízdo</button>
              </>:<p className="text-[11px] text-[#b5a389]">Vyber suché pole u stěny. Hnízdo se objeví v této šabloně jeskyně.</p>}
              {selectedCell&&caveRoom.rows[selectedCell.y]?.[selectedCell.x]==='.'&&<button type="button" className="w-full border border-[#c5a059]/35 bg-[#292016] px-2 py-1.5 text-xs" onClick={()=>onUpdateCaveRoom(r=>({...r,spiderNest:{x:selectedCell.x,y:selectedCell.y,young:r.spiderNest?.young??4}}))}>{caveRoom.spiderNest?'Přesunout matku sem':'Vložit hnízdo sem'}</button>}
            </div>

            <p className="text-[11px] leading-relaxed text-[#a8987f]">
              Vnější řada (0 a 15) slouží jako připojovací lem — algoritmus Patra 3 k ní automaticky proráží portálové
              chodby ze všech 4 stran.
            </p>
          </div>
        )}

        {tab === 'validation' && (
          <div className="space-y-4">
            {/* Summary banner */}
            <div className="flex items-center justify-between border border-[#c5a059]/25 bg-[#120e0b] px-3 py-2">
              {errorCount === 0 && warnCount === 0 ? (
                <span className="flex items-center gap-2 text-[#8ad49c]">
                  <CheckCircle2 size={15} /> Mapa je průchozí a bez chyb
                </span>
              ) : (
                <span className="flex items-center gap-2 text-[#e8b86b]">
                  <AlertTriangle size={15} />
                  {errorCount} chyb · {warnCount} upozornění
                </span>
              )}
            </div>

            {issues.length > 0 && (
              <ul className="space-y-1.5">
                {issues.map((issue, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 border border-[#c5a059]/20 bg-[#120e0b] p-2.5 text-[11px]"
                  >
                    {issue.severity === 'error' ? (
                      <XCircle size={14} className="mt-0.5 shrink-0 text-[#e07265]" />
                    ) : (
                      <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[#e0b25c]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[#ede0c7]">
                        {issue.severity === 'error' ? 'Chyba' : 'Upozornění'}
                      </div>
                      <p className="mt-0.5 text-[#bfb097]">{issue.message}</p>
                      {typeof issue.x === 'number' && typeof issue.y === 'number' && (
                        <button
                          type="button"
                          onClick={() => onJumpToCell(issue.x!, issue.y!)}
                          className="mt-1 cursor-pointer font-mono text-[10px] text-[#c5a059] hover:underline"
                        >
                          Přejít na ({issue.x}, {issue.y}) →
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Tabular Balance Stats */}
            {mode === 'floors' && stats && (
              <div className="border-t border-[#c5a059]/20 pt-3">
                <h4 className="mb-2 text-[11px] font-medium text-[#b5a389]">Bilance patra</h4>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Průchozí pole</span>
                    <span>{stats.walkableTiles}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Nepřátelé</span>
                    <span>{stats.enemies}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Kontejnery</span>
                    <span>{stats.containers}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Tajné stěny</span>
                    <span>{stats.secrets}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Zamčené mříže</span>
                    <span>{stats.lockedDoors}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Antimonit</span>
                    <span className="text-[#f0c76e]">{stats.antimonyCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">Groše celkem</span>
                    <span>{stats.groseCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a8987f]">XP celkem</span>
                    <span>{stats.totalXp}</span>
                  </div>
                </div>
              </div>
            )}

            {mode === 'caveRooms' && (
              <div className="border-t border-[#c5a059]/20 pt-3 font-mono text-[11px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#a8987f]">Vysekaných polí (z 256)</span>
                  <span>
                    {caveOpenCount} ({Math.round((caveOpenCount / 256) * 100)} %)
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'meta' && mode === 'floors' && floorBp && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Název patra</span>
              <input
                type="text"
                value={floorBp.name}
                onChange={(e) => onUpdateFloorMeta({ name: e.target.value })}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Podtitul</span>
              <input
                type="text"
                value={floorBp.subtitle}
                onChange={(e) => onUpdateFloorMeta({ subtitle: e.target.value })}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Období / Era</span>
              <input
                type="text"
                value={floorBp.era}
                onChange={(e) => onUpdateFloorMeta({ era: e.target.value })}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b5a389]">Vizuální styl (3D)</span>
              <select
                value={floorBp.visualTheme ?? (floorBp.isOutdoors ? 'outdoors' : floorBp.id === 2 ? 'crypt' : 'cellar')}
                onChange={(e) => {
                  const theme = e.target.value as FloorVisualTheme;
                  onUpdateFloorMeta({
                    visualTheme: theme,
                    isOutdoors: theme === 'outdoors',
                    wallKind: theme === 'outdoors' ? 'bush_wall' : 'wall',
                  });
                }}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f0e2c8]"
              >
                <option value="cellar">Sklepení (teplé zdivo)</option>
                <option value="crypt">Krypta (vlhký kámen & mlha)</option>
                <option value="outdoors">Venkovní prostředí (obloha & křoví)</option>
              </select>
            </label>

            <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
              <span className="block text-[11px] font-medium text-[#b5a389]">
                Rozměry mřížky (1 pole = 3×3 m)
              </span>
              <div className="flex items-end gap-2">
                <label className="flex-1 space-y-1">
                  <span className="text-[10px] text-[#a8987f]">Šířka (5–32)</span>
                  <input
                    type="number"
                    min={5}
                    max={32}
                    value={resizeW}
                    onChange={(e) => setResizeW(Number(e.target.value) || 5)}
                    className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1 font-mono tabular-nums"
                  />
                </label>
                <label className="flex-1 space-y-1">
                  <span className="text-[10px] text-[#a8987f]">Výška (5–32)</span>
                  <input
                    type="number"
                    min={5}
                    max={32}
                    value={resizeH}
                    onChange={(e) => setResizeH(Number(e.target.value) || 5)}
                    className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1 font-mono tabular-nums"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onResizeFloor(resizeW, resizeH)}
                  className="cursor-pointer border border-[#c5a059]/50 bg-[#2b2016] px-3 py-1.5 text-xs text-[#f5e6c8] hover:border-[#c5a059]"
                >
                  Změnit
                </button>
              </div>
              <p className="font-mono text-[10px] tabular-nums text-[#9e8e76]">
                Skutečná plocha: {resizeW * 3} × {resizeH * 3} m
              </p>
            </div>

            {/* Named Room Zones on this Floor */}
            <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#b5a389]">
                  Pojmenované místnosti ({floorBp.rooms?.length ?? 0})
                </span>
                <span className="font-mono text-[10px] text-[#8d7d67]">Nástroj M / Z</span>
              </div>
              {(!floorBp.rooms || floorBp.rooms.length === 0) ? (
                <p className="text-[11px] text-[#9e8e76]">
                  Zatím bez označených zón. Použij nástroj <b>Šablona (M)</b> pro vložení místnosti nebo <b>Zóna (Z)</b> pro vytažení obdélníku.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {floorBp.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex items-center gap-1.5 border border-[#c5a059]/20 bg-[#120e0b] p-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const idx = ROOM_ZONE_COLORS.indexOf(room.color);
                          const nextColor = ROOM_ZONE_COLORS[(idx + 1) % ROOM_ZONE_COLORS.length];
                          onUpdateRoomZones(
                            (floorBp.rooms ?? []).map((r) => (r.id === room.id ? { ...r, color: nextColor } : r))
                          );
                        }}
                        className="h-4 w-4 shrink-0 cursor-pointer border border-black/50"
                        style={{ backgroundColor: room.color }}
                        title="Přepnout barvu zóny"
                      />
                      <input
                        type="text"
                        value={room.name}
                        onChange={(e) =>
                          onUpdateRoomZones(
                            (floorBp.rooms ?? []).map((r) => (r.id === room.id ? { ...r, name: e.target.value } : r))
                          )
                        }
                        className="min-w-0 flex-1 border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-[#f0e2c8] focus:border-[#c5a059]/40 focus:bg-[#100c09]"
                      />
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#8d7d67]">
                        {(room.x1 - room.x0 + 1)}×{(room.y1 - room.y0 + 1)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToCell(
                            Math.floor((room.x0 + room.x1) / 2),
                            Math.floor((room.y0 + room.y1) / 2)
                          )
                        }
                        className="cursor-pointer p-1 text-[#bfa986] hover:text-[#f5e6c8]"
                        title="Zaměřit kameru do místnosti"
                      >
                        <Crosshair size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRoomZones((floorBp.rooms ?? []).filter((r) => r.id !== room.id))
                        }
                        className="cursor-pointer p-1 text-[#d97e73] hover:text-[#f5a49a]"
                        title="Odstranit označení místnosti"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Floor Lifecycle Actions */}
            <div className="space-y-2 border-t border-[#c5a059]/20 pt-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onOpenNewFloorModal}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#c5a059]/35 bg-[#1f1812] px-2.5 py-1.5 text-[11px] text-[#e8dcc4] hover:border-[#c5a059]"
                >
                  <Copy size={12} />
                  <span>Nové / Duplikovat</span>
                </button>
                {!CORE_PROTECTED_FLOOR_IDS.has(floorBp.id) && (
                  <button
                    type="button"
                    onClick={() => onDeleteFloor(floorBp.id)}
                    data-testid="delete-custom-floor-btn"
                    className="flex cursor-pointer items-center gap-1 border border-[#c95348]/45 bg-[#2a1412] px-2.5 py-1.5 text-[11px] text-[#f0a59c] hover:border-[#e07265]"
                  >
                    <Trash2 size={12} />
                    <span>Smazat patro</span>
                  </button>
                )}
              </div>
              {CORE_PROTECTED_FLOOR_IDS.has(floorBp.id) && (
                <p className="text-[10px] text-[#8d7d67]">
                  Základní příběhové patro (0–2) je chráněno proti smazání; upravovat ho ale můžeš volně.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === 'meta' && mode === 'caveRooms' && caveRoom && (
          <div className="space-y-3 text-[#bfb097]">
            <p>
              Rozměr jeskynní místnosti pro Patro 3 je pevně <b className="font-mono text-[#f0e2c8]">16×16</b> polí (48×48 m),
              aby přesně seděla do chunkové mřížky algoritmu `generateV2.ts`.
            </p>
            <p>
              Vnější řádek a sloupec (0 a 15) nechávej zazděný — dynamický generátor sám vyseká průchody na sdílené
              portálové hrany sousedních chunků.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
