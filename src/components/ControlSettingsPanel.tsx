import { ControlSettings, DEFAULT_CONTROL_SETTINGS, defaultHudLayout, isSanctuarySkin, SANCTUARY_MATERIAL_LABELS, SANCTUARY_VARIANT_SKINS, sanctuaryMaterialOf, TORCH_VIEW_LABELS, TORCH_VIEWS, UI_SKIN_LABELS, UI_SKINS } from '../game/freeLook';

/** Which tab of the pause window the panel stands on. */
export type ControlSection = 'play' | 'controls' | 'look';

export function ControlSettingsPanel({
  settings,
  onChange,
  section,
}: {
  settings: ControlSettings;
  onChange: (settings: ControlSettings) => void;
  section: ControlSection;
}) {
  const isFree = settings.cameraMode === 'free3d';
  const isRt = settings.combatMode === 'realtime3d';
  const isCompact = settings.hudLayout === 'compact';

  return (
    <div className="pm-group" data-testid="control-settings">
      <div className="ap07-audio-channels">
        {section === 'play' && (<>
        <div className="text-[10px] tracking-wider text-[#b6a384]">Bojový model</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="combat-realtime-btn"
            onClick={() => onChange({ ...settings, combatMode: 'realtime3d', cameraMode: 'free3d' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              isRt
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>3D Real-Time (UW2)</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Rozmach · Štít · Uskok · D&amp;D</div>
          </button>
          <button
            type="button"
            data-testid="combat-turnbased-btn"
            onClick={() => onChange({ ...settings, combatMode: 'turn_based' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              !isRt
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Tahový D&amp;D</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Klasická kola · 1v1 panel</div>
          </button>
        </div>

        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Pohyb a kamera</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="mode-free3d-btn"
            onClick={() => onChange({ ...settings, cameraMode: 'free3d' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              isFree
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Volný 3D pohled</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Myš + plynulé WASD</div>
          </button>
          <button
            type="button"
            data-testid="mode-grid-btn"
            onClick={() => onChange({ ...settings, cameraMode: 'grid', combatMode: 'turn_based' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              !isFree
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Klasický krok</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">2.5D mřížka · Q/E otáčení</div>
          </button>
        </div>

        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Rozložení obrazovky (HUD)</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="hud-compact-btn"
            onClick={() => onChange({ ...settings, hudLayout: 'compact' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              isCompact
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Kompaktní (více 3D)</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Vysouvací panely v 3D okně</div>
          </button>
          <button
            type="button"
            data-testid="hud-classic-btn"
            onClick={() => onChange({ ...settings, hudLayout: 'classic' })}
            className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
              !isCompact
                ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
            }`}
          >
            <div>Klasický</div>
            <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">Plná spodní lišta a hlavička</div>
          </button>
        </div>

        <div className="ap07-audio-actions">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_CONTROL_SETTINGS, hudLayout: defaultHudLayout(), uiSkin: settings.uiSkin })}
          >
            Výchozí (UW2 3D)
          </button>
        </div>
        </>)}
        {section === 'controls' && (<>
        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Mobilní ovládání</div>
        <label className="flex items-center gap-2 text-sm text-[#e8dcc4]">
          <input type="checkbox" checked={settings.touchControls !== false}
            onChange={(e) => onChange({ ...settings, touchControls: e.currentTarget.checked })} />
          Plovoucí joystick a přímé rozhlížení
        </label>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Rozložení dotykového ovládání">
          {(['dual', 'onehand'] as const).map(mode => (
            <button key={mode} type="button" aria-pressed={(settings.touchLayout ?? 'dual') === mode}
              data-testid={`touch-layout-${mode}`}
              onClick={() => onChange({ ...settings, touchControls: true, touchLayout: mode })}
              className={`border px-2 py-2 text-xs ${(settings.touchLayout ?? 'dual') === mode ? 'border-[#c5a059] bg-[#362519] text-[#f7ecd7]' : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c]'}`}>
              {mode === 'dual' ? 'Dvě ruce · joystick' : 'Jedna ruka · čistý výhled'}
            </button>
          ))}
        </div>
        <small className="text-[#b6a384]">{settings.touchLayout === 'onehand' ? 'Spodní část: vpřed/vzad a otáčení. Výše: rozhlížení; klepnutí = akce. Tlačítko ··· vrátí nabídku a HUD.' : 'Levý palec: pohyb · pravý: rozhlížení. Citlivost i obrácení osy platí také pro dotyk.'}</small>
        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Myš nahoru a dolů (3D)</div>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Obrátit svislou osu myši">
          {([[false, 'Běžně', 'Myš vpřed = pohled nahoru'], [true, 'Obráceně', 'Myš vpřed = pohled dolů']] as const).map(([invert, name, hint]) => (
            <button
              key={name}
              type="button"
              data-testid={invert ? 'mouse-y-inverted' : 'mouse-y-normal'}
              aria-pressed={settings.invertY === invert}
              onClick={() => onChange({ ...settings, invertY: invert })}
              className={`cursor-pointer border px-2 py-2 text-left text-[11px] sm:text-xs transition-colors ${
                settings.invertY === invert
                  ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                  : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
              }`}
            >
              <div>{name}</div>
              <div className="mt-0.5 text-[10px] font-normal text-[#a8987d]">{hint}</div>
            </button>
          ))}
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

        <small className="block leading-relaxed text-[#a9997e]">
          {isRt
            ? 'Klik zamkne myš · Drž LMB (nebo J) = rozmach a úder · Drž RMB = štít či zbraň / dokonalý kryt · G = zasunout či vzít zbraň, s volnou rukou LMB sahá na věci · myš/kolečko = 5 směrů · MMB = výpad · 1–3, Shift+1/2 = postoje · Space úskok · 4–7 Písař · Tab taktická pauza · F interakce.'
            : isFree
              ? 'WASD plynulý pohyb · Shift běh · Klik zamkne myš nebo táhni pohled · F akce · Tahový boj při střetu.'
              : 'Klasický krokový režim Dungeon Master / Grimrock — ideální i pro dotykové obrazovky.'}
        </small>
        </>)}
        {section === 'look' && (<>
        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Vzhled rozhraní</div>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Vzhled rozhraní">
          {UI_SKINS.map((skin) => {
            const active = skin === 'sanctuary' ? isSanctuarySkin(settings.uiSkin) : settings.uiSkin === skin;
            return (
              <button
                key={skin}
                type="button"
                data-testid={`ui-skin-${skin}`}
                aria-pressed={active}
                onClick={() => onChange({ ...settings, uiSkin: skin })}
                className={`cursor-pointer border px-1 py-2 text-center text-[11px] sm:text-xs transition-colors first-letter:uppercase whitespace-nowrap ${
                  active
                    ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                    : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
                }`}
              >
                {UI_SKIN_LABELS[skin]}
              </button>
            );
          })}
        </div>

        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Relikviář · čistý materiál</div>
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Materiál Relikviáře">
          {SANCTUARY_VARIANT_SKINS.map((skin) => {
            const mat = sanctuaryMaterialOf(skin);
            const active = settings.uiSkin === skin;
            return (
              <button
                key={skin}
                type="button"
                data-testid={`ui-skin-variant-${mat}`}
                aria-pressed={active}
                onClick={() => onChange({ ...settings, uiSkin: skin })}
                className={`cursor-pointer border px-1 py-1.5 text-center text-[11px] sm:text-xs transition-colors first-letter:uppercase whitespace-nowrap ${
                  active
                    ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                    : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
                }`}
              >
                {SANCTUARY_MATERIAL_LABELS[mat]}
              </button>
            );
          })}
        </div>

        <div className="mt-1 text-[10px] tracking-wider text-[#b6a384]">Louč v ruce [L] · svítí ve všech polohách stejně</div>
        <div className="grid grid-cols-3 gap-1.5">
          {TORCH_VIEWS.map((view) => (
            <button
              key={view}
              type="button"
              data-testid={`torch-view-${view}`}
              aria-pressed={settings.torchView === view}
              onClick={() => onChange({ ...settings, torchView: view })}
              className={`cursor-pointer border px-2 py-2 text-center text-[11px] sm:text-xs transition-colors first-letter:uppercase ${
                settings.torchView === view
                  ? 'border-[#c5a059] bg-[#362519] font-semibold text-[#f7ecd7]'
                  : 'border-[#c5a059]/30 bg-[#18120d] text-[#c7b89c] hover:border-[#c5a059]/60'
              }`}
            >
              {TORCH_VIEW_LABELS[view]}
            </button>
          ))}
        </div>
        </>)}
      </div>
    </div>
  );
}
