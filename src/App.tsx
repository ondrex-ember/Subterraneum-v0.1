import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DungeonHud } from './components/DungeonHud';
import { CombatPanel } from './components/CombatPanel';
import { DungeonViewport } from './components/DungeonViewport';
import { TitleScreen } from './components/TitleScreen';
import { ItemIcon } from './components/ItemIcon';
import { MonasteryPanel } from './components/MonasteryPanel';
import { LootContainerModal } from './components/LootContainerModal';
import { BookTab, PartyBook } from './components/PartyBook';
import { derivePresentationEvent, PresentationEvent } from './game/presentationEvents';
import { DungeonAudio } from './game/audio';
import { AudioSettings, readAudioSettings, saveAudioSettings } from './game/audio/catalog';
import { AudioAction, deriveAudioCues } from './game/audio/events';
import { AudioSettingsPanel } from './components/AudioSettingsPanel';
import { NOCTURNA_SCORE } from './game/audio/score';
import type { HomeAction } from './game/monasteryData';
import {
  closeContainer,
  CombatActionId,
  createInitialGameState,
  createMonasteryVisit,
  DIR_VECTORS,
  finishExpeditionReturn,
  finishExpeditionVictory,
  getContextualInteractLabel,
  interactDungeon,
  moveParty,
  performCombatAction,
  performHomeAction,
  relightTorch,
  takeAllContainerItems,
  takeContainerItem,
  toggleChalkMark,
  turnParty,
  useBandageOutOfCombat,
} from './game/engine';
import { buildExpeditionResult } from './game/expeditionResult';
import { bagCount } from './game/inventory';
import { itemDef, MemberId } from './game/itemCatalog';
import { dropItem, equipItem, setQuickSlot, unequipItem, useItem } from './game/partyActions';
import { clearExpeditionState, loadExpeditionState, saveExpeditionState } from './game/saveState';
import { startResultHandover } from './game/scriptoriumLink';
import { ViewportAnimState } from './game/renderer25d';
import { GameState } from './game/types';

function readStartMode(): 'monastery' | 'autostart' | 'title' {
  if (typeof window === 'undefined') return 'title';
  const params = new URLSearchParams(window.location.search);
  if (params.get('monastery') === '1') return 'monastery';
  if (params.get('autostart') === '1') return 'autostart';
  return 'title';
}

