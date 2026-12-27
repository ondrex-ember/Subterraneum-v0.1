import { ControlSettings, DEFAULT_CONTROL_SETTINGS } from '../game/freeLook';

export function ControlSettingsPanel({
  settings,
  onChange,
}: {
  settings: ControlSettings;
  onChange: (settings: ControlSettings) => void;
}) {
  const isFree = settings.cameraMode === 'free3d';

  return (
    <details className="ap07-audio-settings" open data-testid="control-settings">
      <summary>Pohled a ovládání</summary>
      <div className="ap07-audio-channels">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="mode-grid-btn"
            onClick={() => onChange({ ...settings, cameraMode: 'grid' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] transition-colors ${
              !isFree
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Klasický krok</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">2.5D mřížka · Q/E otáčení</div>
          </button>
          <button
            type="button"
            data-testid="mode-free3d-btn"
            onClick={() => onChange({ ...settings, cameraMode: 'free3d' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] transition-colors ${
              isFree
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Volný 3D pohled</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Myš + plynulé WASD</div>
          </button>
        </div>

        <label className="ap07-audio-channel">
          <span>Citlivost myši</span>
          <output>{Math.round(settings.mouseSensitivity * 100)} %</output>
          <input
            aria-label="Citlivost myši"
            type="range"
            min={30}
            max={200}
            step={5}
            value={Math.round(settings.mouseSensitivity * 100)}
            onChange={(e) =>
              onChange({ ...settings, mouseSensitivity: Number(e.currentTarget.value) / 100 })
            }
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-2 py-1 text-[11px] text-[#e3d3b3]">
          <span>Obrátit svislou osu myši (Y)</span>
          <input
            type="checkbox"
            checked={settings.invertY}
            onChange={(e) => onChange({ ...settings, invertY: e.currentTarget.checked })}
            className="h-3.5 w-3.5 accent-[#c5a059]"
          />
        </label>

        <small className="block leading-relaxed text-[#a9997e]">
          {isFree
            ? 'WASD plynulý pohyb · Shift běh · Klik zamkne myš nebo táhni pohled · R/V pohled nahoru/dolů · F akce · Esc uvolní myš.'
            : 'Klasický krokový režim Dungeon Master / Grimrock — ideální i pro dotykové obrazovky.'}
        </small>

        <div className="ap07-audio-actions">
          <button type="button" onClick={() => onChange({ ...DEFAULT_CONTROL_SETTINGS })}>
            Výchozí
          </button>
        </div>
      </div>
    </details>
  );
}
