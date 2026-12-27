import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  type CreateNewFloorOptions,
  type NewFloorTemplateId,
  nextAvailableFloorId,
  type StaticFloorBlueprint,
} from '../game/mapBlueprints';
import type { FloorId, FloorVisualTheme } from '../game/types';

interface NewFloorModalProps {
  existingFloors: StaticFloorBlueprint[];
  activeFloorBp: StaticFloorBlueprint | null;
  onClose: () => void;
  onCreate: (opts: CreateNewFloorOptions) => void;
  onDuplicateActive: (newId: FloorId, newName: string) => void;
}

const TEMPLATES: { id: NewFloorTemplateId | 'duplicate'; label: string; desc: string }[] = [
  {
    id: 'blank_hall',
    label: 'Vstupní síň (prázdný blok)',
    desc: 'Malá startovní komora 4×4 se schody nahoru, zbytek zdiva připraven k vysekání.',
  },
  {
    id: 'corridor_rooms',
    label: 'Chodba + 2 místnosti',
    desc: 'Hlavní spojovací chodba se severní komorou (průchod) a zamčenou jižní síní.',
  },
  {
    id: 'crypt_chamber',
    label: 'Kryptová síň se sloupy',
    desc: 'Symetrický sál se čtyřmi pilíři, centrální svatyní a schody ze stropu.',
  },
  {
    id: 'courtyard',
    label: 'Nádvoří / Klášterní zahrada',
    desc: 'Otevřená plocha lemovaná obvodovou zdí či křovím a poklopem do podzemí.',
  },
  {
    id: 'duplicate',
    label: 'Zkopírovat aktuální patro',
    desc: 'Převezme rozvržení a dlaždice právě otevřeného patra pod novým ID.',
  },
];

export const NewFloorModal: React.FC<NewFloorModalProps> = ({
  existingFloors,
  activeFloorBp,
  onClose,
  onCreate,
  onDuplicateActive,
}) => {
  const suggestedId = nextAvailableFloorId(existingFloors);
  const [floorId, setFloorId] = useState<number>(suggestedId);
  const [name, setName] = useState<string>(`Patro ${suggestedId}: Nové podzemí`);
  const [subtitle, setSubtitle] = useState<string>('Statický dungeon · Nová část kláštera');
  const [era, setEra] = useState<string>('L. P. 1465');
  const [visualTheme, setVisualTheme] = useState<FloorVisualTheme>('cellar');
  const [width, setWidth] = useState<number>(14);
  const [height, setHeight] = useState<number>(12);
  const [template, setTemplate] = useState<NewFloorTemplateId | 'duplicate'>('corridor_rooms');

  const usedIds = new Set(existingFloors.map((f) => f.id));
  const idError =
    floorId === 3
      ? 'ID 3 je vyhrazeno pro procedurální jeskyni.'
      : floorId === -1
        ? 'ID -1 je vyhrazeno pro klášterní Foculus.'
        : usedIds.has(floorId)
          ? `Patro s ID ${floorId} už existuje.`
          : !Number.isInteger(floorId)
            ? 'ID musí být celé číslo.'
            : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (idError) return;
    if (template === 'duplicate' && activeFloorBp) {
      onDuplicateActive(floorId, name.trim() || `Kopie: ${activeFloorBp.name}`);
      return;
    }
    onCreate({
      id: floorId,
      name: name.trim() || `Patro ${floorId}`,
      subtitle: subtitle.trim() || 'Nové statické patro',
      era: era.trim() || 'L. P. 1465',
      visualTheme,
      width,
      height,
      template: template === 'duplicate' ? 'blank_hall' : template,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Založit nové patro"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl border border-[#c5a059]/45 bg-[#16110d] text-[#e8dcc4] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#c5a059]/25 bg-[#120e0b] px-5 py-3.5">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-[0.12em] uppercase text-[#f3e3c2]">
              Založit nové statické patro
            </h2>
            <p className="mt-0.5 text-[11px] text-[#a8987f]">
              Patro se uloží do static-floors.json a lze na něj napojit schody či poklop z libovolného patra.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-1 text-[#a8987f] hover:text-[#f5e6c8]"
            aria-label="Zavřít"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div className="grid grid-cols-4 gap-3">
            <label className="col-span-3 space-y-1">
              <span className="text-[11px] text-[#b5a389]">Název patra</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                data-testid="new-floor-name"
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f5e6c8]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#b5a389]">ID patra</span>
              <input
                type="number"
                value={floorId}
                onChange={(e) => setFloorId(Number(e.target.value))}
                data-testid="new-floor-id"
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#f5e6c8]"
              />
            </label>
          </div>
          {idError && <p className="text-[11px] text-[#e07265]">{idError}</p>}

          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 space-y-1">
              <span className="text-[11px] text-[#b5a389]">Podtitul</span>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f5e6c8]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#b5a389]">Období / Era</span>
              <input
                type="text"
                value={era}
                onChange={(e) => setEra(e.target.value)}
                className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f5e6c8]"
              />
            </label>
          </div>

          {template !== 'duplicate' && (
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#b5a389]">Vizuální styl (3D)</span>
                <select
                  value={visualTheme}
                  onChange={(e) => setVisualTheme(e.target.value as FloorVisualTheme)}
                  className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 text-xs text-[#f5e6c8]"
                >
                  <option value="cellar">Sklepení (teplé zdivo)</option>
                  <option value="crypt">Krypta (vlhký kámen)</option>
                  <option value="outdoors">Venkovní (obloha & křoví)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#b5a389]">Šířka (7–32 polí)</span>
                <input
                  type="number"
                  min={7}
                  max={32}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value) || 12)}
                  className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#f5e6c8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#b5a389]">Výška (7–32 polí)</span>
                <input
                  type="number"
                  min={7}
                  max={32}
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value) || 10)}
                  className="w-full border border-[#c5a059]/30 bg-[#100c09] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#f5e6c8]"
                />
              </label>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#b5a389]">Výchozí šablona rozvržení</span>
              {template !== 'duplicate' && (
                <span className="font-mono text-[10px] tabular-nums text-[#9e8e76]">
                  Plocha: {width * 3} × {height * 3} m
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {TEMPLATES.map((t) => {
                const disabled = t.id === 'duplicate' && !activeFloorBp;
                const active = template === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setTemplate(t.id)}
                    className={`cursor-pointer border px-3 py-2 text-left transition-colors disabled:opacity-40 ${
                      active
                        ? 'border-[#c5a059] bg-[#2a2016] text-[#f8ead0]'
                        : 'border-[#c5a059]/20 bg-[#120e0b] text-[#cfc1a8] hover:border-[#c5a059]/45'
                    }`}
                  >
                    <div className="font-medium">{t.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#9e8e76]">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#c5a059]/25 bg-[#120e0b] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-[#c5a059]/25 bg-[#1a1410] px-3.5 py-1.5 text-xs text-[#cfc1a8] hover:border-[#c5a059]/50"
          >
            Zrušit
          </button>
          <button
            type="submit"
            disabled={!!idError}
            data-testid="confirm-new-floor"
            className="cursor-pointer border border-[#c5a059]/60 bg-[#7c261c] px-4 py-1.5 text-xs font-semibold text-[#faf0dc] hover:bg-[#933024] disabled:opacity-40"
          >
            Vytvořit patro
          </button>
        </div>
      </form>
    </div>
  );
};