export default function App() {
  const [seed, setSeed] = useState<number>(1465);
  const [game, setGame] = useState<GameState>(() => {
    const startMode = readStartMode();
    if (startMode === 'monastery') return createMonasteryVisit(1465);
    return createInitialGameState(1465, startMode === 'autostart');
  });
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(readAudioSettings);
  const muted = audioSettings.muted;
  const settingsRef=useRef(audioSettings);
  const [book, setBook] = useState<{ tab: BookTab; member: MemberId } | null>(null);
  const [presentation, setPresentation] = useState<PresentationEvent|null>(null);
  // Leaving is final, so it takes a second press; any step cancels it
  const [leavingAt, setLeavingAt] = useState<number | null>(null);
  const previousVisualState = useRef(game);
  useEffect(() => {
    const before = previousVisualState.current;
    previousVisualState.current = game;
    if (game.mode !== 'playing' || before.mode !== 'playing' || game.nextLogId < before.nextLogId || game.seed !== before.seed) {
      setPresentation(null);
      return;
    }
    const event = derivePresentationEvent(before,game);
    if(event) setPresentation(event);
  },[game]);
  useEffect(()=>{
    if(!presentation)return;
    const timeout=window.setTimeout(()=>setPresentation(current=>current?.id===presentation.id?null:current),presentation.duration);
    return ()=>window.clearTimeout(timeout);
  },[presentation]);

  const stateRef = useRef<GameState>(game);
  stateRef.current = game;

  const animRef = useRef<ViewportAnimState>({
    stepPulse: 0,
    turnPulse: 0,
    shake: 0,
    hitFlash: 0,
    weaponSwing: null,
    floatingText: null,
  });

  const audioRef = useRef<DungeonAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new DungeonAudio(audioSettings);
    audioRef.current.setMusicScore(NOCTURNA_SCORE);
  }

  // Sync game state machine to document.body.dataset.state & auto-save active expeditions
  useEffect(() => {
    document.body.dataset.state = game.mode;
    saveExpeditionState(game);
  }, [game]);

  useEffect(startResultHandover, []);

  // The committed state is the sole source of physical audio events.
  useEffect(()=>audioRef.current?.syncScene(game),[game]);
  useEffect(()=>{audioRef.current?.setSettings(audioSettings);saveAudioSettings(audioSettings);},[audioSettings]);
  useEffect(()=>{
    const visibility=()=>audioRef.current?.setHidden(document.hidden);
    visibility();
    document.addEventListener('visibilitychange',visibility);
    const debugWindow=window as Window & {__subterraneumAudioDiagnostics?:()=>unknown};
    if(new URLSearchParams(location.search).get('audioDebug')==='1'){
      debugWindow.__subterraneumAudioDiagnostics=()=>audioRef.current?.diagnostics();
    }
    return ()=>{
      document.removeEventListener('visibilitychange',visibility);
      delete debugWindow.__subterraneumAudioDiagnostics;
      audioRef.current?.dispose();
    };
  },[]);

  const commit=useCallback((before:GameState,next:GameState,action?:AudioAction)=>{
    if(next===before)return;
    stateRef.current=next;
    audioRef.current?.syncScene(next);
    if(action)audioRef.current?.emit(deriveAudioCues(before,next,action),next.mode==='gameover');
    setGame(next);
  },[]);
  const changeAudioSettings=useCallback((settings:AudioSettings)=>{
    settingsRef.current=settings;
    audioRef.current?.setSettings(settings);
    setAudioSettings(settings);
    if(!settings.muted)void audioRef.current?.unlock();
  },[]);
  const startGame = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    void audioRef.current?.unlock();
    const before=stateRef.current;
    commit(before,{...before,mode:'playing'});
  },[commit]);

  const continueRun = useCallback(() => {
    const saved = loadExpeditionState();
    if (!saved) return;
    (document.activeElement as HTMLElement | null)?.blur();
    void audioRef.current?.unlock();
    audioRef.current?.resetScene(saved);
    stateRef.current = saved;
    setSeed(saved.seed);
    setGame(saved);
    setPresentation(null);
  }, []);

  const startMonastery = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    const fresh = createMonasteryVisit(seed);
    void audioRef.current?.unlock();
    audioRef.current?.resetScene(fresh);
    stateRef.current = fresh;
    setGame(fresh);
    setPresentation(null);
  }, [seed]);

  const restartRun = useCallback((nextSeed?: number) => {
    (document.activeElement as HTMLElement | null)?.blur();
    const s = nextSeed ?? seed;
    setSeed(s);
    clearExpeditionState();
    const fresh = createInitialGameState(s, true);
    void audioRef.current?.unlock();
    audioRef.current?.resetScene(fresh);
    stateRef.current = fresh;
    setGame(fresh);
    setPresentation(null);
    animRef.current = {
      stepPulse: 0,
      turnPulse: 0,
      shake: 0,
      hitFlash: 0,
      weaponSwing: null,
      floatingText: null,
    };
  }, [seed]);

  const rerollSeedOnTitle = useCallback(() => {
    const nextSeed = 1400 + Math.floor(Math.random() * 900);
    setSeed(nextSeed);
    commit(stateRef.current,createInitialGameState(nextSeed, false));
  }, [commit]);

  const handleTurn = useCallback((delta: -1 | 1) => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    const next = turnParty(prev, delta);
    if (next !== prev) {
      animRef.current.turnPulse = delta > 0 ? 1 : -1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;
    }
    commit(prev,next,{kind:'turn'});
  },[commit]);

  /** Own hit first, the enemy's answer after it, so neither number is lost. */
  const playFx = useCallback((before: GameState, after: GameState) => {
    const seen = new Set(before.recentFx.map((fx) => fx.id));
    after.recentFx.filter((fx) => !seen.has(fx.id)).forEach((fx, i) => {
      window.setTimeout(() => {
        const anim = animRef.current;
        anim.shake = Math.max(anim.shake, fx.shake);
        if (fx.hitFlash) anim.hitFlash = 1;
        anim.floatingText = { text: fx.text, tone: fx.tone, life: 1.0 };
      }, i * 650);
    });
  }, []);

  const handleMove = useCallback((kind: 'forward' | 'backward' | 'strafe_left' | 'strafe_right') => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    const res = moveParty(prev, kind);
    if (res.moved) {
      animRef.current.stepPulse = 1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;
    } else if (res.bumpReason === 'combat_start') {
      animRef.current.shake = 6;
    } else if (res.bumpReason) {
      animRef.current.shake = 3;
    }
    playFx(prev, res.state);
    commit(prev,res.state,{kind:'move',moved:res.moved,bumpReason:res.bumpReason});
  },[commit,playFx]);

  const handleInteract = useCallback((mode: 'default' | 'force' = 'default') => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    const res = interactDungeon(prev, mode);
    if (res.sound === 'stairs') {
      animRef.current.stepPulse = 1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;
    } else if (res.sound === 'fail') {
      animRef.current.shake = 4;
    }
    commit(prev,res.state,{kind:'interact',result:res.sound});
  },[commit]);

  const handleCombat = useCallback((action: CombatActionId) => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    const res = performCombatAction(prev, action);
    if (res.state === prev) return;
    const weapon = prev.party.havel.gear.weapon;
    if (action === 'havel_strike') animRef.current.weaponSwing = { kind: (weapon && itemDef(weapon).swing) || 'dagger', life: 1.0 };
    else if (action === 'scribe_trip') animRef.current.weaponSwing = { kind: 'staff', life: 1.0 };
    else if (action === 'havel_guard') animRef.current.weaponSwing = { kind: 'guard', life: 1.0 };
    playFx(prev, res.state);
    commit(prev,res.state,{kind:'combat',action,result:res.sound});
  },[commit,playFx]);

  const handleRelightTorch = useCallback(() => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    commit(prev,relightTorch(prev),{kind:'torch'});
  },[commit]);

  const handleChalk = useCallback(() => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    commit(prev,toggleChalkMark(prev),{kind:'chalk'});
  },[commit]);

  const handleHomeAction = useCallback((action: HomeAction) => {
    void audioRef.current?.unlock();
    const prev = stateRef.current;
    commit(prev, performHomeAction(prev, action), { kind: 'home', action });
  }, [commit]);

  const handleOutOfCombatBandage = useCallback(() => {
    void audioRef.current?.unlock();
    const prev = stateRef.current;
    commit(prev, useBandageOutOfCombat(prev), { kind: 'bandage_oob' });
  }, [commit]);

  const handleTakeItem = useCallback((itemId: string) => {
    void audioRef.current?.unlock();
    const prev = stateRef.current;
    if (!prev.activeContainerId) return;
    const res = takeContainerItem(prev, prev.activeContainerId, itemId);
    commit(prev, res.state, { kind: 'container_take', tookLoot: res.tookLoot });
  }, [commit]);

  const handleTakeAll = useCallback(() => {
    void audioRef.current?.unlock();
    const prev = stateRef.current;
    if (!prev.activeContainerId) return;
    const res = takeAllContainerItems(prev, prev.activeContainerId);
    commit(prev, res.state, { kind: 'container_take', tookLoot: res.tookLoot });
  }, [commit]);

  const handleCloseContainer = useCallback(() => {
    const prev = stateRef.current;
    if (!prev.activeContainerId) return;
    commit(prev, closeContainer(prev));
  }, [commit]);

  const openBook = useCallback((tab: BookTab, member: MemberId = 'havel') => {
    (document.activeElement as HTMLElement | null)?.blur();
    setBook({ tab, member });
  }, []);
  const closeBook = useCallback(() => setBook(null), []);
  const changeGear = useCallback((change: (state: GameState) => GameState) => {
    const prev = stateRef.current;
    commit(prev, change(prev), { kind: 'gear' });
  }, [commit]);

  const toggleMute = useCallback(() => {
    changeAudioSettings({...settingsRef.current,muted:!settingsRef.current.muted});
  },[changeAudioSettings]);

  const togglePause = useCallback(() => {
    const prev=stateRef.current;
    if(prev.mode==='playing')commit(prev,{...prev,mode:'paused'});
    else if(prev.mode==='paused'){
      void audioRef.current?.unlock();
      commit(prev,{...prev,mode:'playing'});
    }
  },[commit]);

  // Unified keyboard handler (edge-triggered, no stuck keys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.key!=='Escape' && e.target instanceof HTMLElement && e.target.closest('input[type=range], textarea, select'))return;
      const cur = stateRef.current;

      if (cur.mode === 'title') {
        if (e.target instanceof HTMLElement && e.target.closest('button,input,select,textarea,a')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (book) {
        if (e.key === 'Escape' || e.key.toLowerCase() === 'i') {
          e.preventDefault();
          closeBook();
        }
        return;
      }
      if (e.key.toLowerCase() === 'i' && cur.mode === 'playing' && !cur.activeContainerId) {
        e.preventDefault();
        openBook('bag');
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (cur.activeContainerId) {
          e.preventDefault();
          handleCloseContainer();
          return;
        }
        if (cur.activeInscription) {
          e.preventDefault();
          setGame((p) => ({ ...p, activeInscription: null }));
          return;
        }
        if (cur.mode === 'playing' || cur.mode === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        toggleMute();
        return;
      }

      if (cur.mode !== 'playing') return;

      if (cur.activeContainerId) {
        if (e.key.toLowerCase() === 'e') {
          e.preventDefault();
          handleTakeAll();
        }
        return;
      }

      if (cur.activeEnemyId) {
        if (e.key === '1') handleCombat('havel_strike');
        else if (e.key === '2') handleCombat('havel_guard');
        else if (e.key === '3') handleCombat('scribe_trip');
        else if (e.key === '4' || e.key === '5') {
          const id = cur.quick[Number(e.key) - 4];
          const quick = id && itemDef(id).quick;
          if (quick) handleCombat(quick);
        }
        else if (e.key === '6') handleCombat('player_tactic');
        else if (e.key.toLowerCase() === 'r') handleCombat('retreat');
        return;
      }

      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleMove('forward');
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleMove('backward');
      } else if (k === 'q' || k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleTurn(-1);
      } else if (k === 'e' || k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleTurn(1);
      } else if (k === 'f' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleInteract('default');
      } else if (k === 't') {
        handleRelightTorch();
      } else if (k === 'c') {
        handleChalk();
      } else if (k === 'b') {
        handleOutOfCombatBandage();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    startGame,
    togglePause,
    toggleMute,
    handleMove,
    handleTurn,
    handleInteract,
    handleCombat,
    handleRelightTorch,
    handleChalk,
    handleOutOfCombatBandage,
    handleCloseContainer,
    handleTakeAll,
    book,
    openBook,
    closeBook,
  ]);

  if (game.mode === 'title') {
    return (
      <TitleScreen
        seed={seed}
        canContinue={loadExpeditionState() !== null}
        onContinue={continueRun}
        onStart={startGame}
        onMonastery={startMonastery}
        onRerollSeed={rerollSeedOnTitle}
      />
    );
  }

  const currentFloor = game.floors[game.floor];
  const activeEnemy = game.activeEnemyId
    ? game.enemies.find((e) => e.id === game.activeEnemyId && !e.defeated) ?? null
    : null;
  const activeContainer = game.activeContainerId
    ? game.containers.find((c) => c.id === game.activeContainerId) ?? null
    : null;
  const interactLabel = getContextualInteractLabel(game);
  const frontVec = DIR_VECTORS[game.dir];
  const frontTile = currentFloor.tiles[game.y + frontVec.dy]?.[game.x + frontVec.dx];
  const atFoculus = game.mode === 'playing' && game.floor === -1;
  const leaving = leavingAt === game.steps;
  const canForceLockedDoor = frontTile?.kind === 'door_locked' && bagCount(game, 'cellar_key') === 0;

  return (
    <div className="ap03-shell">
      {/* ── MAIN STAGE: 2.5D Dungeon Master Viewport ──────────────────────── */}
      <div className="ap03-stage">
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <DungeonViewport
            stateRef={stateRef}
            animRef={animRef}
            hasHotspotAction={Boolean(interactLabel)}
            onCanvasInteract={() => handleInteract('default')}
          />

          <div className="ap05-viewport-edge" aria-hidden="true"/>
          {presentation && (
            <>
              {presentation.tone==='travel' && presentation.icon==='chronicle' && (
                <div key={'wash-'+presentation.id} className={'ap05-stage-wash '+(presentation.title==='Ledová spodní voda'?'ap05-water-wash':'ap05-travel-wash')} aria-hidden="true"/>
              )}
              {presentation.tone==='warning' && <div key={'warn-'+presentation.id} className="ap05-hazard-wash" aria-hidden="true"/>}
              <div key={presentation.id} className="ap05-event" data-tone={presentation.tone} data-testid="presentation-event" role="status">
                <ItemIcon name={presentation.icon}/>
                <div><strong>{presentation.title}</strong>{presentation.detail&&<small>{presentation.detail}</small>}</div>
              </div>
            </>
          )}
          {/* Top-left diegetic location & compass readout (zero-pill, pointer-events-none) */}
          <div className="ap03-location pointer-events-none absolute top-3 left-4 right-24 flex flex-col">
            <div className="flex items-baseline gap-2.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <span className="font-display text-sm font-semibold tracking-wider text-[#f3e4c6] sm:text-base">
                {currentFloor.name}
              </span>
              <span className="font-mono-num text-xs text-[#c5a059]">
                {DIR_VECTORS[game.dir].label} ({DIR_VECTORS[game.dir].short})
              </span>
            </div>
            <div className="text-[11px] text-[#cbbba0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {currentFloor.subtitle}
            </div>
          </div>

          {/* Top-right compact utility SVG icon buttons */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
              title={muted ? 'Zapnout zvuk [M]' : 'Ztlumit zvuk [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#c5a059]/35 bg-[#16110d]/85 text-[#e8dcc4] hover:border-[#c5a059] hover:text-[#f7ecd7]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" />
                {muted ? (
                  <path d="M16 9l5 6M21 9l-5 6" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
                )}
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pozastavit hru"
              title="Pauza [Esc]"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#c5a059]/35 bg-[#16110d]/85 text-[#e8dcc4] hover:border-[#c5a059] hover:text-[#f7ecd7]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 5v14M15 5v14" />
              </svg>
            </button>
          </div>

          {/* Contextual 3D Interaction Bar (bottom center of viewport when not in combat/modal) */}
          {!activeEnemy && !activeContainer && !game.activeInscription?.facility && (interactLabel || atFoculus) && (
            <div className="ap03-context absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 px-3">
              {interactLabel && (
                <button
                  type="button"
                  onClick={() => handleInteract('default')}
                  className="font-display cursor-pointer border border-[#c5a059] bg-[#1a130e]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#f5e6c8] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#312217] whitespace-nowrap"
                >
                  [F] {interactLabel}
                </button>
              )}
              {atFoculus && (
                <button
                  type="button"
                  data-testid="end-expedition"
                  onClick={() => {
                    if (leaving) setGame((p) => finishExpeditionReturn(p));
                    setLeavingAt(leaving ? null : game.steps);
                  }}
                  className="cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2] shadow-[0_4px_18px_rgba(0,0,0,0.85)] hover:bg-[#3d241b] whitespace-nowrap"
                >
                  {leaving ? 'Opravdu ukončit výpravu?' : 'Ukončit výpravu'}
                </button>
              )}
              {canForceLockedDoor && (
                <button
                  type="button"
                  onClick={() => handleInteract('force')}
                  className="cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2] shadow-[0_4px_18px_rgba(0,0,0,0.85)] hover:bg-[#3d241b] whitespace-nowrap"
                >
                  Vypáčit silou (Havel SIL)
                </button>
              )}
            </div>
          )}

          {/* Foculus & Coquina Facility Panel */}
          {game.activeInscription?.facility && (
            <MonasteryPanel
              state={game}
              id={game.activeInscription.facility}
              onAction={handleHomeAction}
              onClose={() => setGame((p) => ({ ...p, activeInscription: null }))}
            />
          )}

          {/* Reading Plaque / Shrine / Gate Overlay */}
          {game.activeInscription && !game.activeInscription.facility && (
            <div className="ap05-inscription absolute inset-x-4 bottom-16 mx-auto max-w-lg border border-[#c5a059] bg-[#efe2c6] p-4 text-[#2a1f15] shadow-[0_12px_36px_rgba(0,0,0,0.85)]" role="dialog" aria-label={game.activeInscription.title}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="ap05-inscription-emblem"><ItemIcon name="folio"/></div>
                  <h3 className="font-display text-sm font-bold text-[#3b2415]">
                    {game.activeInscription.title}
                  </h3>
                  {game.activeInscription.latin && (
                    <p className="mt-1 font-display text-[11px] tracking-wider text-[#7a2a1d]">
                      {game.activeInscription.latin}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setGame((p) => ({ ...p, activeInscription: null }))}
                  className="cursor-pointer border border-[#6e5232]/40 px-2 py-0.5 text-xs font-semibold text-[#3b2415] hover:bg-[#dfcea9]"
                >
                  Zavřít
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#3a2c1e]">
                {game.activeInscription.body}
              </p>
              {frontTile?.kind === 'sealed_deep' && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setGame((p) => finishExpeditionVictory(p))}
                    className="font-display cursor-pointer border border-[#6e241b] bg-[#6e241b] px-3 py-1.5 text-xs font-semibold tracking-wider text-[#f7ecd7] hover:bg-[#822c21]"
                  >
                    Završit výpravu a vrátit se nahoru
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Seamless In-Corridor Combat Strip */}
        {activeEnemy && (
          <CombatPanel state={game} enemy={activeEnemy} onAction={handleCombat} />
        )}
      </div>

      {/* Deadbody Box / Dropped Pack / Ash Pile Loot Modal */}
      {activeContainer && (
        <LootContainerModal
          container={activeContainer}
          onTakeItem={handleTakeItem}
          onTakeAll={handleTakeAll}
          onClose={handleCloseContainer}
        />
      )}

      {book && game.mode === 'playing' && (
        <PartyBook
          state={game}
          member={book.member}
          tab={book.tab}
          onMember={(member) => setBook({ ...book, member })}
          onTab={(tab) => setBook({ ...book, tab })}
          onClose={closeBook}
          onEquip={(member, id) => changeGear((s) => equipItem(s, member, id))}
          onUnequip={(member, slot) => changeGear((s) => unequipItem(s, member, slot))}
          onUse={(id) => changeGear((s) => useItem(s, id))}
          onDrop={(id) => changeGear((s) => dropItem(s, id))}
          onQuick={(index, id) => changeGear((s) => setQuickSlot(s, index, id))}
        />
      )}

      <DungeonHud
        game={game}
        combat={Boolean(activeEnemy)}
        onTurn={handleTurn}
        onMove={handleMove}
        onTorch={handleRelightTorch}
        onChalk={handleChalk}
        onBandage={handleOutOfCombatBandage}
        onBook={openBook}
      />

      {/* ── PAUSE MODAL ───────────────────────────────────────────────────── */}
      {game.mode === 'paused' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="ap05-dialog w-full max-w-sm border border-[#c5a059] bg-[#1a1410] p-6 text-center shadow-2xl" role="dialog" aria-modal="true" aria-label="Pozastaveno">
            <h2 className="font-display text-xl font-semibold tracking-wider text-[#f4e6ca] uppercase">
              Pozastaveno
            </h2>
            <p className="mt-2 text-xs text-[#bfb097]">
              {currentFloor.name} · Kroků: <span className="font-mono-num">{game.steps}</span> ·
              Tajemství: <span className="font-mono-num">{game.secretsFound}/{game.totalSecrets}</span>
            </p>
            <AudioSettingsPanel settings={audioSettings} onChange={changeAudioSettings} musicConfigured={audioRef.current.musicConfigured} />
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="font-display cursor-pointer border border-[#c5a059] bg-[#6e241b] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#f7ecd7] uppercase hover:bg-[#822c21]"
              >
                Pokračovat
              </button>
              <button
                type="button"
                onClick={() => restartRun(seed)}
                className="cursor-pointer border border-[#c5a059]/40 bg-[#241c16] px-4 py-2 text-xs text-[#e2d4bc] hover:border-[#c5a059]"
              >
                Restartovat stejnou mapu
              </button>
              <button
                type="button"
                onClick={() => restartRun(1400 + Math.floor(Math.random() * 900))}
                className="cursor-pointer border border-[#c5a059]/35 bg-[#241c16] px-4 py-2 text-xs text-[#d7c4a5] hover:border-[#c5a059]"
              >
                Nová výprava (nová žíla)
              </button>
              <button
                type="button"
                onClick={() => setGame(createInitialGameState(seed, false))}
                className="cursor-pointer border border-[#c5a059]/25 bg-transparent px-4 py-2 text-xs text-[#b5a58d] hover:text-[#f2e4c9]"
              >
                Zpět na úvod
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── GAME OVER / VICTORY MODAL ─────────────────────────────────────── */}
      {game.mode === 'gameover' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="ap05-dialog w-full max-w-md border border-[#c5a059] bg-[#1a1410] p-7 text-center shadow-2xl" role="dialog" aria-modal="true" aria-label="Výsledek výpravy">
            <ItemIcon className="ap05-result-icon" name={game.outcome==='victory'?'chronicle':game.outcome==='retreat'?'bag':'bandage'}/>
            <h2 className="font-display text-2xl font-semibold tracking-wider text-[#f4e6ca] uppercase">
              {game.outcome === 'victory' ? 'Výprava završena' : game.outcome === 'retreat' ? 'Návrat z podzemí' : 'Návrat do Infirmaria'}
            </h2>
            <p className="mt-2 text-sm text-[#cfc1a8]">
              {game.outcome === 'victory'
                ? 'Prozkoumal jsi podzemí až k zapečetěné bráně 3. patra a vracíš se do Scriptoria se vzácnými nálezy.'
                : game.outcome === 'retreat'
                  ? 'Vyšel jsi živý. V teple Foculu sčítáš, co jste z podzemí vynesli.'
                  : `Dostali jste se nahoru, ale jste na konci sil. Nálezy zůstaly dole. Jsi vyčerpaný a vyhladovělý, Havel zůstane v Infirmariu ${game.injuryDays === 1 ? '1 den' : '2 dny'}.`}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#c5a059]/25 py-3 font-mono-num text-xs">
              <div>
                <div className="text-[#a5957d]">Kroky</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">{game.steps}</div>
              </div>
              <div>
                <div className="text-[#a5957d]">Antimonit</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">
                  {buildExpeditionResult(game).items.antimony ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[#a5957d]">Úroveň</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">
                  Lvl {game.party.player.level}
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => restartRun(1400 + Math.floor(Math.random() * 900))}
                className="font-display cursor-pointer border border-[#c5a059] bg-[#6e241b] px-5 py-2.5 text-xs font-semibold tracking-widest text-[#f7ecd7] uppercase hover:bg-[#822c21]"
              >
                Nová výprava (nová žíla)
              </button>
              <button
                type="button"
                onClick={() => restartRun(seed)}
                className="cursor-pointer border border-[#c5a059]/40 bg-[#241c16] px-4 py-2.5 text-xs text-[#e2d4bc] hover:border-[#c5a059]"
              >
                Znovu stejná mapa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
