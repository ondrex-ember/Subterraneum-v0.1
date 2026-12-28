import { ENEMY_SPECIES, speciesOf, speciesStrength } from '../game/enemyCatalog';
import { CRATE_MAX, CRATE_TRIGGERS, type CrateTrigger, type EnemyCrate } from '../game/enemyCrates';
import type { CreatureBrush } from './creatureBrush';

const field = 'w-full border border-[#c5a059]/30 bg-[#100c09] px-2 py-1 text-[11px] text-[#f0e2c8]';
const PLACES: { as: CreatureBrush['as']; label: string }[] = [
  { as: 'crate', label: 'Bedna' },
  { as: 'free', label: 'Volně' },
  { as: 'cage', label: 'Klec' },
];

export function SpeciesOptions() {
  return <>{ENEMY_SPECIES.filter(id=>id!=='stone_giant').map((id) => <option key={id} value={id}>{speciesOf(id).label}</option>)}</>;
}

function CrateFields({ value, onChange }: { value: Pick<EnemyCrate, 'count' | 'trigger'>; onChange: (patch: Partial<Pick<EnemyCrate, 'count' | 'trigger'>>) => void }) {
  return (
    <div className="grid grid-cols-[52px_1fr] gap-1.5 text-[11px] text-[#a8987f]">
      <label className="space-y-0.5">
        <span>Počet</span>
        <input type="number" min={1} max={CRATE_MAX} value={value.count} className={field}
          onChange={(e) => onChange({ count: Math.max(1, Math.min(CRATE_MAX, Math.round(Number(e.target.value)) || 1)) })} />
      </label>
      <label className="space-y-0.5">
        <span>Otevře se</span>
        <select value={value.trigger} className={field} onChange={(e) => onChange({ trigger: e.target.value as CrateTrigger })}>
          {(Object.keys(CRATE_TRIGGERS) as CrateTrigger[]).map((t) => <option key={t} value={t}>{CRATE_TRIGGERS[t]}</option>)}
        </select>
      </label>
    </div>
  );
}

function TrainingBox({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#d5c5a8]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>Zkouška: bez zkušeností a kořisti</span>
    </label>
  );
}

/** Left panel of the „Nepřátelé“ tool: the whole bestiary, one click on the map puts it down. */
export function CreaturePanel({ brush, onBrush }: { brush: CreatureBrush; onBrush: (b: CreatureBrush) => void }) {
  const set = (patch: Partial<CreatureBrush>) => onBrush({ ...brush, ...patch });
  return (
    <div className="space-y-2.5 border border-[#c5a059]/35 bg-[#1b1510] p-2.5" data-testid="creature-panel">
      <div className="text-[11px] font-medium text-[#f0ddb8]">Klikni do mapy na podlahu</div>
      <div className="grid grid-cols-3 gap-1">
        {PLACES.map((p) => (
          <button key={p.as} type="button" aria-pressed={brush.as === p.as} data-testid={`creature-as-${p.as}`} onClick={() => set({ as: p.as })}
            className={`cursor-pointer border px-1 py-1.5 text-[11px] ${brush.as === p.as ? 'border-[#c5a059] bg-[#302318] text-[#f7e7c6]' : 'border-[#c5a059]/20 bg-[#120e0b] text-[#bfb097] hover:border-[#c5a059]/50'}`}>
            {p.label}
          </button>
        ))}
      </div>
      {brush.as === 'crate' && <CrateFields value={brush} onChange={set} />}
      <TrainingBox checked={brush.training} onChange={(training) => set({ training })} />
      <div className="space-y-1">
        {ENEMY_SPECIES.filter(id=>id!=='stone_giant').map((id) => {
          const s = speciesOf(id), n = speciesStrength(id);
          return (
            <button key={id} type="button" aria-pressed={brush.species === id} data-testid={`creature-${id}`} onClick={() => set({ species: id })}
              className={`flex w-full cursor-pointer items-center gap-2 border px-2 py-1.5 text-left text-[11px] ${brush.species === id ? 'border-[#c5a059] bg-[#302318] text-[#f7e7c6]' : 'border-[#c5a059]/18 bg-[#120e0b] text-[#cfc1a8] hover:border-[#c5a059]/45'}`}>
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-[#120d0a]" style={{ backgroundColor: s.color }}>{s.badge}</span>
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="font-mono text-[10px] tabular-nums text-[#9c8b73]">{n.hp} HP · AC {n.ac}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Inspector block for the crate on the selected tile. */
export function CrateInspector({ crate, onChange, onDelete }: { crate: EnemyCrate; onChange: (c: EnemyCrate) => void; onDelete: () => void }) {
  return (
    <div className="space-y-2 border-t border-[#c5a059]/20 pt-3" data-testid="crate-inspector">
      <div className="flex items-center justify-between">
        <span className="font-medium text-[#e6d5b8]">Bedna s nepřítelem</span>
        <button type="button" onClick={onDelete} className="cursor-pointer text-[11px] text-[#d97e73] hover:underline">Smazat bednu</button>
      </div>
      <select value={crate.species} className={field} onChange={(e) => onChange({ ...crate, species: e.target.value as EnemyCrate['species'] })}><SpeciesOptions /></select>
      <CrateFields value={crate} onChange={(patch) => onChange({ ...crate, ...patch })} />
      <TrainingBox checked={Boolean(crate.training)} onChange={(on) => { const { training: _, ...rest } = crate; onChange(on ? { ...rest, training: true } : rest); }} />
    </div>
  );
}
