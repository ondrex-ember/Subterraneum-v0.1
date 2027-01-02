import {installSilva} from './game/silvaOccidentalis';
import {letGo} from './game/beakThings';
import {SILVA_WEST,SILVA_CAVE} from './game/silvaOccidentalisData';
import {installPalus} from './game/palus';
import {PALUS,PALUS_TUNNEL} from './game/palusData';
import {applyCellaLayout,readCellaPlaytest} from './game/cellaLayout';
import { useOlomoucAtmosphere } from './game/useOlomoucAtmosphere';
import { reliefAction } from './game/world/caveLevels';
import {localFriendlyCat,reconcileFriendlyCat} from './game/friendlyCat';
import {answerWhisper,chooseGift,feedCat,gateSentence,hiddenScroll,readScroll,strokeCat,witnessCat,type CatLevel} from './game/catBond';
import {endCatPower,resolveCatGift,resolveCatPower,resolveCatSwipe,type CatEvent,type CatOrder} from './game/catPowers';
import {installAraneaDummy} from './game/cellaSpider';
import {monedulaPeck} from "./game/monedulaPeck";
import {enterHost,endMusca,type HostSpell} from './game/musca';
import {enterFree,flightFree} from './game/adminFlight';
import type {AdminBody} from './game/adminBodies';
import {catSees,catTouches,scoutRings} from './game/catWays';
import type {PadMove} from './game/freeLook';
import {computeUiMood,dirToHeadingDeg,unwrapHeadingDeg} from './game/uiMood';
import {shiftDown,shiftRuns,shiftUp,SHIFT_UP,type Gait,type ShiftKey} from './game/gait';
import {crackAhead} from './game/cracks';
import {CatVigil} from './components/CatVigil';
import {QuestTracker} from './components/QuestPanel';
import {Journal} from './components/Journal';
import {noteJournal,trackQuest} from './game/journal';
import {abandonQuest,acceptQuest,advanceQuests,atRefuge,chooseQuestOption,choiceBlocker,currentNode,handInQuest,inCave,questActionHereFor,questsOf,refreshOffers,rerollOffers,setQuestMode} from './game/quests/questProgress';
import {moveIn,rememberHome} from './game/homeKeep';
import {stockDailyTonic} from './game/tonic';
import {leftOutside,moveStock} from './game/stores';
import type {MoveItem} from './components/StoreTransfer';
import {FriendlyCatButton,FriendlyCatInfo,type CatActions} from './components/FriendlyCatPanel';
import {BREACH_COLLAPSE_SECONDS,BREACH_HIT_SECONDS} from './game/breachVisual';
import {canPrepareSling,setSlingReady} from './game/slingSystem';
import {RangedPanel} from './components/RangedPanel';
import {FIRE_INTERACT_LABEL} from './game/caveFire';
import {performFireAction,type FireAction} from './game/caveFireActions';
import {getTile,getLocationInfo,syncWorldEnemies,reveal} from './game/world/worldStore';
import {PRECINCT,SHIPPED_EDITS,fromScrub,setPrecinctEdits} from './game/precinctData';
import {readPrecinctDraft} from './game/precinctEdits';
import {
  createInitialContainers, createInitialCrates,
  createInitialEnemies,
  createInitialFloors,
  readEditorDraftStaticPack,
} from './game/dungeonData';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { DungeonHud } from './components/DungeonHud';
import { CombatPanel } from './components/CombatPanel';
import { DungeonViewport, type ThrowControls } from './components/DungeonViewport';
import { BestiaryBook } from './components/BestiaryBook';
import { ViewportHudDrawers } from './components/ViewportHudDrawers';
import { TitleScreen } from './components/TitleScreen';
import { SaveFilePanel } from './components/SaveFilePanel';
import { OfflinePanel } from './components/OfflinePanel';
import { WorldsPanel } from './components/WorldsPanel';
import { awaitWorld, holdWorld, travel } from './game/worlds';
import { countSpoils } from './game/world/worldStore';
import {MusicPlayer} from './components/MusicPlayer';
import { ItemIcon } from './components/ItemIcon';
import { MonasteryPanel } from './components/MonasteryPanel';
import { LootContainerModal } from './components/LootContainerModal';
import { ADMIN, PUBLIC_EDITION, floorOpen, framed } from './game/edition';
import { CellaListPanel, CellaPreviewChip } from './components/CellaListPanel';
import { AdminTrialPanel, AdminTrialTag } from './components/AdminTrialPanel';
import { NO_TRIAL, adminKit, readTrial, triedAtmosphere, writeTrial, type KitAct, type Trial } from './game/adminTrial';
import { AbbeyModelView } from './components/AbbeyModelView';
import { atAbbeyTable, sitsAtTable } from './game/abbeyTable';
import type { FlyPerch } from './game/abbeyView';
import { atDoor, readCellaPick, readModelOn, resetCellaProgress, showCella, writeCellaPick, writeModelOn } from './game/cellaAdmin';
import { PUBLIC_HIDDEN, hiddenBy, type CellaFeatureId } from './game/cellaFeatures';
import { closePocket, holdAdmin, intoPocket, openPocket, pocketKnown, recopyPocket, takeStraight } from './game/admin';
import { holdBack, intoOpen } from './game/editionGate';
import { MONASTERY_FLOOR } from './game/monasteryData';
import type { BookTab } from './components/PartyBook';
import { derivePresentationEvent, PresentationEvent } from './game/presentationEvents';
import { hurtLevel, markHurtLogs, partyHurts, wearCause } from './game/hurt';
import { HurtOverlay, type HurtMoment } from './components/HurtOverlay';
import { DungeonAudio } from './game/audio';
import { AudioSettings, readAudioSettings, saveAudioSettings } from './game/audio/catalog';
import { AudioAction, actorContactCues, dripCues, deriveAudioCues, deriveEnemyRetreatCues, footstep } from './game/audio/events';
import { combatSoundTrace } from './game/audio/combatTrace';
import { modelApproachDelay, modelAudible } from './game/bestiaryLocomotion';
import { PauseMenu } from './components/PauseMenu';
import type { HomeAction } from './game/monasteryData';
import { descendWell,
  appendLog,
  cloneState,
  closeContainer,
  expireRealtimeEnemyCondition,
  fireSling,
  canThrowStone,
  throwStone,
  throwStoneAt,
  stoneOdds,
  resolveStoneHit,
  redirectStone,
  stoneClatter,
  waitRanged,
  CombatActionId,
  createInitialGameState,
  createMonasteryVisit,
  DIR_VECTORS,
  finishExpeditionReturn,
  getContextualInteractLabel,
  interactDungeon,
  moveParty,
  takeStair,
  walkTower,
  performCombatAction,
  performHomeAction,
  RealtimeMeleeHitResult,
  RealtimeMeleeTarget,
  RealtimeScribeActionId,
  RealtimeStrikeStyle,
  receiveLinkedGarden,
  relightTorch,
  extinguishTorch,
  resolveRealtimeEnemyFled,
  resolveRealtimeEnemyStrike,
  resolveRealtimeMeleeStrike,
  resolveRealtimeScribeAction,
  returnByGate,
  returnToDesk,
  canReturnToDesk,
  setFrost,
  setPartyDirection,
  syncRealtimeEnemyTile,
  throwExplorationSmoke,
  takeAllContainerItems,
  takeContainerItem,
  tickRealtimeDeathSave,
  tickPonds,
  tickRealtimeEnemyBleed,
  toggleChalkMark,
  turnParty,
  useBandageOutOfCombat,
  tickDive,
  toggleDive,
  takeRelief,
  fallIntoPit,
  canExtinguishTorch,
  canRelight,
} from './game/engine';
import { speechOf } from './game/speech';
import type { HeardSpeech } from './components/Banderole';
import { stepPonds } from './game/ponds';
import {
  ControlSettings,
  deltaToMoveKind,
  HudSectionId,
  nextTorchView,
  readControlSettings,
  saveControlSettings,
} from './game/freeLook';
import { bagCount } from './game/inventory';
import { practising } from './game/physicsYard';
import { ZONE_NAMES, type Zone } from './game/stoneThrow';
import { THROW_KEY } from './game/stoneHand';
import type { StoneAim } from './game/stoneOdds';
import { itemDef, MemberId } from './game/itemCatalog';
import { craftTorch, craftSurvival, dropItem, equipItem, setQuickSlot, unequipItem, useItem } from './game/partyActions';
import { getSaveIssue, listExpeditionResults, loadExpeditionState, saveExpeditionState } from './game/saveState';
import { pondsFreeze, swimming } from './game/swim';
import { seatsInReach, type Seat } from './game/seats';
import { seasonOf, skyDay } from './game/sky';
import { olomoucClock, readTimeLabelMode } from './game/titleAtmosphere';
import { placeStatus } from './game/placeStatus';
import {applyLinkedLaunch,buildExpeditionResult,newExpeditionId,downloadResult} from './game/expeditionResult';
import { readLinkedExpedition, startGardenLink, startResultHandover } from './game/scriptoriumLink';
import { troughIndex } from './game/winterGarden';
import { ViewportAnimState } from './game/viewportAnimState';
import {combatVisualMoments,readRollBadge} from './game/combatPresentation';
import { Direction, EnemyCondition, GameState } from './game/types';
import {speak,spellByKey,type SpellId} from './game/spells';
import {drink,sourceBlocker,sourceLabel,useSource} from './game/water';
import {GALLERY,installGallery} from './game/galleryData';
import {UNDERCROFT,installUndercroft} from './game/undercroft';
import type {TowerPlace} from './game/churchTower';

interface PlaytestParams {
  floor: number;
  x: number;
  y: number;
  dir: Direction;
  useDraft: boolean;
}

function readPlaytestParams(): PlaytestParams | null {
  if (typeof window === 'undefined' || PUBLIC_EDITION) return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('playtest');
  if (!raw) return null;
  const parts = raw.split(',').map((p) => Number(p.trim()));
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const dirRaw = parts[3] ?? 0;
  const dir = ([0, 1, 2, 3].includes(dirRaw) ? dirRaw : 0) as Direction;
  return {
    floor: Math.trunc(parts[0]),
    x: Math.trunc(parts[1]),
    y: Math.trunc(parts[2]),
    dir,
    useDraft: params.get('draft') === '1',
  };
}

// The interior editor starts an isolated test expedition, never the player's save.
function isCellaPlaytest():boolean{
 return !PUBLIC_EDITION&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('cellaTest')==='1'&&readPlaytestParams()?.floor===-1;
}
function readStartMode(): 'monastery' | 'autostart' | 'title' | 'cave-dev' {
  if (typeof window === 'undefined' || ADMIN) return 'title';
  const params = new URLSearchParams(window.location.search);
  if(import.meta.env.DEV&&(params.get('caveDev')==='1'||params.get('muscaDev')==='1'||params.get('araneaDev')==='1'))return 'cave-dev';
  if (params.get('monastery') === '1' && floorOpen(MONASTERY_FLOOR)) return 'monastery';
  if (params.get('autostart') === '1') return 'autostart';
  return 'title';
}

/** An expedition sent by Scriptorium: one ticket, one map, one end. */
const linked = readLinkedExpedition();
/** Just gone into the Admin Cella or back out of it: the saved game goes on without the intro screen.
 * No sound is started here, a browser allows it only after a touch. */
const straight = !linked && takeStraight() ? loadExpeditionState() : null;

export default function App() {
  useEffect(() => (linked ? startResultHandover(linked.launch.ticketId) : undefined), []);
  // Reopened after its end: nothing to play any more, the result only waits to be taken over
  const [over] = useState(() => linked !== null && listExpeditionResults().some((r) => r.expeditionId === linked.launch.ticketId));
  if (!over) return <Game />;
  return (
    <div className="flex h-dvh items-center justify-center bg-[#0c0906] p-6 text-center text-sm text-[#cfc1a8]">
      Výprava skončila. Výsledek přebírá Scriptorium.
    </div>
  );
}

function Game() {
  const liveAtmosphere = useOlomoucAtmosphere();
  // The Admin Cella may try another hour, weather and season (ZKOUSENI.md); everywhere else the sky is the one outside
  const [trial,setTrial]=useState<Trial>(()=>ADMIN?readTrial():NO_TRIAL);
  const atmosphere=useMemo(()=>ADMIN?triedAtmosphere(liveAtmosphere,trial):liveAtmosphere,[liveAtmosphere,trial]);
  const [seed, setSeed] = useState<number>(linked?.seed ?? straight?.seed ?? 1465);
  const [game, setGame] = useState<GameState>(() => moveIn((() => {
    if (linked) {
      const saved = loadExpeditionState();
      if (saved?.expeditionId === linked.launch.ticketId) return saved;
      return awaitWorld(applyLinkedLaunch(createInitialGameState(linked.seed, true, linked.mercenary), linked.launch));
    }
    if (straight) {
      const saved = ADMIN ? intoPocket(straight) : straight;
      countSpoils(saved);
      saved.expeditionId ??= newExpeditionId();
      return saved;
    }
    const playtest = readPlaytestParams();
    if (playtest) {
      const draftPack = playtest.useDraft && !isCellaPlaytest() ? readEditorDraftStaticPack() : null;
      if (playtest.useDraft && !isCellaPlaytest()) setPrecinctEdits(readPrecinctDraft(SHIPPED_EDITS)); // before any map is built
      const s = createInitialGameState(1465, true);
      if (draftPack) {
        s.floors = createInitialFloors(1465, draftPack);
        s.enemies = createInitialEnemies(draftPack);
        s.containers = createInitialContainers(draftPack);
        s.crates = createInitialCrates(draftPack);
      }
      if(isCellaPlaytest()){const layout=readCellaPlaytest();if(layout)applyCellaLayout(s.floors[-1],layout);}
      // The editor knows the scrub as floor 0; in the game it is a part of the big outdoor map
      if (playtest.floor === 0) Object.assign(playtest, fromScrub(playtest.x, playtest.y), { floor: PRECINCT });
      if (playtest.floor === PALUS || playtest.floor === PALUS_TUNNEL) installPalus(s);
      if (playtest.floor === SILVA_WEST || playtest.floor === SILVA_CAVE) installSilva(s);
      if (playtest.floor === GALLERY) installGallery(s);
      if (playtest.floor === UNDERCROFT) { installGallery(s); installUndercroft(s); }
      const targetFloor = s.floors[playtest.floor] ? playtest.floor : 1;
      const targetMap = s.floors[targetFloor];
      s.floor = targetFloor;
      s.x = Math.max(0, Math.min(targetMap.width - 1, playtest.x));
      s.y = Math.max(0, Math.min(targetMap.height - 1, playtest.y));
      s.dir = playtest.dir;
      s.expeditionStarted = true;
      s.expeditionId = newExpeditionId();
      reveal(s, s.floor, s.x, s.y);
      return s;
    }
    const startMode = readStartMode();
    if(startMode==='cave-dev'){
      if(new URLSearchParams(window.location.search).get('araneaDev')==='1'){
        // A separate QA run, never saved: the second degree of Aranea and a target for the web.
        const s=createInitialGameState(1465,true);s.floor=-1;s.x=30;s.y=4;s.dir=1;s.calm=100;s.aranea=2;installAraneaDummy(s);
        s.expeditionStarted=true;reveal(s,-1,30,4);return s;
      }
      if(new URLSearchParams(window.location.search).get('muscaDev')==='1'){
        const s=createInitialGameState(1465,true);s.floor=2;s.x=3;s.y=1;s.dir=1;s.calm=100;
        // A separate QA run, never written into the player's saved expedition.
        reveal(s,2,3,1);return s;
      }
      const s=createInitialGameState(1465,true);s.floor=2;s.x=6;s.y=7;s.dir=2;s.bag.iron_pickaxe=1;s.enemies.filter(e=>e.guardsObjective).forEach(e=>e.defeated=true);
      return s;
    }
    if(startMode==='monastery')return {...awaitWorld(createMonasteryVisit(1465)),expeditionId:newExpeditionId()};
    return {...awaitWorld(createInitialGameState(1465,startMode==='autostart')),...(startMode==='autostart'?{expeditionId:newExpeditionId()}: {})};
  })()));
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(readAudioSettings);
  const [controlSettings, setControlSettings] = useState<ControlSettings>(()=>readStartMode()==='cave-dev'&&new URLSearchParams(window.location.search).get('muscaDev')==='1'?{...readControlSettings(),cameraMode:'free3d',combatMode:'realtime3d'}:readControlSettings());
  const [audioActive, setAudioActive] = useState(false);
  const muted = audioSettings.muted;
  const settingsRef=useRef(audioSettings);
  const controlSettingsRef = useRef(controlSettings);
  controlSettingsRef.current = controlSettings;
  // The chosen look hangs on <html>, so it also reaches overlays; ui-skins.css does the rest.
  useEffect(() => {
    const root = document.documentElement;
    if (controlSettings.uiSkin === 'classic') delete root.dataset.uiSkin;
    else root.dataset.uiSkin = controlSettings.uiSkin;
  }, [controlSettings.uiSkin]);

  // Spell & environmental mood layer on <html> so active formulae and hazards subtly transform the UI.
  useEffect(() => {
    const root = document.documentElement;
    if (game.mode !== 'playing') {
      delete root.dataset.uiSpell;
      delete root.dataset.uiHazard;
      return;
    }
    const mood = computeUiMood(game);
    if (mood.primarySpell) root.dataset.uiSpell = mood.primarySpell;
    else delete root.dataset.uiSpell;
    if (mood.hazard) root.dataset.uiHazard = mood.hazard;
    else delete root.dataset.uiHazard;
    if (controlSettings.cameraMode === 'grid') {
      const shown = parseFloat(root.style.getPropertyValue('--ui-heading-deg'));
      root.style.setProperty('--ui-heading-deg', `${unwrapHeadingDeg(shown, dirToHeadingDeg(game.dir))}deg`);
    }
  }, [game, controlSettings.cameraMode]);
  const [saveWarning,setSaveWarning]=useState<string|null>(null);
  const [leavingAt,setLeavingAt]=useState<number|null>(null);
  const [catInfo,setCatInfo]=useState(false);
  /** The scene of a scroll read by the fire: the level it opened. */
  const [vigil,setVigil]=useState<CatLevel|null>(null);
  const [book, setBook] = useState<{ tab: BookTab; member: MemberId } | null>(null);
  /** The page the Journal was last open on; the button brings it back there. */
  const lastPage=useRef<BookTab>('quests');
  useEffect(()=>{if(book)lastPage.current=book.tab;},[book]);
  const [presentation, setPresentation] = useState<PresentationEvent|null>(null);
  /** The latest blow taken, shown for a moment. */
  const [blow, setBlow] = useState<HurtMoment|null>(null);
  const blows = useRef(0);
  useEffect(()=>{
    if(!blow)return;
    // A reason to read stays longer than a blow that was seen
    const timeout=window.setTimeout(()=>setBlow(current=>current?.id===blow.id?null:current),blow.wear?4500:2200);
    return ()=>window.clearTimeout(timeout);
  },[blow]);
  const previousVisualState = useRef(game);
  useEffect(() => {
    const before = previousVisualState.current;
    previousVisualState.current = game;
    if (game.mode !== 'playing' || before.mode !== 'playing' || game.nextLogId < before.nextLogId || game.seed !== before.seed) {
      setPresentation(null);setBlow(null);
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

  const chunkReadyRef=useRef<(x:number,y:number)=>boolean>(()=>false);
  const padRef=useRef<((move:PadMove)=>boolean)|null>(null);
  /** The seats sat down on; a matter of the view alone, nothing of it is saved. */
  const [seated,setSeated]=useState<Seat[]|null>(null);
  const seatedRef=useRef(seated);
  seatedRef.current=seated;
  // which of them the body took: only the armchair at the table looks into the model of the abbey
  const [takenSeat,setTakenSeat]=useState<Seat|null>(null);
  const takenSeatRef=useRef<Seat|null>(null);
  const takeSeat=useCallback((seat:Seat|null)=>{takenSeatRef.current=seat;setTakenSeat(seat);},[]);
  const standUp=useCallback(()=>{seatedRef.current=null;setSeated(null);takeSeat(null);},[takeSeat]);
  const sitDown=useCallback(()=>{
    const seats=seatsInReach(stateRef.current);
    if(!seats.length)return;
    void audioRef.current?.unlock();
    seatedRef.current=seats;setSeated(seats);
  },[]);
  // The model of the abbey over the room (docs/MODEL-KLASTERA.md); a matter of the view alone
  const [abbeyOpen,setAbbeyOpen]=useState(false);
  const abbeyRef=useRef(abbeyOpen);
  abbeyRef.current=abbeyOpen;
  const closeAbbey=useCallback(()=>{abbeyRef.current=false;setAbbeyOpen(false);},[]);
  const openAbbey=useCallback(()=>{
    if(!atAbbeyTable(stateRef.current))return;
    void audioRef.current?.unlock();
    audioRef.current?.emit([{id:'modelLid',gain:.8,near:true}]);
    abbeyRef.current=true;setAbbeyOpen(true);
  },[]);
  const flyToRef=useRef<((at:FlyPerch)=>string|null)|null>(null);
  const [flyAsk,setFlyAsk]=useState<{at:FlyPerch;name:string}|null>(null);
  const askFly=useCallback((at:FlyPerch,name:string)=>{closeAbbey();standUp();setFlyAsk({at,name});},[closeAbbey,standUp]);
  // after the window is gone and the chair left, the view flies the author's fly there
  useEffect(()=>{
    if(!flyAsk)return;
    setFlyAsk(null);
    const why=flyToRef.current?flyToRef.current(flyAsk.at):'Muška teď vzlétnout nemůže';
    animRef.current.floatingText={text:why??'Nad klášterem: '+flyAsk.name,tone:why?'miss':'heal',life:2};
  },[flyAsk]);
  // The Admin Cella's panel puts the author into a body, once the panel is gone (docs/VTELENI.md)
  const embodyRef=useRef<((body:AdminBody)=>string|null)|null>(null);
  const [bodyAsk,setBodyAsk]=useState<AdminBody|null>(null);
  useEffect(()=>{
    if(!bodyAsk)return;
    setBodyAsk(null);
    const why=embodyRef.current?embodyRef.current(bodyAsk):'Vtělení teď nejde';
    if(why)animRef.current.floatingText={text:why,tone:'miss',life:2};
  },[bodyAsk]);
  const actorIdsRef=useRef<ReadonlySet<string>>(new Set());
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

  useEffect(()=>{
    if(readStartMode()!=='cave-dev')return;
    const w=window as Window & {__subterraDev?:unknown};
    w.__subterraDev={getState:()=>structuredClone(stateRef.current),stage:(x:number,y:number,dir:0|1|2|3)=>{
      const s=structuredClone(stateRef.current);s.floor=3;s.world.breached=true;s.x=x;s.y=y;s.dir=dir;s.activeEnemyId=null;s.mode='playing';s.torchFuel=100;delete s.torchReserve;
      s.enemies=s.enemies.filter(e=>e.floor!==3);syncWorldEnemies(s);reveal(s,x,y,1);const next=reconcileFriendlyCat(s,stateRef.current);stateRef.current=next;setGame(next);
    }};
    return ()=>{delete w.__subterraDev;};
  },[]);
  const audioRef = useRef<DungeonAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new DungeonAudio(audioSettings);
  }

  // Sync game state machine to document.body.dataset.state & auto-save active expeditions
  useEffect(() => {
    document.body.dataset.state = game.mode;
    // what the public game or the admin preview hides is a look, not a change: the saved game has everything in its place
    if(!isCellaPlaytest()&&readStartMode()!=='cave-dev')setSaveWarning(saveExpeditionState(showCella(game,[]))?null:getSaveIssue());
  }, [game]);

  // whatever takes the party elsewhere, into a fight or out of the game gets one to his feet, and so does a wound
  useEffect(()=>{standUp();},[game.floor,game.x,game.y,game.mode,game.activeEnemyId,game.expeditionId,standUp]);
  // neither does the window with the model stay behind when the room is left, the game paused or another opened
  useEffect(()=>{closeAbbey();},[game.floor,game.x,game.y,game.mode,game.activeEnemyId,game.expeditionId,closeAbbey]);
  const life=game.party.player.hp+game.party.havel.hp,lifeRef=useRef(life);
  useEffect(()=>{if(life<lifeRef.current)standUp();lifeRef.current=life;},[life,standUp]);

  // The committed state is the sole source of physical audio events.
  useEffect(()=>audioRef.current?.syncScene(game),[game]);
  useEffect(()=>{audioRef.current?.setSettings(audioSettings);saveAudioSettings(audioSettings);},[audioSettings]);
  useEffect(()=>{
    const visibility=()=>audioRef.current?.setHidden(document.hidden);
    visibility();
    document.addEventListener('visibilitychange',visibility);
    const debugWindow=window as Window & {__subterraneumAudioDiagnostics?:()=>unknown};
    if(new URLSearchParams(location.search).get('audioDebug')==='1'){
      debugWindow.__subterraneumAudioDiagnostics=()=>({...audioRef.current?.diagnostics(),actor3dIds:[...actorIdsRef.current]});
    }
    return ()=>{
      document.removeEventListener('visibilitychange',visibility);
      delete debugWindow.__subterraneumAudioDiagnostics;
      audioRef.current?.dispose();
    };
  },[]);

  /** Words said aloud by the last action, for the scroll in the picture. */
  const [heard,setHeard]=useState<HeardSpeech|null>(null);
  const lastHeard=useRef(0);
  const commit=useCallback((before:GameState,next:GameState,action?:AudioAction)=>{
    if(next===before)return;
    next=holdAdmin(before,holdBack(before,next));
    // whatever called `speak` has its words hung in the picture; read before the state is copied below
    const words=speechOf(next);
    if(words)setHeard({...words,id:++lastHeard.current,at:performance.now()});
    // Whatever just happened may have moved a quest on.
    next=noteJournal(witnessCat(moveIn(reconcileFriendlyCat(advanceQuests(next),before)),before));
    // The chest of the Cella holds a fresh vial once a day, when somebody looks into it
    next=stockDailyTonic(next);
    markHurtLogs(before,next);
    if(next.mode==='gameover'&&before.mode!=='gameover'&&!isCellaPlaytest()&&readStartMode()!=='cave-dev')rememberHome(next);
    // Persist the terminal receipt before displaying a result (not only in a React effect).
    if(next.mode==='gameover'&&!isCellaPlaytest()&&readStartMode()!=='cave-dev'&&!saveExpeditionState(next))setSaveWarning(getSaveIssue());
    const enemyAttack=combatSoundTrace(next).enemyAttack;
    if(enemyAttack&&modelAudible(actorIdsRef.current,enemyAttack.enemy.id)&&action?.kind!=='realtime_combat'){
      const delay=enemyAttack.opportunity ? .04 : action?.kind==='combat' ? (action.action==='player_tactic'&&enemyAttack.enemy.sprite==='smuggler'?1.05:.39) :
        action?.kind==='move'&&action.moved ? .37 : action?.kind==='interact' ? .44 : .28;
      animRef.current.actorAttack={enemyId:enemyAttack.enemy.id,logId:next.nextLogId,delay:delay+modelApproachDelay(before,next,enemyAttack.enemy.id,actorIdsRef.current)};
    }
    // Every loss of health is shown, whatever caused it. With turns it waits for the blow to be seen landing.
    const hurts=before.mode==='playing'?partyHurts(before,next):[];
    if(hurts.length){
      const worst=hurts.find(h=>h.member==='player')??hurts[0];
      const foe=enemyAttack?.hit?next.enemies.find(e=>e.id===enemyAttack.enemy.id):undefined;
      const by=foe?.name??(next.relief==='pit'&&!before.relief?'Pád do propasti':getTile(next,next.x,next.y)?.kind==='gas'?'Důlní zátuch':undefined);
      const wait=!enemyAttack?0:action?.kind==='realtime_combat' ? .2 :
        (enemyAttack.opportunity ? .285 : .635)+modelApproachDelay(before,next,enemyAttack.enemy.id,actorIdsRef.current);
      const shown:HurtMoment={...worst,by,guarded:enemyAttack?.guarded,wear:foe?undefined:wearCause(before,next),id:++blows.current};
      window.setTimeout(()=>{
        const now=stateRef.current;
        if(now.seed===next.seed&&now.expeditionId===next.expeditionId&&now.mode==='playing')setBlow(shown);
      },wait*1000);
    }
    stateRef.current=next;
    audioRef.current?.syncScene(next);
    if(action)audioRef.current?.emit(deriveAudioCues(before,next,action,actorIdsRef.current),next.mode==='gameover');
    else audioRef.current?.emit(deriveEnemyRetreatCues(before,next),next.mode==='gameover');
    setGame(next);
  },[]);
  // The ponds fill and run dry in their own time, not in steps
  const waterRuns=game.mode==='playing'&&!!game.ponds&&stepPonds(game.ponds,.5)!==game.ponds;
  useEffect(()=>{
    if(!waterRuns)return;
    const timer=window.setInterval(()=>{const prev=stateRef.current,next=tickPonds(prev,.5);if(next!==prev)commit(prev,next);},500);
    return ()=>window.clearInterval(timer);
  },[waterRuns,commit]);
  // A winter frost covers the full ponds; the engine reads neither the calendar nor the thermometer itself
  const season=seasonOf(olomoucClock(skyDay(atmosphere,new Date(),window.location.search)).month);
  // The fallback weather is a guess from the month and the hour: the ponds wait for a measured temperature
  const frost=pondsFreeze(season==='winter',atmosphere.source==='fallback'?null:atmosphere.temperatureC,game.frost??true);
  useEffect(()=>{
    const prev=stateRef.current,next=setFrost(prev,frost);
    if(next!==prev)commit(prev,next);
  },[frost,game.mode,game.frost,commit]);
  // Nor the weather: it only hands both on, and they lean on what the next world behind the Průlom is like
  const omen=React.useMemo(()=>({weather:atmosphere.weather,season}),[atmosphere.weather,season]);
  useEffect(()=>{
    if(game.mode!=='playing'||game.omen?.weather===omen.weather&&game.omen?.season===omen.season)return;
    const prev=stateRef.current;commit(prev,{...prev,omen});
  },[omen,game.mode,game.omen,commit]);
  const unlockAudio=useCallback(()=>{
    void audioRef.current?.unlock().then((ok)=>setAudioActive(ok&&!settingsRef.current.muted));
  },[]);
  useEffect(()=>{
    if(game.mode!=='title'||muted)return;
    const ua=(navigator as Navigator & {userActivation?:{hasBeenActive?:boolean}}).userActivation;
    if(ua?.hasBeenActive)void audioRef.current?.unlock().then((ok)=>{if(ok&&!settingsRef.current.muted)setAudioActive(true);});
  },[game.mode,muted]);
  const changeAudioSettings=useCallback((settings:AudioSettings)=>{
    settingsRef.current=settings;
    audioRef.current?.setSettings(settings);
    setAudioSettings(settings);
    if(settings.muted)setAudioActive(false);
    else void audioRef.current?.unlock().then((ok)=>setAudioActive(ok&&!settingsRef.current.muted));
  },[]);
  const changeControlSettings = useCallback((settings: ControlSettings) => {
    const normalized: ControlSettings =
      settings.combatMode === 'realtime3d' ? { ...settings, cameraMode: 'free3d' } : settings;
    controlSettingsRef.current = normalized;
    setControlSettings(normalized);
    saveControlSettings(normalized);
    // Switching from turn-based combat into real-time 3D mid-fight cleanly releases the 1v1 lock
    if (normalized.combatMode === 'realtime3d' && stateRef.current.activeEnemyId) {
      const before = stateRef.current;
      commit(before, {
        ...before,
        activeEnemyId: null,
        initiative: null,
        actedThisRound: { player: false, havel: false },
      });
    }
  }, [commit]);
  const toggleCameraMode = useCallback(() => {
    const cur = controlSettingsRef.current;
    if (cur.combatMode === 'realtime3d') {
      changeControlSettings({ ...cur, combatMode: 'turn_based', cameraMode: 'grid' });
    } else {
      changeControlSettings({ ...cur, combatMode: 'realtime3d', cameraMode: 'free3d' });
    }
  }, [changeControlSettings]);
  const toggleHudLayout = useCallback(() => {
    const cur = controlSettingsRef.current;
    changeControlSettings({
      ...cur,
      hudLayout: cur.hudLayout === 'compact' ? 'classic' : 'compact',
    });
  }, [changeControlSettings]);
  const toggleHudDock = useCallback(() => {
    const cur = controlSettingsRef.current;
    changeControlSettings({
      ...cur,
      hudDockCollapsed: !cur.hudDockCollapsed,
    });
  }, [changeControlSettings]);
  const toggleHudSection = useCallback((section: HudSectionId) => {
    const cur = controlSettingsRef.current;
    changeControlSettings({
      ...cur,
      hudSections: {
        ...cur.hudSections,
        [section]: !cur.hudSections[section],
      },
    });
  }, [changeControlSettings]);
  const setWeaponsAway = useCallback((weaponsAway: boolean) => {
    const cur = controlSettingsRef.current;
    if (cur.weaponsAway !== weaponsAway) changeControlSettings({ ...cur, weaponsAway });
  }, [changeControlSettings]);
  const cycleTorchView = useCallback(() => {
    const cur = controlSettingsRef.current;
    changeControlSettings({ ...cur, torchView: nextTorchView(cur.torchView) });
  }, [changeControlSettings]);
  const handleTitleAtmosphere = useCallback((rain: number, wind: number) => {
    audioRef.current?.setTitleWeather(rain, wind);
  }, []);
  const handleTitleLightning = useCallback(() => {
    audioRef.current?.triggerTitleThunder(1.4 + Math.random() * 1.15);
  }, []);
  const startGame = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    void audioRef.current?.unlock();
    const before=stateRef.current;
    commit(before,{...before,mode:'playing',expeditionId:before.expeditionId??newExpeditionId()});
  },[commit]);

  const resume = useCallback((loaded: GameState) => {
    const saved = moveIn(ADMIN ? intoPocket(loaded) : intoOpen(loaded));
    countSpoils(saved);
    (document.activeElement as HTMLElement | null)?.blur();
    void audioRef.current?.unlock();
    audioRef.current?.resetScene(saved);
    saved.expeditionId??=newExpeditionId();
    stateRef.current = saved;
    setSeed(saved.seed);
    setGame(saved);
    setPresentation(null);setCatInfo(false);
  }, []);
  const continueRun = useCallback(() => {
    const loaded = loadExpeditionState();
    if (loaded) resume(loaded);
  }, [resume]);
  // Into the Admin Cella and back: the page starts anew, because the keys of the saved game are fixed when it loads
  const enterAdmin = useCallback(() => {
    const now = stateRef.current;
    if (now.mode === 'playing' && !saveExpeditionState(now)) { setSaveWarning(getSaveIssue()); return; }
    if (openPocket(now.mode === 'playing' ? now : loadExpeditionState())) window.location.reload();
    else setSaveWarning('Admin Cellu se nepodařilo otevřít: v prohlížeči teď nejde nic uložit.');
  }, []);
  const leaveAdmin = useCallback(() => {
    closePocket();
    window.location.reload();
  }, []);
  // The list of what the Cella has, and the look at it as the public will have it; only in the Admin Cella (CELLA-FUNKCE.md)
  const [cellaPick,setCellaPick]=useState<CellaFeatureId[]>(()=>ADMIN?readCellaPick():[]);
  const [cellaPreview,setCellaPreview]=useState(false),[cellaListOpen,setCellaListOpen]=useState(false),[cellaNote,setCellaNote]=useState<string|null>(null);
  const cellaListRef=useRef(cellaListOpen);
  cellaListRef.current=cellaListOpen;
  const [modelOn,setModelOn]=useState(()=>ADMIN?readModelOn():true);
  const cellaHidden=useMemo<readonly CellaFeatureId[]>(()=>PUBLIC_EDITION?PUBLIC_HIDDEN:cellaPreview?hiddenBy(cellaPick):modelOn?[]:['model'],[cellaPreview,cellaPick,modelOn]);
  const pickModel=useCallback((on:boolean)=>{standUp();setModelOn(on);writeModelOn(on);},[standUp]);
  // Whatever state arrives, the public game or the preview is laid over it again; a save never keeps it
  useEffect(()=>{
    const now=stateRef.current;
    if(!(ADMIN||PUBLIC_EDITION)||now.mode!=='playing')return;
    const next=showCella(now,cellaHidden);
    if(next!==now){stateRef.current=next;setGame(next);}
  },[game,cellaHidden]);
  const pickCella=useCallback((shown:CellaFeatureId[])=>{standUp();setCellaPick(shown);writeCellaPick(shown);},[standUp]);
  const previewCella=useCallback((on:boolean)=>{standUp();setCellaPreview(on);},[standUp]);
  // The Admin Cella's trials: sky, things, body and the frame meter
  const [trialOpen,setTrialOpen]=useState(false),[trialNote,setTrialNote]=useState<string|null>(null);
  const trialRef=useRef(trialOpen);
  trialRef.current=trialOpen;
  const meterRef=useRef<HTMLPreElement>(null);
  const tryOut=useCallback((next:Trial)=>{setTrial(next);writeTrial(next);},[]);
  const tryKit=useCallback((what:KitAct)=>{
    const prev=stateRef.current,done=adminKit(prev,what);
    setTrialNote(done.note);commit(prev,done.state);
  },[commit]);
  const openTrial=useCallback(()=>{
    setTrialNote(null);setCellaListOpen(false);setTrialOpen(open=>!open);
    setGame(p=>p.activeInscription?{...p,activeInscription:null}:p);
  },[]);
  const openCellaList=useCallback(()=>{
    standUp();setCellaNote(null);setTrialOpen(false);setCellaListOpen(true);setCellaPreview(true);
    setGame(p=>p.activeInscription?{...p,activeInscription:null}:p);
  },[standUp]);
  const cellaDoor=useCallback(()=>{standUp();const prev=stateRef.current;commit(prev,atDoor(prev));},[commit,standUp]);
  const cellaReset=useCallback(()=>{
    const prev=stateRef.current,next=resetCellaProgress(prev);
    commit(prev,next);setCellaNote(next===prev?'Teď to nejde.':'Spisy i zakázky jsou od začátku.');
  },[commit]);
  const cellaRecopy=useCallback(()=>{
    const taken=recopyPocket();
    if(!taken.state){setCellaNote(taken.why);return;}
    setCellaPreview(false);resume(taken.state);setCellaNote('Admin hra je nová kopie tvé hry. Náhled je vypnutý.');
  },[resume]);
  /** The way in from the desk: not for the public edition, a game of Scriptorium or a test run. */
  const adminOffered = !PUBLIC_EDITION && !linked && !framed() && !isCellaPlaytest() && readStartMode() !== 'cave-dev';
  // The same saved game, another world behind the Průlom
  const enterWorld = useCallback((to: string) => {
    const loaded = loadExpeditionState();
    if (loaded) resume(travel({...loaded, omen}, to));
  }, [resume, omen]);
  const [, redrawWorlds] = useState(0);
  const keepWorld = useCallback((id: string, on: boolean) => {
    const loaded = loadExpeditionState();
    if (!loaded) return;
    setSaveWarning(saveExpeditionState(holdWorld(loaded, id, on)) ? null : getSaveIssue());
    redrawWorlds((n) => n + 1);
  }, []);

  const startMonastery = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    const fresh = moveIn({...awaitWorld(createMonasteryVisit(seed)),expeditionId:newExpeditionId()});
    void audioRef.current?.unlock();
    audioRef.current?.resetScene(fresh);
    stateRef.current = fresh;
    setGame(fresh);
    setPresentation(null);setCatInfo(false);
  }, [seed]);

  const restartRun = useCallback((nextSeed?: number) => {
    (document.activeElement as HTMLElement | null)?.blur();
    const s = nextSeed ?? seed;
    setSeed(s);
    const fresh = moveIn({...awaitWorld(createInitialGameState(s, true)),expeditionId:newExpeditionId()});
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
    commit(stateRef.current,awaitWorld(createInitialGameState(nextSeed, false)));
  }, [commit]);

  // The pace the party keeps. A held Shift runs, two taps of it start and end creeping.
  const [pace,setPace]=useState<Gait>(game.gait==='sneak'?'sneak':'walk');
  const paceRef=useRef(pace);paceRef.current=pace;
  const shiftRef=useRef<ShiftKey>(SHIFT_UP);
  const pickPace=useCallback((next:Gait)=>{
    paceRef.current=next;setPace(next);
    // the noise shown in the panel and the save go with the choice at once
    setGame(p=>p.gait===next||p.mode!=='playing'?p:{...p,gait:next});
  },[]);
  useEffect(()=>{
    const next:Gait=stateRef.current.gait==='sneak'?'sneak':'walk';
    paceRef.current=next;setPace(next);
  },[game.expeditionId,game.seed]);
  const paceNow=useCallback(():Gait=>{
    if(!shiftRuns(shiftRef.current,paceRef.current==='sneak',performance.now()))return paceRef.current;
    // holding Shift while creeping stands the party up
    if(paceRef.current==='sneak'){paceRef.current='walk';setPace('walk');}
    return 'run';
  },[]);
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{
      if(e.key!=='Shift'||e.ctrlKey||e.metaKey||e.altKey||stateRef.current.mode!=='playing')return;
      if(e.target instanceof HTMLElement&&e.target.closest('input, textarea, select'))return;
      const {key,toggle}=shiftDown(shiftRef.current,performance.now());
      shiftRef.current=key;
      if(toggle)pickPace(paceRef.current==='sneak'?'walk':'sneak');
    };
    const up=(e:KeyboardEvent)=>{if(e.key==='Shift')shiftRef.current=shiftUp(shiftRef.current,performance.now());};
    const clear=()=>{shiftRef.current=SHIFT_UP;};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);};
  },[pickPace]);

  const handleTurn = useCallback((delta: -1 | 1) => {
    void audioRef.current?.unlock();
    if(padRef.current?.(delta>0?'turn_right':'turn_left'))return;
    const prev=stateRef.current;
    const next = turnParty(prev, delta);
    if (next !== prev) {
      animRef.current.turnPulse = delta > 0 ? 1 : -1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;animRef.current.impact=null;animRef.current.dice=null;animRef.current.hitStop=0;
    }
    commit(prev,next,{kind:'turn'});
  },[commit]);

  /** Timed presentation of the actual resolved events. This never delays the
   * engine or the committed save. Discard delayed effects across floor/run changes. */
  const playFx = useCallback((before:GameState,after:GameState,action?:CombatActionId)=>{
    const attacker=combatSoundTrace(after).enemyAttack?.enemy.id;
    const approach=attacker?modelApproachDelay(before,after,attacker,actorIdsRef.current):0;
    // In real time the simulation reports a strike when it lands: show it at once, wherever one has stepped meanwhile.
    const landed=!action&&attacker!==undefined&&controlSettingsRef.current.combatMode==='realtime3d';
    for(const moment of combatVisualMoments(before,after,action)){
      window.setTimeout(()=>{
        const current=stateRef.current;
        if(current.seed!==after.seed||current.expeditionId!==after.expeditionId||current.floor!==after.floor||(!landed&&(current.x!==after.x||current.y!==after.y))||(current.activeEnemyId&&current.activeEnemyId!==after.activeEnemyId)||(current.mode!=='playing'&&current.mode!=='gameover')||current.nextLogId<after.nextLogId)return;
        const anim=animRef.current,fx=moment.fx;
        if(fx){anim.shake=Math.max(anim.shake,fx.shake);if(fx.hitFlash)anim.hitFlash=1;
          // the number of a wound is shown large by the hurt overlay
          if(fx.target==='enemy'||!/^-\d+ HP/.test(fx.text))anim.floatingText={text:fx.text,tone:fx.tone,life:1};}
        if(moment.impact){anim.impact={...moment.impact};if(moment.impact.target==='enemy'&&moment.impact.kind!=='smoke')anim.hitFlash=Math.max(anim.hitFlash,.75);}
        if(moment.dice)anim.dice={...moment.dice};
        if(moment.hitStop)anim.hitStop=moment.hitStop;
      },(landed?Math.min(moment.delay,.2):moment.delay+(moment.delay>=.28?approach:0))*1000);
    }
  }, []);

  const handleMove = useCallback((kind: 'forward' | 'backward' | 'strafe_left' | 'strafe_right') => {
    void audioRef.current?.unlock();
    if(seatedRef.current){standUp();return;}
    if(padRef.current?.(kind))return;
    const prev=stateRef.current;
    const res = moveParty({...prev,gait:paceNow()},kind,undefined,chunkReadyRef.current,controlSettingsRef.current.combatMode==='realtime3d');
    if (res.moved) {
      if(prev.floor!==res.state.floor){animRef.current.breach=null;animRef.current.turnPulse=0;}
      animRef.current.stepPulse = 1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;animRef.current.impact=null;animRef.current.dice=null;animRef.current.hitStop=0;
    } else if (res.bumpReason === 'combat_start') {
      animRef.current.shake = 6;
    } else if (res.bumpReason) {
      animRef.current.shake = 3;
    }
    playFx(prev, res.state);
    commit(prev,res.state,{kind:'move',moved:res.moved,bumpReason:res.bumpReason});
  },[commit,playFx,paceNow]);

  const jumpRef=useRef<(()=>boolean)|null>(null);
  /** The swing of a hand-thrown stone: the view flies it, the game only takes it from the bag. */
  const throwRef=useRef<ThrowControls|null>(null);
  const handleJumpStart=useCallback(()=>{
    void audioRef.current?.unlock();
    audioRef.current?.emit([{id:footstep(stateRef.current),gain:.55,near:true}]);
  },[]);
  const handleLand=useCallback(()=>{
    const id=footstep(stateRef.current);
    audioRef.current?.emit([{id,gain:1.35,pan:-.18,near:true},{id,gain:1.15,pan:.18,delay:.06,near:true},{id:'bump',gain:.4,delay:.03,near:true}]);
  },[]);
  /** Under the surface and back again. */
  const handleDive=useCallback(()=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current,next=toggleDive(prev);
    if(next===prev)return;
    commit(prev,next);
    audioRef.current?.emit([{id:'stepWater',gain:1.3,near:true}]);
  },[commit]);
  // Breath runs out by the clock, not by steps; a book, a dialog or the pause stops it
  const holdingBreath=game.mode==='playing'&&!!game.dive&&!book&&!catInfo&&!vigil&&!game.activeContainerId&&!game.activeInscription;
  useEffect(()=>{
    if(!holdingBreath)return;
    let last=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now(),dt=Math.min(1,(now-last)/1000);last=now;
      if(document.hidden)return;
      const prev=stateRef.current,next=tickDive(prev,dt);
      if(next===prev)return;
      if(next.dive){stateRef.current=next;setGame(next);}
      else{commit(prev,next);audioRef.current?.emit([{id:'stepWater',gain:1.2,near:true}]);}
    },500);
    return ()=>window.clearInterval(timer);
  },[holdingBreath,commit]);
  /** The leap off the overhang, asked for by the jump key or button at its edge. */
  const handleRelief=useCallback(()=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current,next=takeRelief(prev);
    if(next!==prev)commit(prev,next,{kind:'interact',result:'none'});
  },[commit]);
  /** The bottom of the pit reached through the air, in the free view. */
  const handlePitFall=useCallback((jumped:boolean)=>{
    const prev=stateRef.current,res=fallIntoPit(prev,jumped);
    if(res.state===prev)return null;
    commit(prev,res.state,{kind:'interact',result:'none'});
    animRef.current.shake=Math.max(animRef.current.shake,res.saved?5:10);
    if(res.damage>0)animRef.current.hitFlash=1;
    audioRef.current?.emit([{id:'fall',gain:res.saved?1.1:1.5,near:true},{id:'bump',gain:.7,delay:.02,near:true}],res.state.mode==='gameover');
    return res;
  },[commit]);
  /** A jump asked for by a button or, on the grid, by Space in front of a crack. In deep water it is the dive. */
  const handleJump=useCallback(()=>{
    void audioRef.current?.unlock();
    if(swimming(stateRef.current)){handleDive();return;}
    if(seatedRef.current){standUp();return;}
    const cfg=controlSettingsRef.current;
    if(cfg.combatMode==='realtime3d'||cfg.cameraMode==='free3d'){jumpRef.current?.();return;}
    const prev=stateRef.current;
    if(reliefAction(prev)==='jump'){handleRelief();return;}
    if(!crackAhead(prev))return;
    const res=moveParty({...prev,gait:'walk'},'forward',undefined,chunkReadyRef.current,false,true);
    if(res.moved){animRef.current.stepPulse=1;handleLand();}
    playFx(prev,res.state);
    commit(prev,res.state,{kind:'move',moved:res.moved,bumpReason:res.bumpReason,leap:true});
  },[commit,playFx,handleLand]);

  const handleFreeStepTile = useCallback(
    (dx: number, dy: number, leap = false) => {
      const prev = stateRef.current;
      const moveKind = deltaToMoveKind(prev.dir, dx, dy);
      if (!moveKind) return;
      void audioRef.current?.unlock();
      const isRt = controlSettingsRef.current.combatMode === 'realtime3d';
      // a square crossed by the free view's own legs
      const res = moveParty({ ...prev, gait: paceNow() }, moveKind, undefined, chunkReadyRef.current, isRt, leap, true);
      if (res.moved) {
        if (prev.floor !== res.state.floor) {
          animRef.current.breach = null;
          animRef.current.turnPulse = 0;
          animRef.current.floatingText = null;
          animRef.current.weaponSwing = null;
          animRef.current.impact = null;
          animRef.current.dice = null;
          animRef.current.hitStop = 0;
        } else if (!isRt) {
          animRef.current.floatingText = null;
          animRef.current.weaponSwing = null;
          animRef.current.impact = null;
          animRef.current.dice = null;
          animRef.current.hitStop = 0;
        }
        animRef.current.stepPulse = 0.5;
      } else if (res.bumpReason === 'combat_start') {
        animRef.current.shake = 6;
      }
      playFx(prev, res.state);
      commit(prev, res.state, { kind: 'move', moved: res.moved, bumpReason: res.bumpReason, leap });
    },
    [commit, playFx, paceNow]
  );

  const handleFreeStair = useCallback(
    (to: { floor: number; x: number; y: number }) => {
      const prev = stateRef.current;
      const next = takeStair(prev, to);
      if (next === prev) return;
      animRef.current.floatingText = null;
      commit(prev, next, { kind: 'move', moved: true });
    },
    [commit]
  );

  const handleFreeTower = useCallback(
    (to: TowerPlace) => {
      const prev = stateRef.current;
      const next = walkTower(prev, to);
      if (next === prev) return;
      commit(prev, next, { kind: 'move', moved: true });
    },
    [commit]
  );

  const handleRealtimePlayerSwing = useCallback(
    (
      style: RealtimeStrikeStyle,
      chargeRatio: number,
      targets: RealtimeMeleeTarget[],
      comboCount = 1
    ): RealtimeMeleeHitResult[] => {
      void audioRef.current?.unlock();
      const prev = stateRef.current;
      const res = resolveRealtimeMeleeStrike(prev, style, chargeRatio, targets, undefined, comboCount);
      const primaryEnemyId = targets[0]?.enemyId ?? null;
      if (res.state !== prev) {
        if (res.hits.some((h) => h.hit && (h.crit || h.interrupted || Boolean(h.comboLabel)))) {
          animRef.current.hitStop = 0.055;
        }
        playFx(prev, res.state, 'havel_strike');
        commit(prev, res.state, {
          kind: 'realtime_combat',
          sub: 'player_swing',
          enemyId: primaryEnemyId,
          result: res.sound,
        });
      } else {
        // Whiff in empty air still plays Havel's tactile weapon whoosh
        audioRef.current?.emit(
          deriveAudioCues(prev, { ...prev, nextLogId: prev.nextLogId + 1 }, {
            kind: 'realtime_combat',
            sub: 'player_swing',
            enemyId: null,
            result: 'miss',
          })
        );
      }
      return res.hits;
    },
    [commit, playFx]
  );

  const handleRealtimeEnemyStrike = useCallback(
    (enemyId: string, defense: { blocking: boolean; perfectParry: boolean; dodged: boolean }) => {
      void audioRef.current?.unlock();
      const prev = stateRef.current;
      const res = resolveRealtimeEnemyStrike(prev, enemyId, defense);
      if (res.state === prev) return res.outcome;
      if (res.outcome === 'parried') {
        animRef.current.hitStop = 0.07;
        animRef.current.shake = Math.max(animRef.current.shake, 5);
      }
      playFx(prev, res.state);
      commit(prev, res.state, {
        kind: 'realtime_combat',
        sub: 'enemy_strike',
        enemyId,
        result: res.outcome,
      });
      return res.outcome;
    },
    [commit, playFx]
  );

  const handleRealtimeScribeAction = useCallback(
    (action: RealtimeScribeActionId, targetEnemyId: string | null) => {
      void audioRef.current?.unlock();
      const prev = stateRef.current;
      const res = resolveRealtimeScribeAction(prev, action, targetEnemyId);
      if (!res.ok || res.state === prev) return { ok: false, interrupted: false };
      if (action === 'scribe_trip') {
        animRef.current.weaponSwing = { kind: 'staff', life: 1.0 };
      }
      playFx(prev, res.state, action);
      commit(prev, res.state, {
        kind: 'realtime_combat',
        sub: 'scribe_action',
        enemyId: targetEnemyId,
        result: res.sound,
        scribeAction: action,
      });
      return { ok: true, interrupted: res.interrupted };
    },
    [commit, playFx]
  );

  const scoutFromRef=useRef<{x:number;y:number}|null>(null);
  const handleCatPower=useCallback((order:CatOrder)=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current,next=resolveCatPower(prev,order);
    if(next===prev)return;
    if(order.id==='scout')scoutFromRef.current={x:prev.x,y:prev.y};
    if(order.id==='roar'||order.id==='giant')animRef.current.shake=Math.max(animRef.current.shake,order.id==='roar'?9:5);
    playFx(prev,next);commit(prev,next,{kind:'cat',sound:order.id,enemyId:order.targets[0]});
  },[commit,playFx]);
  const handleCatEvent=useCallback((e:CatEvent)=>{
    const prev=stateRef.current;
    if(e.kind==='warn'){audioRef.current?.emit(deriveAudioCues(prev,prev,{kind:'cat',sound:'warn',enemyId:e.enemyId}));return;}
    if(e.kind==='gas'||e.kind==='dread'||e.kind==='find'){
      const next=resolveCatGift(prev,e);
      if(next!==prev)commit(prev,next,{kind:'cat',sound:e.kind==='find'?'thing':'warn'});
      return;
    }
    const from=scoutFromRef.current??prev;
    const next=e.kind==='swipe'?resolveCatSwipe(prev,e.enemyId):e.kind==='scout'?catSees(prev,scoutRings(prev,from.x,from.y,e.ring)[e.ring]??[]):endCatPower(prev,e.power,from);
    if(next===prev)return;
    if(e.kind==='swipe')playFx(prev,next);
    commit(prev,next,e.kind==='scout'?undefined:{kind:'cat',sound:e.kind==='swipe'?'swipe':'end',...(e.kind==='swipe'&&{enemyId:e.enemyId})});
  },[commit,playFx]);
  const handleCatSees=useCallback((x:number,y:number)=>{
    const prev=stateRef.current,{state:next,did}=catTouches(prev,x,y);
    commit(prev,next,did==='lever'||did==='thing'?{kind:'cat',sound:did,at:{x,y}}:undefined);
  },[commit]);
  const handleMuscaEnter=useCallback((id:string,spell:HostSpell)=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current,next=flightFree(prev,undefined,spell)?enterFree(prev,undefined,spell):enterHost(prev,id,spell);
    if(next===prev)return false;
    commit(prev,next);return true;
  },[commit]);
  const handleMuscaReturn=useCallback((alarm:boolean,spell:HostSpell)=>{
    const prev=stateRef.current;commit(prev,endMusca(prev,alarm,spell));
  },[commit]);
  const handleAraneaLog=useCallback((text:string,tone:'narrative'|'warning'|'combo')=>{
    const prev=stateRef.current;if(prev.mode!=='playing')return;
    const next=cloneState(prev);appendLog(next,tone,text);commit(prev,next);
  },[commit]);
  const handleMuscaSees=useCallback((x:number,y:number)=>{
    const prev=stateRef.current;commit(prev,catSees(prev,[{x,y}]));
  },[commit]);
  const handleCatReturn=useCallback((touched:boolean)=>{
    const prev=stateRef.current;if(prev.mode!=='playing')return;
    const next=cloneState(prev);
    appendLog(next,touched?'warning':'narrative',touched?'Něco sahá na tvoje tělo. Jsi zpátky.':'Strop je zase tam, kde býval. Jsi zpátky ve svém těle.');
    commit(prev,next,{kind:'cat',sound:'end'});
  },[commit]);

  const handleRealtimeBleed = useCallback(
    (enemyId: string) => {
      const prev = stateRef.current;
      const next = tickRealtimeEnemyBleed(prev, enemyId);
      if (next !== prev) {
        playFx(prev, next);
        commit(prev, next);
      }
    },
    [commit, playFx]
  );

  const handleRealtimeConditionExpire = useCallback(
    (enemyId: string, cond: EnemyCondition) => {
      const prev = stateRef.current;
      const next = expireRealtimeEnemyCondition(prev, enemyId, cond);
      if (next !== prev) commit(prev, next);
    },
    [commit]
  );

  const handleRealtimeEnemyFled = useCallback(
    (enemyId: string) => {
      const prev = stateRef.current;
      const next = resolveRealtimeEnemyFled(prev, enemyId);
      if (next !== prev) {
        playFx(prev, next);
        commit(prev, next);
      }
    },
    [commit, playFx]
  );

  const handleRealtimeEnemyTileMoved = useCallback(
    (enemyId: string, tx: number, ty: number) => {
      const prev = stateRef.current;
      const next = syncRealtimeEnemyTile(prev, enemyId, tx, ty);
      if (next !== prev) commit(prev, next);
    },
    [commit]
  );

  const handleRealtimeDeathSave = useCallback(() => {
    const prev = stateRef.current;
    const next = tickRealtimeDeathSave(prev);
    if (next !== prev) commit(prev, next);
  }, [commit]);

  const handleFreeSetDir = useCallback(
    (dir: Direction) => {
      const prev = stateRef.current;
      const next = setPartyDirection(prev, dir);
      if (next !== prev) {
        commit(prev, next);
      }
    },
    [commit]
  );

  const handleInteract = useCallback((mode: 'default' | 'force' = 'default') => {
    void audioRef.current?.unlock();
    // no rope is caught in mid-fall
    if(animRef.current.falling||animRef.current.realtimeView?.soul?.kind==='fly')return;
    // in the armchair at the table the key looks into the model, elsewhere it gets one up
    if(seatedRef.current){if(sitsAtTable(stateRef.current,takenSeatRef.current??undefined))openAbbey();else standUp();return;}
    const prev=stateRef.current;
    // with nothing else at hand, the key takes a seat, and standing by the table it looks into the model
    const idle=mode==='default'&&!getContextualInteractLabel(prev,controlSettingsRef.current.combatMode==='realtime3d');
    if(idle&&seatsInReach(prev).length){sitDown();return;}
    if(idle&&atAbbeyTable(prev)){openAbbey();return;}
    if(getContextualInteractLabel(prev)===FIRE_INTERACT_LABEL){setBook({tab:'fire',member:'havel'});return;}
    const res = interactDungeon(prev, mode,undefined,chunkReadyRef.current,controlSettingsRef.current.combatMode === 'realtime3d');
    if(prev.floor===2&&res.state.breachAttempts>prev.breachAttempts&&!prev.world.breached){
      const collapsed=res.state.world.breached;
      animRef.current.breach={kind:collapsed?'collapse':'impact',life:collapsed?BREACH_COLLAPSE_SECONDS:BREACH_HIT_SECONDS};
      animRef.current.shake=collapsed?5:3;
    }
    if (res.sound === 'stairs') {
      if(prev.floor!==res.state.floor){animRef.current.breach=null;animRef.current.turnPulse=0;}
      animRef.current.stepPulse = 1;
      animRef.current.floatingText=null;
      animRef.current.weaponSwing=null;animRef.current.impact=null;animRef.current.dice=null;animRef.current.hitStop=0;
    } else if (res.sound === 'fail') {
      animRef.current.shake = 4;
    }
    if(res.state.activeEnemyId||prev.activeEnemyId)playFx(prev,res.state);
    commit(prev,res.state,{kind:'interact',result:res.sound});
  },[commit,playFx]);

  /** Every change on the board goes through here; an empty board at the refuge is filled again. */
  const questDo=useCallback((change:(s:GameState)=>GameState,sound?:boolean)=>{
    void audioRef.current?.unlock();
    const before=stateRef.current,next=refreshOffers(change(before));
    commit(before,next,sound?{kind:'interact',result:'loot'}:undefined);
  },[commit]);
  const openQuests=useCallback(()=>{(document.activeElement as HTMLElement|null)?.blur();setBook({tab:'quests',member:'player'});questDo(s=>s.activeInscription?{...s,activeInscription:null}:s);},[questDo]);

  const handleCombat = useCallback((action: CombatActionId) => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    const res = performCombatAction(prev,action,undefined,chunkReadyRef.current);
    if (res.state === prev) return;
    let after = res.state;
    if (res.stone) {
      // the dice have spoken; the stone is shown flying and lies where the picture leaves it
      const rest = throwRef.current?.show(prev, prev.activeEnemyId!, res.stone.zone);
      if (rest !== undefined) after = redirectStone(after, res.stone.spot, rest);
    }
    if(res.state.nextLogId>prev.nextLogId){
    const weapon = prev.party.havel.gear.weapon;
    if (action === 'havel_strike') animRef.current.weaponSwing = { kind: (weapon && itemDef(weapon).swing) || 'dagger', life: 1.0 };
    else if (action === 'scribe_trip') animRef.current.weaponSwing = { kind: 'staff', life: 1.0 };
    else if (action === 'havel_guard') animRef.current.weaponSwing = { kind: 'guard', life: 1.0 };
    playFx(prev, res.state,action);
    }
    commit(prev,after,{kind:'combat',action,result:res.sound});
  },[commit,playFx]);

  const handlePrepareSling=useCallback((ready:boolean)=>{
    const before=stateRef.current;
    const after=setSlingReady(before,ready);
    if(ready&&canPrepareSling(before))setBook(null);
    commit(before,after,after!==before?{kind:'gear'}:undefined);
  },[commit]);
  const handleRangedWait=useCallback(()=>{
    void audioRef.current?.unlock();
    const before=stateRef.current,after=waitRanged(before,undefined,controlSettingsRef.current.combatMode === 'realtime3d');
    if(after.activeEnemyId)playFx(before,after);
    commit(before,after,{kind:'ranged_wait'});
  },[commit,playFx]);

  // In real time the sling needs loading between shots; the view counts that out and says when it is done
  const [slingShots,setSlingShots]=useState(0);
  const [slingBusy,setSlingBusy]=useState(false);
  const slingBusyRef=useRef(false);
  const handleSlingReload=useCallback((busy:boolean)=>{slingBusyRef.current=busy;setSlingBusy(busy);},[]);
  const handleSling = useCallback(()=>{
    void audioRef.current?.unlock();
    const live=controlSettingsRef.current.combatMode === 'realtime3d';
    if(live&&slingBusyRef.current)return;
    const before=stateRef.current,res=fireSling(before,undefined,chunkReadyRef.current,live);
    if(res.state===before||!res.target||res.outcome==='blocked'){if(canPrepareSling(before))handlePrepareSling(true);return;}
    const target=res.target,after=res.state,animation=animRef.current;
    if(live){handleSlingReload(true);setSlingShots(n=>n+1);}
    animation.weaponSwing={kind:'sling',life:1};
    animation.projectile={floor:before.floor,fromX:before.x,fromY:before.y,toX:target.x,toY:target.y,life:1};
    const shotLog=after.logs.find(l=>l.id>=before.nextLogId&&l.rollBadge?.includes('vs AC')&&(l.text.includes('prakem')||l.text.includes('Kámen minul')));
    const dice=readRollBadge(shotLog?.rollBadge,shotLog?.id??before.nextLogId);
    window.setTimeout(()=>{
      const now=stateRef.current;if(now.seed!==after.seed||now.expeditionId!==after.expeditionId||now.x!==after.x||now.y!==after.y||now.floor!==after.floor||now.nextLogId!==after.nextLogId)return;
      const anim=animRef.current,foe=before.enemies.find(e=>e.id===target.id);
      anim.floatingText={text:res.outcome==='miss'?'Mimo!':`-${res.damage} HP`,tone:res.outcome==='miss'?'miss':res.outcome==='crit'?'crit':'hit',life:1};
      if(dice)anim.dice=dice;
      if(res.outcome!=='miss')anim.impact={kind:foe?.dnd.archetype==='undead'?'spirit':foe?.sprite==='fire_guardian'?'glance':'blood',target:'enemy',enemyId:target.id,id:shotLog?.id??before.nextLogId,life:1,strong:res.outcome==='crit'};
    },320);
    if(after.activeEnemyId)playFx(before,after);
    commit(before,after,{kind:'sling',result:res.outcome,target});
  },[commit,playFx,handlePrepareSling,handleSlingReload]);

  const handleStoneThrown=useCallback((rest:{x:number;z:number}|null)=>{
    const before=stateRef.current;
    commit(before,throwStone(before,rest));
  },[commit]);
  /** By turns the dice decide a throw at the foe ahead; the view only shows it. */
  const handleStoneAimed=useCallback((aim:StoneAim)=>{
    const before=stateRef.current,shot=throwStoneAt(before,aim,undefined,chunkReadyRef.current);
    if(!shot)return false;
    const rest=throwRef.current?.show(before,shot.enemyId,shot.zone,shot.zone
      ?{text:`Zásah: ${ZONE_NAMES[shot.zone]} · −${shot.damage} HP${shot.zone==='legs'&&!shot.killed?' · zaostane':''}`,tone:shot.zone==='head'?'crit':'hit'}
      :{text:'Vedle',tone:'miss'});
    commit(before,redirectStone(shot.state,shot.spot,rest===undefined?shot.spot:rest),{kind:'realtime_combat',sub:'stone_hit',enemyId:shot.enemyId});
    return true;
  },[commit]);
  /** A stone has come down having struck nobody: its clatter may draw someone off. */
  const handleStoneLanded=useCallback((spot:{x:number;z:number},walking?:string[])=>{
    const before=stateRef.current,after=stoneClatter(before,spot,walking);
    if(after!==before)commit(before,after,{kind:'stone_noise'});
  },[commit]);
  const handleStoneStrike=useCallback((enemyId:string,zone:Zone,from:{x:number;z:number}|null,to:{x:number;z:number}|null)=>{
    const before=stateRef.current,hit=resolveStoneHit(before,enemyId,zone);
    const after=redirectStone(hit?hit.state:before,from,to);
    if(after!==before)commit(before,after,hit?{kind:'realtime_combat',sub:'stone_hit',enemyId}:undefined);
    return hit&&{damage:hit.damage,killed:hit.killed,resisted:hit.resisted};
  },[commit]);
  const handleThrowPress=useCallback((aim?:StoneAim)=>{
    void audioRef.current?.unlock();
    throwRef.current?.press(aim);
  },[]);
  const handleThrowRelease=useCallback(()=>throwRef.current?.release(),[]);
  const handleThrowCancel=useCallback(()=>throwRef.current?.cancel(),[]);

  const handleRelightTorch = useCallback(() => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    commit(prev,relightTorch(prev),{kind:'torch'});
  },[commit]);

  const handleExtinguish = useCallback(()=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current;commit(prev,extinguishTorch(prev),{kind:'torch'});
  },[commit]);
  const handleSmokeOob = useCallback(()=>{
    void audioRef.current?.unlock();
    const prev=stateRef.current,next=throwExplorationSmoke(prev,undefined,controlSettingsRef.current.combatMode === 'realtime3d');
    if(next.activeEnemyId)playFx(prev,next);
    commit(prev,next,{kind:'smoke_oob'});
  },[commit,playFx]);
  const handleChalk = useCallback(() => {
    void audioRef.current?.unlock();
    const prev=stateRef.current;
    commit(prev,toggleChalkMark(prev),{kind:'chalk'});
  },[commit]);

  // The troughs of a linked expedition stand in Scriptorium: ask there, show the answer
  const gardenLink = useRef<ReturnType<typeof startGardenLink> | null>(null);
  useEffect(() => {
    if (!linked) return;
    const link = gardenLink.current = startGardenLink(linked.launch.ticketId, (garden, text) => {
      const prev = stateRef.current;
      if (prev.expeditionId === linked.launch.ticketId) commit(prev, receiveLinkedGarden(prev, garden, text));
    });
    return () => link.stop();
  }, [commit]);

  const handleHomeAction = useCallback((action: HomeAction) => {
    void audioRef.current?.unlock();
    const prev = stateRef.current;
    if (prev.monastery.garden?.linked && (action.kind === 'sow' || action.kind === 'water' || action.kind === 'harvest' || action.kind === 'prepare')) {
      gardenLink.current?.send({ ...action, trough: troughIndex(prev.x, prev.y) ?? undefined });
      return;
    }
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
    if(animRef.current.realtimeView?.soul?.kind==='fly')return;
    (document.activeElement as HTMLElement | null)?.blur();
    setBook({ tab, member });
  }, []);
  const closeBook = useCallback(() => setBook(null), []);
  /** From the desk the Journal opens on the page last read, and the plaque gives way to it. */
  const openJournal=useCallback(()=>{setGame(p=>p.activeInscription?{...p,activeInscription:null}:p);openBook(lastPage.current);},[openBook]);
  const handleReturnToDesk=useCallback(()=>{const prev=stateRef.current;setBook(null);commit(prev,returnToDesk(prev),{kind:'interact',result:'stairs'});},[commit]);

  const changeGear = useCallback((change: (state: GameState) => GameState) => {
    const prev = stateRef.current;
    commit(prev, change(prev), { kind: 'gear' });
  }, [commit]);

  const changeCat = useCallback((change: (state: GameState) => GameState) => {
    const prev = stateRef.current;
    commit(prev, change(prev));
  }, [commit]);
  const moveItem: MoveItem = (which, id, amount, into) => changeCat((s) => moveStock(s, which, id, amount, into));
  const showVigil = (level: CatLevel) => {
    setBook(null);setCatInfo(false);setVigil(level);
    const s=stateRef.current;audioRef.current?.emit(deriveAudioCues(s,s,{kind:'cat',sound:'read'}));
  };
  const catActions: CatActions = {
    onWhisper: (answer) => changeCat((s) => answerWhisper(s, answer)),
    onStroke: () => changeCat(strokeCat),
    onFeed: (id) => changeCat((s) => feedCat(s, id)),
    onRead: () => {
      const level=stateRef.current.catBond?.level;
      changeCat(readScroll);
      const now=stateRef.current.catBond?.level;
      if(now&&now!==level)showVigil(now);
    },
    onRecall: showVigil,
    onGift: (id) => changeCat((s) => chooseGift(s, id)),
    onMove: moveItem,
  };

  const handleFireAction=useCallback((action:FireAction)=>{
    void audioRef.current?.unlock();
    const before=stateRef.current,after=performFireAction(before,action);
    if(after===before)return;
    if(after.activeEnemyId){setBook(null);playFx(before,after);}
    commit(before,after,action==='rest'||action==='short_rest'?{kind:'camp_rest'}:{kind:'gear'});
  },[commit,playFx]);

  const handleSpell=useCallback((id:SpellId)=>{
    void audioRef.current?.unlock();
    const before=stateRef.current,after=speak(before,id);
    if(after===before)return;
    commit(before,after,(after.calm<before.calm)?{kind:'realtime_combat',sub:'scribe_action',enemyId:null,result:'heal',scribeAction:'spell_'+id}:{kind:'gear'});
  },[commit]);

  /** The two offers on the plaque of a well. */
  const handleWell=useCallback((what:'fill'|'descend')=>{
    void audioRef.current?.unlock();
    const before=stateRef.current;
    // The plaque stays open after filling, so the way down is still at hand
    const after=what==='descend'?descendWell(before):useSource(before,'well');
    if(after===before)return;
    commit(before,after,what==='descend'?{kind:'interact',result:'stairs'}:{kind:'gear'});
  },[commit]);

  /** The cross on the fortified gate takes the party home. */
  const handleGate=useCallback(()=>{
    void audioRef.current?.unlock();
    const before=stateRef.current,after=returnByGate(before);
    if(after===before)return;
    animRef.current.breach=null;animRef.current.turnPulse=0;animRef.current.stepPulse=1;animRef.current.floatingText=null;
    animRef.current.weaponSwing=null;animRef.current.impact=null;animRef.current.dice=null;animRef.current.hitStop=0;
    commit(before,after,{kind:'interact',result:'stairs'});
  },[commit]);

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
        if (e.target instanceof HTMLElement && e.target.closest('button,input,select,textarea,a,summary')) return;
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          toggleMute();
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          // Enter goes on with the saved expedition; only the button may start another over it
          if(loadExpeditionState())continueRun();else if(!ADMIN)startGame();
        }
        return;
      }

      if(vigil)return;
      if(catInfo){
        if(e.key==='Escape'){e.preventDefault();setCatInfo(false);}
        return;
      }
      // Looking through her eyes he has no hands; [8] and [9] belong to the 3D view
      if(animRef.current.realtimeView?.soul&&!['Escape','p','P','m','M'].includes(e.key))return;
      // mid-air over the pit only the pause and the sound answer
      if(animRef.current.falling&&!['Escape','p','P','m','M'].includes(e.key))return;
      if (book) {
        if (e.key === 'Escape' || e.key.toLowerCase() === 'i' || e.key.toLowerCase() === 'o') {
          e.preventDefault();
          closeBook();
        }
        return;
      }
      if (e.key.toLowerCase() === 'o' && cur.mode === 'playing' && !cur.activeContainerId && !cur.activeEnemyId) {
        e.preventDefault();
        openQuests();
        return;
      }
      if (e.key.toLowerCase() === 'i' && cur.mode === 'playing' && !cur.activeContainerId) {
        e.preventDefault();
        openBook('bag');
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (e.key === 'Escape' && (cellaListRef.current || trialRef.current)) {
          e.preventDefault();
          setCellaListOpen(false);
          setTrialOpen(false);
          return;
        }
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
      // the open model has the keys to itself
      if (abbeyRef.current) return;

      if (e.key.toLowerCase() === 'l') {
        cycleTorchView();
        return;
      }

      if (e.key.toLowerCase() === 'h' && !cur.activeContainerId) {
        e.preventDefault();
        toggleHudDock();
        return;
      }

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
        else if (e.key.toLowerCase() === THROW_KEY) { if (!e.repeat) handleCombat(e.shiftKey ? 'player_stone_head' : 'player_stone'); }
        else if (e.key === '4' || e.key === '5') {
          const id = cur.quick[Number(e.key) - 4];
          const quick = id && itemDef(id).quick;
          if (quick) handleCombat(quick);
        }
        else if (e.key === '6') handleCombat('player_tactic');
        else if (e.key.toLowerCase() === 'r') handleCombat('retreat');
        else if (spellByKey(e.key)) handleCombat(`spell_${spellByKey(e.key)!}`);
        return;
      }

      const k = e.key.toLowerCase();
      const isRt = controlSettingsRef.current.combatMode === 'realtime3d';
      const free3D = controlSettingsRef.current.cameraMode === 'free3d' || isRt;
      if (!free3D && (k === 'w' || e.key === 'ArrowUp')) {
        e.preventDefault();
        handleMove('forward');
      } else if (!free3D && (k === 's' || e.key === 'ArrowDown')) {
        e.preventDefault();
        handleMove('backward');
      } else if (!free3D && (k === 'q' || k === 'a' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        handleTurn(-1);
      } else if (!free3D && (k === 'e' || k === 'd' || e.key === 'ArrowRight')) {
        e.preventDefault();
        handleTurn(1);
      } else if (!isRt && e.key === ' ' && swimming(cur)) {
        e.preventDefault();
        if (!e.repeat) handleDive();
      } else if (!isRt && e.key === ' ' && crackAhead(cur)) {
        e.preventDefault();
        // in the free view the view itself jumps
        if (!free3D) handleJump();
      } else if (k === 'f' && e.shiftKey) {
        // where the plain key has other work, Shift sits down and gets up
        e.preventDefault();
        if(seatedRef.current)standUp();else sitDown();
      } else if (k === 'f' || e.key === 'Enter' || (!isRt && e.key === ' ')) {
        e.preventDefault();
        handleInteract('default');
      } else if (!free3D && k === 'r') {
        e.preventDefault();handleSling();
      } else if (!free3D && k === 'v') {
        e.preventDefault();handleRangedWait();
      } else if (k === 't') {
        handleRelightTorch();
      } else if (k === 'z') {
        handleExtinguish();
      } else if (k === 'x') {
        handleSmokeOob();
      } else if (k === 'c') {
        handleChalk();
      } else if (k === 'b') {
        handleOutOfCombatBandage();
      } else if (!isRt && spellByKey(k)) {
        // In real time the view answers these, it knows whom the party is looking at
        handleSpell(spellByKey(k)!);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    startGame,
    continueRun,
    togglePause,
    toggleMute,
    toggleHudDock,
    cycleTorchView,
    handleMove,
    handleTurn,
    handleInteract,
    handleCombat,
    handleRelightTorch,handleSling,handleRangedWait,handleSpell,
    handleExtinguish,handleSmokeOob,handleDive,
    handleChalk,
    handleOutOfCombatBandage,
    handleCloseContainer,
    handleTakeAll,
    handleJump,
    book,catInfo,vigil,
    openBook,
    closeBook,
    openQuests,
  ]);

  if (game.mode === 'title') {
    const saved=loadExpeditionState();
    const results=listExpeditionResults();
    return (
      <>
      <TitleScreen
        liveAtmosphere={liveAtmosphere}
        seed={seed}
        canContinue={saved!==null}
        muted={muted}
        audioActive={audioActive}
        onToggleMute={toggleMute}
        onUnlockAudio={unlockAudio}
        onAtmosphereChange={handleTitleAtmosphere}
        onLightning={handleTitleLightning}
        onContinue={continueRun}
        onStart={startGame}
        onMonastery={startMonastery}
        onRerollSeed={rerollSeedOnTitle}
        onAdmin={!ADMIN&&adminOffered&&pocketKnown()?enterAdmin:undefined}
        onLeaveAdmin={ADMIN?leaveAdmin:undefined}
        worlds={saved&&saved.mode==='playing'&&!saved.launch?<WorldsPanel state={saved} onEnter={enterWorld} onHold={keepWorld}/>:null}
        saveFile={<><SaveFilePanel place="title" canLoad onLoaded={continueRun}/><OfflinePanel/></>}
        musicPlayer={<MusicPlayer audio={audioRef.current} settings={audioSettings} onChange={changeAudioSettings} onUnlock={unlockAudio}/>}
        archive={results.length>0?<details className="ap05-title-archive" data-testid="expedition-archive"><summary>Archiv výprav ({results.length})</summary><div className="ap05-title-archive-list">{[...results].reverse().map(r=><button key={r.expeditionId} type="button" onClick={()=>downloadResult(r)}>{r.expeditionId.slice(0,8)} · {r.outcome} · {r.steps??'—'} kroků · JSON</button>)}</div></details>:null}
      />
      {(getSaveIssue()||saveWarning)&&<div role="alert" className="fixed bottom-2 left-2 right-2 z-50 bg-[#391f16] p-3 text-[#f4e6ca] text-xs">{getSaveIssue()??saveWarning}</div>}
      
      </>
    );
  }

  const currentFloor = getLocationInfo(game);
  const inRoom = currentFloor.id !== 3 && 'rooms' in currentFloor && (currentFloor.id === 1 || currentFloor.id === 5 || currentFloor.id < 0) ? currentFloor.rooms?.find((r) => game.x >= r.x0 && game.x <= r.x1 && game.y >= r.y0 && game.y <= r.y1) : undefined;
  const activeEnemy = game.activeEnemyId
    ? game.enemies.find((e) => e.id === game.activeEnemyId && !e.defeated) ?? null
    : null;
  const activeContainer = game.activeContainerId
    ? game.containers.find((c) => c.id === game.activeContainerId) ?? null
    : null;
  const interactLabel = getContextualInteractLabel(game,controlSettings.combatMode==='realtime3d');
  const status=placeStatus(game,!!currentFloor.isOutdoors,atmosphere,skyDay(atmosphere,new Date(),window.location.search),readTimeLabelMode());
  const canSit=!seated&&seatsInReach(game).length>0;
  const atTable=!!atAbbeyTable(game),atChair=!!seated&&sitsAtTable(game,takenSeat??undefined);
  const frontVec = DIR_VECTORS[game.dir];
  const frontTile = getTile(game,game.x+frontVec.dx,game.y+frontVec.dy);
  const cat=localFriendlyCat(game);
  const scrollNote=hiddenScroll(game),gateNote=gateSentence(game);
  const questPlace=game.mode==='playing'&&inCave(game);
  const plaqueQuest=game.activeInscription?.quest?questsOf(game).active.find(q=>q.id===game.activeInscription!.quest):undefined;
  const plaqueChoice=plaqueQuest&&questActionHereFor(game,plaqueQuest.id)?currentNode(plaqueQuest).objective:undefined;
  const canInspectCat=!!cat&&game.mode==='playing'&&!activeEnemy&&!activeContainer&&!game.activeInscription&&!book;
  // the Admin Cella has no expedition to end
  const atFoculus=!ADMIN&&game.floor===-1&&game.expeditionStarted&&game.mode==='playing';
  const leaving=leavingAt===game.steps;
  // the dead and the ones reading a result are no longer "dying"
  const wound=game.mode==='playing'&&game.party.player.hp>0?hurtLevel(game.party.player):'ok';
  const canForceLockedDoor = frontTile?.kind === 'door_locked' && !frontTile.lockKey && !frontTile.barred && !frontTile.doorUnlocked && bagCount(game, 'cellar_key') === 0;

  return (
    <div
      className="ap03-shell"
      data-hud-layout={controlSettings.hudLayout}
      data-dock-collapsed={controlSettings.hudDockCollapsed ? 'true' : 'false'}
    >
      {saveWarning&&<div role="alert" className="absolute top-0 inset-x-0 z-50 bg-[#391f16] p-2 text-xs text-[#f4e6ca]">{saveWarning}</div>}
      {/* ── MAIN STAGE: 2.5D Dungeon Master Viewport ──────────────────────── */}
      <div className="ap03-stage" data-wounded={wound}>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <DungeonViewport
            atmosphere={atmosphere}
            meterRef={ADMIN?meterRef:undefined}
            stateRef={stateRef}
            chunkReadyRef={chunkReadyRef}
            actorIdsRef={actorIdsRef}
            onActorContacts={(falls) => audioRef.current?.emit(actorContactCues(stateRef.current, falls))}
            onSplashes={(splashes) => audioRef.current?.emit(dripCues(stateRef.current, splashes))}
            animRef={animRef}
            hasHotspotAction={Boolean(interactLabel)}
            controlSettings={controlSettings}
            modalOpen={Boolean(book || catInfo || vigil || abbeyOpen)}
            onSeatTaken={takeSeat}
            flyToRef={flyToRef}
            embodyRef={embodyRef}
            onCanvasInteract={() => handleInteract('default')}
            onMobileJump={handleJump}
            onMobileInventory={() => openBook('bag')}
            onMobilePause={togglePause}
            onEnableMobileControls={() => changeControlSettings({ ...controlSettingsRef.current, cameraMode: 'free3d', touchControls: true })}
            onTouchLayout={(layout) => changeControlSettings({ ...controlSettingsRef.current, touchControls: true, touchLayout: layout })}
            onTouchStart={() => { void audioRef.current?.unlock(); }}
            onCatInteract={()=>{if(canInspectCat)setCatInfo(true);}}
            onFreeStepTile={handleFreeStepTile}
            onFreeStair={handleFreeStair}
            onFreeTower={handleFreeTower}
            onFreeSetDir={handleFreeSetDir}
            sit={seated}
            onStandUp={standUp}
            onRealtimePlayerSwing={handleRealtimePlayerSwing}
            onGiantWindup={(x,y)=>audioRef.current?.emit([
              {id:'giantSweep',position:{x,y,z:2},gain:.92,priority:2},
              {id:'giantStomp',position:{x,y,z:.2},delay:.07,gain:.68,priority:1},
            ])}
            onRealtimeEnemyStrike={handleRealtimeEnemyStrike}
            onRealtimeScribeAction={handleRealtimeScribeAction}
            onRealtimeBleed={handleRealtimeBleed}
            onRealtimeConditionExpire={handleRealtimeConditionExpire}
            onRealtimeEnemyFled={handleRealtimeEnemyFled}
            onRealtimeEnemyTileMoved={handleRealtimeEnemyTileMoved}
            onRealtimeDeathSave={handleRealtimeDeathSave}
            onWeaponsAway={setWeaponsAway}
            onCatPower={handleCatPower}
            onCatEvent={handleCatEvent}
            onCatSees={handleCatSees}
            onCatReturn={handleCatReturn}
            onMuscaEnter={handleMuscaEnter}
            onMuscaReturn={handleMuscaReturn}
            onMuscaSees={handleMuscaSees}
            onAraneaLog={handleAraneaLog}
            onMuscaMotion={motion=>audioRef.current?.setMuscaMotion(motion)}
            onFlyField={field=>audioRef.current?.setFlyField(field)}
            onWingedField={field=>audioRef.current?.setWingedField(field)}
            onWingedAudio={(spell,motion,echo)=>audioRef.current?.setWingedMotion(spell,motion,echo)}
            onBirdPeck={(host,target)=>{const prev=stateRef.current,next=monedulaPeck(prev,host,target);if(next!==prev){audioRef.current?.birdPeckSound();commit(prev,next);}}}
            onBirdBeak={(kind,thing,x,y,under)=>{
              audioRef.current?.birdBeakSound(kind);
              if(kind==='drop'){const prev=stateRef.current,next=letGo(prev,thing,x,y,under);if(next!==prev)commit(prev,next);}
            }}
            padRef={padRef}
            gaitNow={paceNow}
            jumpRef={jumpRef}
            throwRef={throwRef}
            onStoneThrown={handleStoneThrown}
            onStoneAimed={handleStoneAimed}
            onStoneLanded={handleStoneLanded}
            heard={heard}
            onStoneSounds={(cues)=>audioRef.current?.emit(cues)}
            onStoneStrike={handleStoneStrike}
            slingShots={slingShots}
            onSlingReload={handleSlingReload}
            onJumpStart={handleJumpStart}
            onLand={handleLand}
            onDive={handleDive}
            onRelief={handleRelief}
            onPitFall={handlePitFall}
          />

          <div className="ap05-viewport-edge" aria-hidden="true"/>
          <HurtOverlay level={wound} name={game.party.player.name} hp={game.party.player.hp} maxHp={game.party.player.maxHp}
            moment={blow} otherName={game.party.havel.name} realtime={controlSettings.combatMode==='realtime3d'}/>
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
                {inRoom?.name ?? currentFloor.name}
              </span>
              <span className="font-mono-num text-xs text-[#c5a059]">
                {DIR_VECTORS[game.dir].label} ({DIR_VECTORS[game.dir].short})
              </span>
            </div>
            <div className="text-[11px] text-[#cbbba0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]" data-sky={status?true:undefined} data-testid="place-sky">
              {status?.sky ?? (inRoom && currentFloor.id === 1 ? 'Patro I · Sál pod Foculem' : currentFloor.subtitle)}
            </div>
            {status?.note&&<div className="text-[11px] text-[#d9b877] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]" data-testid="place-note">{status.note}</div>}
          </div>

          {questPlace&&!activeEnemy&&<QuestTracker state={game} onOpen={openQuests}/>}

          {/* Top-right compact utility SVG icon buttons */}
          <div className="subterra-standard-tools absolute top-3 right-3 flex items-center gap-1.5">
            {/* With the dock out of sight the torch still has its button */}
            {(controlSettings.hudLayout === 'compact' || controlSettings.hudDockCollapsed) && game.mode === 'playing' && !activeEnemy && (game.torchFuel > 0 ? canExtinguishTorch(game) : canRelight(game)) && (
              <button type="button" tabIndex={-1} data-testid="torch-toggle" title={game.torchFuel > 0 ? 'Zhasnout louč [Z]' : 'Zapálit louč [T]'} aria-label={game.torchFuel > 0 ? 'Zhasnout louč' : 'Zapálit louč'} onClick={(e) => { e.currentTarget.blur(); (game.torchFuel > 0 ? handleExtinguish : handleRelightTorch)(); }}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center border bg-[#16110d]/85 hover:border-[#c5a059] ${game.torchFuel > 0 ? 'border-[#c5a059]' : 'border-[#c5a059]/35 opacity-75'}`}>
                <ItemIcon name="torch" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              data-testid="desktop-hud-dock-toggle"
              aria-pressed={controlSettings.hudDockCollapsed}
              aria-label={
                controlSettings.hudDockCollapsed
                  ? 'Vysunout pravý HUD panel'
                  : 'Zasunout pravý HUD panel (čistý 3D výhled)'
              }
              title={
                controlSettings.hudDockCollapsed
                  ? 'Vysunout pravý HUD panel [H]'
                  : 'Zasunout pravý HUD panel — zůstanou jen portréty [H]'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                toggleHudDock();
              }}
              className={`font-display hidden h-9 cursor-pointer items-center justify-center gap-1 border px-2 text-[11px] font-semibold tracking-wider transition-colors lg:flex ${
                controlSettings.hudDockCollapsed
                  ? 'border-[#c5a059] bg-[#362417]/92 text-[#f7e5c0]'
                  : 'border-[#c5a059]/35 bg-[#16110d]/85 text-[#e8dcc4] hover:border-[#c5a059] hover:text-[#f7ecd7]'
              }`}
            >
              {controlSettings.hudDockCollapsed ? (
                <PanelRightOpen size={15} strokeWidth={1.8} />
              ) : (
                <PanelRightClose size={15} strokeWidth={1.8} />
              )}
              <span>{controlSettings.hudDockCollapsed ? 'HUD' : '3D'}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="camera-mode-toggle"
              aria-label={
                controlSettings.combatMode === 'realtime3d'
                  ? 'Přepnout na klasický tahový režim'
                  : 'Přepnout na 3D real-time boj (Ultima Underworld II)'
              }
              title={
                controlSettings.combatMode === 'realtime3d'
                  ? '3D Real-Time boj UW2 (kliknutím přepneš na tahový režim)'
                  : 'Tahový režim (kliknutím přepneš na 3D Real-Time boj UW2)'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                toggleCameraMode();
              }}
              className={`font-display flex h-9 cursor-pointer items-center justify-center border px-2 text-[11px] font-semibold tracking-wider transition-colors ${
                controlSettings.combatMode === 'realtime3d'
                  ? 'border-[#c5a059] bg-[#362417]/92 text-[#f7e5c0]'
                  : 'border-[#c5a059]/35 bg-[#16110d]/85 text-[#e8dcc4] hover:border-[#c5a059] hover:text-[#f7ecd7]'
              }`}
            >
              {controlSettings.combatMode === 'realtime3d' ? 'RT 3D' : 'TAH'}
            </button>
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

          {(controlSettings.hudLayout === 'compact' || controlSettings.hudDockCollapsed) && (
            <ViewportHudDrawers
              game={game}
              enemy={activeEnemy}
              dockCollapsed={controlSettings.hudDockCollapsed}
              onExpandDock={toggleHudDock}
              onOpenBook={openBook}
            />
          )}

          {canInspectCat&&<FriendlyCatButton state={game} onClick={()=>setCatInfo(true)}/>}
          {/* Contextual 3D Interaction Bar (bottom center of viewport when not in combat/modal) */}
          {!activeEnemy && !activeContainer && !game.activeInscription?.facility && (interactLabel||seated||canSit||atTable||atFoculus||(game.mode==='playing'&&(crackAhead(game)||swimming(game)))) && (
            <div
              className={`ap03-context absolute left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 px-3 ${
                controlSettings.combatMode === 'realtime3d' ? 'bottom-[114px]' : 'bottom-4'
              }`}
            >
              {(seated||interactLabel)&&<button
                type="button"
                data-testid={atChair?'abbey-open':undefined}
                onClick={() => handleInteract('default')}
                className="font-display cursor-pointer border border-[#c5a059] bg-[#1a130e]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#f5e6c8] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#312217] whitespace-nowrap"
              >
                [F] {seated?(atChair?'Prohlédnout model':'Vstát'):interactLabel}
              </button>}
              {atChair&&<button type="button" data-testid="stand" onClick={standUp} className="font-display cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2] whitespace-nowrap">[⇧F] Vstát</button>}
              {atTable&&!atChair&&<button type="button" data-testid="abbey-open" onClick={openAbbey} className="font-display cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#3d241b] whitespace-nowrap">Prohlédnout model</button>}
              {canSit&&<button type="button" data-testid="sit" onClick={sitDown} className="font-display cursor-pointer border border-[#c5a059] bg-[#1a130e]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#f5e6c8] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#312217] whitespace-nowrap">{interactLabel?'[⇧F]':'[F]'} Sednout si</button>}
              {swimming(game)&&<button type="button" data-testid="dive" onClick={handleDive} className="font-display cursor-pointer border border-[#6fa7ad] bg-[#10242a]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#d9f1ef] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#19363f] whitespace-nowrap">[Space] {game.dive?'Vynořit se':'Potopit se'}</button>}
              {crackAhead(game)&&<button type="button" data-testid="jump-crack" onClick={handleJump} className="font-display cursor-pointer border border-[#c5a059] bg-[#1a130e]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#f5e6c8] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-colors hover:bg-[#312217] whitespace-nowrap">[Space] Přeskočit puklinu</button>}
              {atFoculus&&<button type="button" data-testid="end-expedition" className="cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2]" onClick={()=>{if(leaving)commit(stateRef.current,finishExpeditionReturn(stateRef.current));setLeavingAt(leaving?null:game.steps);}}>{leaving?'Opravdu ukončit výpravu?':'Ukončit výpravu · návrat živý'}</button>}
              {atFoculus&&leaving&&leftOutside(game).length>0&&<p className="store-warning" role="status">Bez uložení do truhly přijdou vniveč: {leftOutside(game).join(', ')}.</p>}
              {canForceLockedDoor && (
                <button
                  type="button"
                  onClick={() => handleInteract('force')}
                  className="cursor-pointer border border-[#c5a059]/45 bg-[#291913]/92 px-3 py-2 text-xs text-[#e6c9a2] shadow-[0_4px_18px_rgba(0,0,0,0.85)] hover:bg-[#3d241b] whitespace-nowrap"
                >
                  Vypáčit silou ({game.party.havel.name} SIL)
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
              onMove={moveItem}
              onClose={() => setGame((p) => ({ ...p, activeInscription: null }))}
              desk={{ onJournal: openJournal, onQuestBook: openQuests, onAdmin: !ADMIN&&adminOffered?enterAdmin:undefined, onLeaveAdmin: ADMIN?leaveAdmin:undefined, onCellaList: ADMIN?openCellaList:undefined }}
            />
          )}

          {abbeyOpen&&atTable&&(
            <AbbeyModelView abbey={{map:game.floors[PRECINCT],ponds:game.ponds,snow:season==='winter'}} hearth={game.monastery.fuel>0}
              secrets={!PUBLIC_EDITION} onClose={closeAbbey} fly={ADMIN?{why:!flightFree(game)?'Mušku teď nemáš po ruce'
                :controlSettings.combatMode!=='realtime3d'?'Let muškou chce boj v reálném čase (Nastavení)':null,go:askFly}:undefined}/>
          )}

          {ADMIN&&cellaListOpen&&game.mode==='playing'&&(
            <CellaListPanel shown={cellaPick} preview={cellaPreview} note={cellaNote} onShown={pickCella} onPreview={previewCella}
              modelOn={modelOn} onModel={pickModel}
              onDoor={cellaDoor} onReset={cellaReset} onRecopy={cellaRecopy} onClose={()=>setCellaListOpen(false)}/>
          )}
          {ADMIN&&cellaPreview&&!cellaListOpen&&game.mode==='playing'&&!game.activeInscription&&(
            <CellaPreviewChip onList={openCellaList} onOff={()=>previewCella(false)}/>
          )}
          {ADMIN&&trial.meter&&<pre ref={meterRef} className="cella-meter" data-testid="trial-meter-out">měřím…</pre>}
          {ADMIN&&game.mode==='playing'&&<AdminTrialTag trial={trial} open={trialOpen} onOpen={openTrial}/>}
          {ADMIN&&trialOpen&&game.mode==='playing'&&(
            <AdminTrialPanel trial={trial} sky={atmosphere} state={game} note={trialNote} onTrial={tryOut} onKit={tryKit}
              onBody={body=>{setTrialOpen(false);standUp();setBodyAsk(body);}}
              onClose={()=>setTrialOpen(false)}/>
          )}

          {/* Reading Plaque / Shrine / Gate Overlay */}
          {game.activeInscription?.book === 'bestiary' && (
            <BestiaryBook state={game} onClose={() => setGame((p) => ({ ...p, activeInscription: null }))} />
          )}
          {game.activeInscription && !game.activeInscription.facility && !game.activeInscription.book && (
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
              {game.activeInscription.shortcut==='foculus'&&frontTile?.kind==='sealed_deep'&&<div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-testid="gate-home" onClick={handleGate} className="cursor-pointer border border-[#6e5232] bg-[#3b2415] px-3 py-1.5 text-xs font-semibold text-[#f4e6ca] hover:bg-[#53341f]">✚ Přenést se do Foculu</button>
              </div>}
              {plaqueChoice?.kind==='choose'&&plaqueQuest&&<div className="mt-3 flex flex-wrap gap-2" data-testid="quest-choices">
                {plaqueChoice.options.map(o=><button key={o.id} type="button" disabled={!!choiceBlocker(game,o)} title={choiceBlocker(game,o)??undefined} onClick={()=>questDo(s=>chooseQuestOption(s,plaqueQuest.id,o.id),true)} className="cursor-pointer border border-[#6e5232] bg-[#3b2415] px-3 py-1.5 text-xs font-semibold text-[#f4e6ca] hover:bg-[#53341f] disabled:cursor-default disabled:opacity-50">{o.label}{choiceBlocker(game,o)?` (${choiceBlocker(game,o)!.toLowerCase()})`:''}</button>)}
              </div>}
              {questPlace&&atRefuge(game)&&!game.activeInscription.quest&&<div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-testid="refuge-quests" onClick={openQuests} className="cursor-pointer border border-[#6e5232] bg-[#3b2415] px-3 py-1.5 text-xs font-semibold text-[#f4e6ca] hover:bg-[#53341f]">Zakázky</button>
              </div>}
              {game.activeInscription.well&&<div className="mt-3 flex flex-wrap gap-2" data-testid="well-actions">
                <button type="button" data-testid="well-fill" disabled={!!sourceBlocker(game)} onClick={()=>handleWell('fill')} className="cursor-pointer border border-[#6e5232] bg-[#e4d2ac] px-3 py-1.5 text-xs font-semibold text-[#3b2415] hover:bg-[#d8c193] disabled:cursor-default disabled:opacity-50">{sourceLabel(game).replace("Kohoutek · m","M")}</button>
                {game.activeInscription.well==='garden'&&<button type="button" data-testid="well-descend" onClick={()=>handleWell('descend')} className="cursor-pointer border border-[#6e5232] bg-[#3b2415] px-3 py-1.5 text-xs font-semibold text-[#f4e6ca] hover:bg-[#53341f]">Slézt do studny</button>}
              </div>}
              {gateNote&&<blockquote data-testid="gate-sentence" className="mt-2 border-t border-[#6e5232]/40 pt-2 text-xs leading-relaxed text-[#3b2415]"><p lang="la" className="font-semibold italic">{gateNote.latin}</p><p className="mt-1">{gateNote.meaning}</p><p className="mt-1 text-[#6e5232]">{gateNote.work}</p></blockquote>}
              {scrollNote&&<p data-testid="hidden-scroll" className="mt-2 border-t border-[#6e5232]/40 pt-2 text-xs font-semibold leading-relaxed text-[#3b2415]">{scrollNote.found?'🐾 ':'✦ '}{scrollNote.text}</p>}
              {frontTile?.kind==='sealed_deep'&&game.objectiveReached&&<p className="mt-2 text-xs font-semibold">Cíl dosažen. Výpravu ukonči až po návratu do Foculu.</p>}
            </div>
          )}
        </div>

        {/* Seamless In-Corridor Combat Strip */}
        {!activeEnemy&&<RangedPanel state={game} onShoot={handleSling} onWait={handleRangedWait} onReady={handlePrepareSling} loading={slingBusy&&controlSettings.combatMode==='realtime3d'} slingKey={controlSettings.cameraMode!=='free3d'&&controlSettings.combatMode!=='realtime3d'}/> }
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
        <Journal
          state={game}
          member={book.member}
          tab={book.tab}
          onMember={(member) => setBook({ ...book, member })}
          onTab={(tab) => setBook({ ...book, tab })}
          onClose={closeBook}
          onEquip={(member, id) => changeGear((s) => equipItem(s, member, id))}
          onUnequip={(member, slot) => changeGear((s) => unequipItem(s, member, slot))}
          onUse={(id) => changeGear((s) => useItem(s, id))}
          onDrink={(kind) => changeGear((s) => drink(s, kind))}
          onCraftTorch={() => changeGear(craftTorch)}
          onFire={handleFireAction}
          onCraftSurvival={(id) => changeGear((s) => craftSurvival(s,id))}
          onSlingReady={handlePrepareSling}
          onDrop={(id) => changeGear((s) => dropItem(s, id))}
          onQuick={(index, id) => changeGear((s) => setQuickSlot(s, index, id))}
          cat={catActions}
          quests={{
            onMode: (on) => questDo(s=>setQuestMode(s,on)),
            onAccept: (id) => questDo(s=>acceptQuest(s,id)),
            onAbandon: (id) => questDo(s=>abandonQuest(s,id)),
            onHandIn: (id) => questDo(s=>handInQuest(s,id),true),
            onReroll: () => questDo(rerollOffers),
            onTrack: (id) => changeCat((s) => trackQuest(s,id)),
            onRefresh: () => questDo(s=>s),
          }}
          onSpell={(id) => { setBook(null); handleSpell(id); }}
          onReturnToDesk={canReturnToDesk(game) ? handleReturnToDesk : undefined}
        />
      )}

      <DungeonHud
        game={game}
        combat={Boolean(activeEnemy)}
        uiSkin={controlSettings.uiSkin}
        hudLayout={controlSettings.hudLayout}
        onToggleHudLayout={toggleHudLayout}
        hudSections={controlSettings.hudSections}
        onToggleHudSection={toggleHudSection}
        onCollapseDock={toggleHudDock}
        torchView={controlSettings.torchView}
        onTorchView={cycleTorchView}
        onTurn={handleTurn}
        onMove={handleMove}
        onTorch={handleRelightTorch}
        onExtinguish={handleExtinguish}
        onSmoke={handleSmokeOob}
        onSling={handleSling}
        slingLoading={slingBusy&&controlSettings.combatMode==='realtime3d'}
        slingKey={controlSettings.cameraMode!=='free3d'&&controlSettings.combatMode!=='realtime3d'}
        onChalk={handleChalk}
        onBandage={handleOutOfCombatBandage}
        onSpell={handleSpell}
        realtime={controlSettings.combatMode === 'realtime3d'}
        onBook={openBook}
        onJournal={()=>openBook(lastPage.current)}
        pace={pace}
        onPace={pickPace}
        onJump={handleJump}
        stones={practising(game)?Infinity:bagCount(game,'cave_stone')}
        throwOff={!canThrowStone(game)}
        onThrowPress={handleThrowPress}
        bodyOdds={controlSettings.combatMode!=='realtime3d'?stoneOdds(game,'body'):undefined}
        headOdds={controlSettings.combatMode!=='realtime3d'?stoneOdds(game,'head'):undefined}
        onThrowRelease={handleThrowRelease}
        onThrowCancel={handleThrowCancel}
        jumpOff={!(controlSettings.combatMode==='realtime3d'||controlSettings.cameraMode==='free3d'||crackAhead(game))}
      />

      {vigil&&game.catBond&&<CatVigil level={vigil} name={game.catBond.name} coat={game.catBond.coat} onClose={()=>setVigil(null)}/>}
      {catInfo&&canInspectCat&&<FriendlyCatInfo state={game} actions={catActions} onClose={()=>setCatInfo(false)}/>}

      {isCellaPlaytest()&&<a href="./editor.html#cella" style={{position:'fixed',top:6,right:8,zIndex:10000,background:'#19140f',border:'1px solid #b49663',padding:'6px 12px',color:'#f5dfb4',fontSize:12}}>Test Celly · zpět do editoru</a>}
      {/* ── PAUSE MODAL ───────────────────────────────────────────────────── */}
      {game.mode === 'paused' && (
        <PauseMenu
          place={currentFloor.name}
          state={game}
          controls={controlSettings}
          onControls={changeControlSettings}
          audio={audioRef.current}
          sound={audioSettings}
          onSound={changeAudioSettings}
          onUnlock={unlockAudio}
          showSave={!isCellaPlaytest()&&readStartMode()!=='cave-dev'}
          linked={!!linked}
          onLeaveAdmin={ADMIN?leaveAdmin:undefined}
          onLoaded={continueRun}
          onResume={togglePause}
          onRestart={() => isCellaPlaytest()?window.location.reload():restartRun(seed)}
          onNewRun={() => isCellaPlaytest()?window.location.reload():restartRun(1400 + Math.floor(Math.random() * 900))}
          onTitle={() => isCellaPlaytest()?window.location.assign('./editor.html#cella'):setGame(awaitWorld(createInitialGameState(seed, false)))}
        />
      )}

      {/* ── GAME OVER / VICTORY MODAL ─────────────────────────────────────── */}
      {game.mode === 'gameover' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="ap05-dialog w-full max-w-md border border-[#c5a059] bg-[#1a1410] p-7 text-center shadow-2xl" role="dialog" aria-modal="true" aria-label="Výsledek výpravy">
            <ItemIcon className="ap05-result-icon" name={game.outcome==='victory'||(game.outcome==='returned'||game.outcome==='retreat')?'chronicle':'bandage'}/>
            <h2 className="font-display text-2xl font-semibold tracking-wider text-[#f4e6ca] uppercase">
              {game.outcome === 'victory' ? 'Výprava završena' : (game.outcome==='returned'||game.outcome==='retreat')?'Vrátil ses živý':'Návrat do Infirmaria'}
            </h2>
            <p className="mt-2 text-sm text-[#cfc1a8]">
              {game.outcome === 'victory'
                ? 'Prozkoumal jsi podzemí až k zapečetěné bráně 3. patra a vracíš se do Scriptoria se vzácnými nálezy.'
                : (game.outcome==='returned'||game.outcome==='retreat') ? 'Bezpečně jsi dorazil do Foculu. Výsledek a nalezené věci zůstávají zaznamenány.'
                : `Dostali jste se nahoru, ale jste na konci sil. Nálezy zůstaly dole. Jsi vyčerpaný a vyhladovělý, ${game.party.havel.name} zůstane v Infirmariu ${game.injuryDays === 1 ? '1 den' : '2 dny'}.`}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#c5a059]/25 py-3 font-mono-num text-xs">
              <div>
                <div className="text-[#a5957d]">Kroky</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">{game.steps}</div>
              </div>
              <div>
                <div className="text-[#a5957d]">Antimonit</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">
                  {buildExpeditionResult(game)?.items?.antimony ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[#a5957d]">Úroveň</div>
                <div className="mt-0.5 text-base font-semibold text-[#f4e6ca]">
                  Lvl {game.party.player.level}
                </div>
              </div>
            </div>
            <p className="mt-4 text-xs text-[#a5957d]">Výprava: {game.expeditionId??'bez identifikátoru'} · lokální záznam, nikoli připsaná odměna.</p>
            {!isCellaPlaytest()&&buildExpeditionResult(game)&&<button type="button" className="mt-3 border border-[#c5a059] px-4 py-2 text-xs text-[#f4e6ca]" onClick={()=>{const r=buildExpeditionResult(game);if(r)downloadResult(r);}}>Exportovat výsledek JSON</button>}
            {ADMIN ? (
              <button type="button" className="mt-6 border border-[#c5a059] px-4 py-2 text-xs text-[#f4e6ca]" onClick={leaveAdmin}>Zpět do hry</button>
            ) : linked ? (
              <p className="mt-6 text-sm text-[#cfc1a8]">Výsledek přebírá Scriptorium.</p>
            ) : (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => isCellaPlaytest()?window.location.reload():restartRun(1400 + Math.floor(Math.random() * 900))}
                className="font-display cursor-pointer border border-[#c5a059] bg-[#6e241b] px-5 py-2.5 text-xs font-semibold tracking-widest text-[#f7ecd7] uppercase hover:bg-[#822c21]"
              >
                Nová výprava (nová žíla)
              </button>
              <button
                type="button"
                onClick={() => isCellaPlaytest()?window.location.reload():restartRun(seed)}
                className="cursor-pointer border border-[#c5a059]/40 bg-[#241c16] px-4 py-2.5 text-xs text-[#e2d4bc] hover:border-[#c5a059]"
              >
                Znovu stejná mapa
              </button>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
