import {SILVA_WEST,SILVA_CAVE,SILVA_BANK,isSilvaWest,isSilvaCave,inSilvaWest,inSilvaCave,silvaGround} from './silvaOccidentalisData';
import {createBeakModel,disposeBeakModel} from './beakModels';
import {BEAK_THINGS,beakThingsOn} from './beakThings';
import {buildSilvaCave} from './silvaOccidentalisView';
import {buildLand} from './landView';
import {openBorder,seamShift} from './seams';
import {PALUS,PALUS_TUNNEL,BANK,PALUS_WATER,inPalus,inPalusTunnel,isPalus,isPalusTunnel,palusGround} from './palusData';
import {addPalusBankSign,addPalusGalleryView,buildPalusTunnel} from './palusView';
import { LACUS,inLacus,isLacusMap,LACUS_CRYPT,LACUS_OAK,LACUS_WATER_Y,lacusPortalPresent,lacusGround } from './lacusData';
import {buildLacus} from './lacusView';
import {MeleeSlashVisuals} from './melee/MeleeSlashVisuals';
import {evaluateMeleePose, getMeleeTimings, GUARD_POSES, type WeaponPose6D} from './meleeCombat';
import {meleeWeapon, meleeWeaponId} from './meleeAdapter';
import type {WeaponId, MeleeAttackMode} from './types';
import {cellaLayoutKey,cellaSlot} from './cellaLayout';
import {MuscaRayIndex} from './muscaRayIndex';
import {HOUSE_LIGHT,houseLight,lampGain} from './houseLight';
import {MuscaVision,muscaVerticalFov} from './muscaVision';
import {AraneaVision} from './araneaVision';
import {createWebWrap} from './webWrap';
import type {FlyHit} from './muscaMotion';
import {initialOlomoucAtmosphere,type TitleAtmosphere} from './titleAtmosphere';
import {ReliefTravel,poolEye} from './reliefView';
import {TowerTravel,floorOf,floorSpot,towerLamp,type FloorId} from './churchTower';
import {onLevel} from './world/caveLevels';
import {CAVE_POOL} from './world/caveRelief';
import {computeSky,skyDay,lightning,type Sky} from './sky';
import type {DrawStats} from './frameMeter';
import {createFallingWeather,fogDensity,outdoorDressing,outdoorLight,paintSkyDome,skyDirection} from './outdoorSky';
import {buildSilvaForest} from './silvaRenderer';
import {SpiderModel} from './spiderModel';
import {isSpider} from './spiderNest';
import {createSpiderWeb} from './spiderWeb';
import {FriendlyCatModel} from './friendlyCatModel';
import {CatStage,EmptyBody} from './catStage';
import {CAT_POWERS} from './catPowers';
import {HERO_STAND} from './hero';
import {FirstPersonWeapons} from './firstPersonWeapons';
import {WEAPON_HOLD} from './weaponModels';
import {HandTorch} from './handTorch';
import {swimming} from './swim';
import {mergeStatic} from './mergeStatic';
import {createIce,createIceMaterial,createKettle,createWashBasin,BASIN_LIFT,DROP_BOTTOM,DROP_TOP} from './waterProps';
import {BASINS} from './water';
import type {DripSplash} from './audio/events';
import {buildPrecinct,type PrecinctVisual} from './precinctView';
import {OutdoorRayIndex} from './outdoorRayIndex';
import {dryFrom} from './churchView';
import {PLAN,PRECINCT,SCRUB,cutScrub,onMap} from './precinctData';
import {PONDS,groundAt,pondAt,slope} from './ponds';
import {terrainHeight} from './ground';
import {yardSolids} from './physicsYard';
import {buildPhysicsYard} from './physicsYardVisual';
import {StoneView} from './stoneView';
import {WING,CELLA,CELLA_ROSE,CELLA_WINDOW,inCella} from './monasteryData';
import {holeAxis} from './catWays';
import {dressCat} from './friendlyCatCoat';
import {localFriendlyCat} from './friendlyCat';
import {CAVE_PICKAXE,BREACH,SANCTUM} from './world/caveData';
import {hasSanctum} from './sanctum';
import {createSanctumVisual} from './sanctumVisual';
import {createBreachVisual} from './breachVisual';
import {createMonasteryExterior,exteriorRoofMaterial,monasteryFootprint,monasteryTreeClearance,MONASTERY_EXTERIOR} from './monasteryExterior';
import {isSlingReady} from './slingSystem';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {getTile,getLocationInfo,tileAt} from './world/worldStore';
import {VECTORS} from './world/coords';
/**
 * WebGL 3D Gothic Vaulted Pixel-Art Dungeon Renderer ("Sanctus Carbunculus 3D")
 * Pure Three.js engine (zero React dependencies):
 *  - True 3D pointed Gothic groin vaults (křížová žebrová klenba), chamfered stone ribs,
 *    carved keystone bosses (svorníky), and wall pilasters (přípory).
 *  - Real tangent-space Normal-Mapped & Roughness-Mapped pixel-art stone textures
 *    illuminated by a flickering 3D right-hand iron-caged torch + dynamic world sconces.
 *  - True 3D volumetric fog (FogExp2) + silky drifting floor vapor (zero dot-screen grids).
 *  - Outdoor Floor 0 Chronicon 3D twilight grove with composite 3D hawthorn trees,
 *    mossy monastery wall, glowing 3D Boží muka lantern, crescent moon & Olomouc spires.
 *  - Low-res crisp pixel-art WebGL framebuffer (~270–300p logical height, nearest upscale),
 *    Diffuse-only lighting, ACESFilmic tone mapping, and strict
 *    software-WebGL pacing (isSoftwareGl + gl.fenceSync afterDraw).
 */

import * as THREE from 'three';
import { makeMatte,matteTree,allowSubtleMetalReflection,applyPixelLightRamp } from './matteMaterial';
import {CaveCreatureModel,isCaveModelArt} from './caveCreatureModel';
import {remainsHere} from './remains';
import {questMarks} from './quests/questProgress';
import {createQuestPeg,pegPosition,type QuestPeg} from './questMarkerView';
import {createDeath,disposeDeath,updateDeath,SETTLED,type Death} from './remainsView';
import { FireGuardianFlames } from './fireGuardianVisual';
import { enemySight, awarenessOf } from './enemyRoaming';
import { SmugglerVitModel } from './smugglerVitModel';
import {WingedVision} from "./wingedVision";
import {isWingedSpell} from "./winged";
import {WingedModel} from './wingedModel';
import {wingedSpell,isWingedFriend,dormantWinged} from './winged';
import {FOE_FLIGHT,flyFoe,foeHeight} from './wingedFlight';
import {FlyModel} from './flyModel';
import {FLY_PET,isFriendlyFly} from './flyPet';
import {FRIENDLY_SPIDER_SIZE,isCellaSpider} from './cellaSpider';
import {StoneGiantModel} from './stoneGiantModel';
import {WolfModel} from './wolfModel';
import {WraithModel} from './wraithModel';
import {namedModel,type ActorContact} from './bestiaryLocomotion';
import { DungeonSpriteAtlas,spriteCell,type DungeonSprite } from './dungeonSprites';
import {
  CELL_SIZE,
  createAlcoveChestGroup,
  createBoziMukaShrineGroup,
  createContactShadowTexture,
  createDecorativeBarrelGroup,
  createEnemyCrateGroup,
  createHangingLanternGroup,
  createLooseBrickGroup,
  createCatFind,
  createCatHoleWallGeometry,
  createCatLever,
  createCatTally,
  createCatTunnel,
  createGothicDiagonalRibGeometry,
  createGothicGateGroup,
  createGothicGroinVaultGeometry,
  createGothicTransverseArchGeometry,
  createHatchLadderGroup,
  createInscriptionLecternGroup,
  createPilasterMeshGroup,
  createPixelDataTexture,
  createSoftMistTexture,
  createStoneStairsGroup,
  createWallSconceGroup,
  createNormalAndRoughnessTextures,
  SharedPropMaterials,
  VAULT_RISE,
  WALL_HEIGHT,
} from './gothicVaultGeo';
import {
  buildNativeSmugglerSprite,
  buildNativeWolfSprite,
  buildNativeWraithSprite,buildNativeFireGuardianSprite,
  buildNativeWingedSprite,buildNativeGiantFlySprite,buildNativeSpiderSprite,buildNativeGiantRatSprite,buildNativeGiantSnakeSprite,buildNativeGiantToadSprite,
} from './nativePixelSprites';
import { PALETTE_U32 } from './pixelPalette';
import { ART_MATERIAL_SIZE, loadAuthoredMaterials, markSecretStone, mirrorMaterial, jointedRibMaterial } from './authoredMaterials';
import { AuthoredProps, loadPropSurfaces } from './authoredProps';
import { torchAppearance,torchFlicker } from './torchAppearance';
import {TorchWetReflection} from './torchWetReflection';
import {fireMotion,enemyVisualState} from './atmosphereStyle';
import {combatSoundTrace} from './audio/combatTrace';
import {cracksOn,crackSquares} from './cracks';
import {createCrackAssets} from './crackMesh';
import {enemyTracks} from './enemyTracks';
import { FoliageBatch, FoliageKind, FoliagePlacement, FoliageSet, buildFoliageBatches, faceFoliage, loadCryptSurfaces, loadOutdoorSurfaces, loadFoliageSet, loadTwilightSky, waterOffsets } from './authoredEnvironment';
import { createCryptSarcophagus, createPuddleGeometry, createSealedCryptGate, createOutdoorHatch, createGroveShrine, createAbandonedPickaxe } from './environmentGeometry';
import { createMoonDisc } from './skyPaint';
import { AUTHORED_ENEMY_IDS, AUTHORED_ENEMY_LABELS, EnemyArtId, EnemyFrameSet, enemyArtId, enemyAttackMotion, enemyWalkMotion, loadAuthoredEnemySet } from './authoredEnemies';
import { buildPixelAtlas, PixelAtlas, PixelSprite, TEX_SIZE } from './pixelTextures';
import { DIR_TO_RAD, isSolidRayWall, SmoothCamera, stepCameraTowards } from './raycasterMath';
import { FreeCameraPose } from './freeLook';
import { ViewportAnimState } from './viewportAnimState';
import { itemDef } from './itemCatalog';
import { DungeonEnemy, DungeonTile, EnemySpriteId, FloorMap, GameState, WorldContainer,isAnimalEnemy, type EnemyIntentKind } from './types';
import { loadMonasteryArt, MonasteryArt } from './monasteryArt';
import { buildMonasteryLevel, HomeVisual } from './monasteryGeometry';
import { createHouseViews, houseFootprint } from './portalViews';
import {applySkyToView} from './portalViews';
import { createStairDown, createStairUp, stairSide, stairYaw, type StairLamp, type Way } from './stairwell';
import { passageTwin } from './wellPassage';
import { infillVisualTwin } from './connectors';
import {GALLERY} from './galleryData';
import {UNDERCROFT,DOOR,CABINET,doorOpen,stairDistance,stairEyeGround,stairShift,stairSpot,stairTilt,stairTorch,undercroftGround} from './undercroft';
import {buildUndercroft,type UndercroftVisual} from './undercroftView';
import { createGothicStoneTextures, gothicFloorAO, gothicWallAO, gothicVaultAO, GOTHIC_LIGHT_OFFSET, GOTHIC_TORCH_Z, type GothicStone } from './gothicPolish';
import {springFacing} from './world/caveSprings';

interface WorldLightAnchor {
  x: number;
  y: number;
  z: number;
  color: number;
  baseIntensity: number;
  distance: number;
  phase: number;
  kind: 'sconce' | 'shrine' | 'crimson' | 'moon';
}

interface EnemyBillboardNode {
  id: string;
  spriteId: EnemySpriteId;
  artId: EnemyArtId;
  walkFromX:number; walkFromZ:number; walkToX:number; walkToZ:number; walkStartedAt:number;
  /** A winged foe's height over the floor and when it was last moved (wingedFlight.ts). */
  wingY?:number; wingAt?:number;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  baseH: number;
  baseW: number;
  fire?: FireGuardianFlames;
  vitModel?: SmugglerVitModel;
  wolfModel?: WolfModel;
  wraithModel?: WraithModel;
  spiderModel?: SpiderModel;
  web?:ReturnType<typeof createWebWrap>;
  caveModel?: CaveCreatureModel; giantModel?:StoneGiantModel; flyModel?:FlyModel|WingedModel;
  lastIntentIndex: number;
  attackStartedAt: number;
  vitAttackKind?:EnemyIntentKind;
  deathStartedAt: number | null;
  death?: Death;
  smoke: THREE.Mesh[];
  traces: THREE.Mesh;
  tell: THREE.Mesh;
  windupRing: THREE.Mesh;
  windupRingMat: THREE.MeshBasicMaterial;
  lastRtState?: string;
  lastFxId:number;
  blocked:boolean;
}

interface MistRibbon {
  sprite: THREE.Sprite;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

interface AnimatedFlameNode {
  mesh: THREE.Object3D;
  baseScaleY: number;
  phase: number;
}

type SpriteFrameSet = EnemyFrameSet;

/** Detect SwiftShader / software WebGL without leaving an extra context open */
function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return true;
  }
}

function hashTile(x: number, y: number, salt: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Pre-allocated scratch vectors (zero per-frame GC allocations!) */
const _vBody=new THREE.Vector3();
const _vLook = new THREE.Vector3();
/** Creatures that stand about knee high. */
const LOW_FOES: ReadonlySet<string> = new Set(['giant_rat','giant_toad','giant_snake','spiderling','spider_mother','wolf']);
const _sconceTint=new THREE.Color(0xffc17b);
const _sky=new THREE.Color();
/** How far the camera reaches from the head of the church's tower. */
const HIGH_FAR=170;
const _vPos = new THREE.Vector3();
const _vLightSort: { anchor: WorldLightAnchor; distSq: number }[] = [];

export class Dungeon3DRenderer {
  public readonly domElement: HTMLCanvasElement;
  public readonly isSoftwareGl: boolean;

  private monasteryArt: MonasteryArt | null = null;
  private monasteryVisual: HomeVisual | null = null;
  private yardGroup:THREE.Group|null=null;
  private cellaViews:{inside:THREE.Object3D[];outside:THREE.Object3D[]}|null=null;
  private views:THREE.Group[]=[];
  private skyAt:{from:TitleAtmosphere|undefined;minute:number;sky:Sky}|null=null;
  /** The sky changes slowly: worked out once a minute, or when the weather or the preview changes. */
  private skyNow(atmosphere?:TitleAtmosphere):Sky{
    const minute=Math.floor(Date.now()/60000),kept=this.skyAt;
    if(kept&&kept.from===atmosphere&&kept.minute===minute)return kept.sky;
    const sky=computeSky(atmosphere??initialOlomoucAtmosphere(),skyDay(atmosphere,new Date(),typeof window==='undefined'?'':window.location.search));
    this.skyAt={from:atmosphere,minute,sky};
    return sky;
  }
  /** What the sky has to touch by hand in the open, and the heaven above it. */
  private outdoor:{dress:ReturnType<typeof outdoorDressing>;falling:ReturnType<typeof createFallingWeather>;moon:THREE.Object3D|null}|null=null;
  private wasUnder=false;
  private diveGlance=0;
  /** The tilt of the grid view along the stair under the church. */
  private flightGlance=0;
  private readonly deepColor=new THREE.Color();
  private readonly waterTint=new THREE.Color();
  private dome:{key:string;texture:THREE.Texture}|null=null;
  private skyDome(sky:Sky):THREE.Texture|null{
    if(this.dome?.key===sky.key)return this.dome.texture;
    const texture=paintSkyDome(sky,(this.skyArt?.image as CanvasImageSource|undefined)??null);
    if(!texture)return null;
    this.dome?.texture.dispose();this.dome={key:sky.key,texture};
    return texture;
  }
  private dressOutdoors(group:THREE.Group,sky:Sky):void{
    const fire=[...this.authoredProps.sharedMaterials,this.propMats.flameCore,this.propMats.flameOuter];
    const dress=outdoorDressing(group,new Set<THREE.Material>(fire));
    const falling=createFallingWeather();group.add(falling.root);
    const moon=(this.skyline??group).getObjectByName('sky-moon')??null;
    this.outdoor={dress,falling,moon};
    const dome=this.skyDome(sky);if(dome)this.scene.background=dome;
    if(this.scene.fog instanceof THREE.FogExp2){this.scene.fog.color.setHex(sky.horizon);this.scene.fog.density=fogDensity(sky);}
  }
  /** The piece of sky seen up a ladder from below follows the same sky. */
  private hatches:{sky:THREE.MeshBasicMaterial[];tree:THREE.MeshBasicMaterial[]}={sky:[],tree:[]};
  private findHatches(group:THREE.Group):void{
    this.hatches={sky:[],tree:[]};
    group.traverse(o=>{if(o.name==='hatch-sky'||o.name==='hatch-tree')this.hatches[o.name==='hatch-sky'?'sky':'tree'].push((o as THREE.Mesh).material as THREE.MeshBasicMaterial);});
  }
  private showHatches(sky:Sky):void{
    if(!this.hatches.sky.length&&!this.hatches.tree.length)return;
    const dome=this.skyDome(sky);
    if(dome)for(const m of this.hatches.sky){m.map=dome;m.color.setHex(0xffffff);}
    for(const m of this.hatches.tree)m.color.setHex(sky.tint).multiplyScalar(Math.min(1,sky.brightness*.8));
  }
  private leaveOutdoors():void{
    this.outdoor?.dress.restore();this.outdoor?.falling.dispose();this.outdoor=null;
  }
  private precinctVisual: PrecinctVisual | null = null;
  private undercroftVisual: UndercroftVisual | null = null;
  private foculusHatch: THREE.Group | null = null;
  private breachVisual:ReturnType<typeof createBreachVisual>|null=null;
  private sanctumVisual:ReturnType<typeof createSanctumVisual>|null=null;
  private readonly exteriorRoof=exteriorRoofMaterial();
  private hatchRaycaster = new THREE.Raycaster();
  private readonly catModel=new FriendlyCatModel();
  /** Lowers the cat into a pond without touching what the cat does itself. */
  private readonly catLift=new THREE.Group();
  private groundY=0;private groundFall=0;private groundFloor=Number.NaN;
  private readonly relief=new ReliefTravel();private readonly tower=new TowerTravel();private towerRelief:string|undefined;private dryWater:{fog:number;fogColor:THREE.Color;back:THREE.Color|THREE.Texture|null}|null=null;
  private readonly catStage=new CatStage(this.catModel.root);
  private readonly emptyBody=new EmptyBody();
  private catPetted:boolean|null=null;
  private readonly catRaycaster=new THREE.Raycaster();
  private readonly renderer: THREE.WebGLRenderer;
  private muscaVision: MuscaVision|null=null;
  private araneaVision: AraneaVision|null=null;
  private wingedVision:WingedVision|null=null;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private chestGlance = 0;
  private stepBack = 0;
  private lowGlance = 0;
  /** Whose body, ectoplasm or ash is on screen; their loot needs no bundle of its own. */
  private bodyIds = new Set<string>();
  private questPegs=new Map<string,QuestPeg>();
  private sceneTime = 0;

  private readonly atlas: PixelAtlas;
  private readonly propMats: SharedPropMaterials;
  private readonly ribArtMat: THREE.MeshStandardMaterial;
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];

  // Shared surface PBR materials (normal-mapped pixel-art stone!)
  private readonly cellarWallMats: THREE.MeshStandardMaterial[] = [];
  private readonly cryptWallMats: THREE.MeshStandardMaterial[] = [];
  private readonly cellarFloorMats: THREE.MeshStandardMaterial[] = [];
  private readonly cryptFloorMats: THREE.MeshStandardMaterial[] = [];
  private readonly forestFloorMats: THREE.MeshStandardMaterial[] = [];
  private readonly secretWallMat: THREE.MeshStandardMaterial;
  private readonly cellarSecretWallMat: THREE.MeshStandardMaterial;
  private readonly sealedDeepMat: THREE.MeshStandardMaterial;
  private readonly waterFloorMat: THREE.MeshStandardMaterial;
  private readonly gasFloorMat: THREE.MeshStandardMaterial;
  private readonly hatchDownFloorMat: THREE.MeshStandardMaterial;
  private readonly cellarVaultMat: THREE.MeshStandardMaterial;
  private readonly cryptVaultMat: THREE.MeshStandardMaterial;
  private readonly chalkMat: THREE.MeshBasicMaterial;
  private readonly outdoorMossWallMat: THREE.MeshStandardMaterial;
  private readonly cryptRibMat:THREE.MeshStandardMaterial;
  private readonly cryptSpandrelMat:THREE.MeshStandardMaterial;
  private readonly puddleMat:THREE.MeshStandardMaterial;
  private readonly groveGroundMat:THREE.MeshStandardMaterial;
  private readonly groveCopingMat:THREE.MeshStandardMaterial;
  private foliageArt:FoliageSet|null=null;
  private skyArt:THREE.Texture|null=null;
  private foliageBatches:FoliageBatch[]=[];
  public readonly artReady:Promise<{missing:string[]}>;
  private readonly artFailures=new Set<string>();
  private cryptArtReady=false;
  private groveArtReady=false;

  // Shared vault geometries
  private readonly vaultWebGeo: THREE.BufferGeometry;
  private readonly diagRibGeoA: THREE.BufferGeometry;
  private readonly diagRibGeoB: THREE.BufferGeometry;
  private readonly transArchGeo: THREE.BufferGeometry;
  private readonly keystoneGeo: THREE.BufferGeometry;
  private readonly wallPlaneGeo: THREE.PlaneGeometry;
  private readonly spandrelPlaneGeo: THREE.PlaneGeometry;
  private readonly floorPlaneGeo: THREE.PlaneGeometry;
  private readonly aoFloorGeos=new Map<number,THREE.PlaneGeometry>();
  private readonly aoWallGeo=gothicWallAO(CELL_SIZE,WALL_HEIGHT+.06);
  private readonly catWallGeo=createCatHoleWallGeometry(CELL_SIZE,WALL_HEIGHT+.06);
  private readonly clutterAtlas=new DungeonSpriteAtlas();
  private readonly impactCards=this.clutterAtlas.batch(Array.from({length:10},()=> 'stone_dust' as const));
  private readonly impactDummy=new THREE.Object3D();
  private readonly projectileCard=this.clutterAtlas.batch(['cave_stone']);
  private readonly stoneView=new StoneView();
  private readonly trailCards=this.clutterAtlas.batch(Array.from({length:28},()=> 'bone' as const));
  private readonly smokeCards=this.clutterAtlas.batch(Array.from({length:6},()=> 'smoke_clump' as const),false,true);
  private trailState:GameState|null=null;

  // Shared particle/effect textures
  private readonly mistTex: THREE.CanvasTexture | null;
  private readonly contactShadowTex: THREE.CanvasTexture | null;

  // Sprite frame textures (smuggler, wolf, wraith)
  private readonly staticSpiderWebs=new Map<string,ReturnType<typeof createSpiderWeb>>();
  private readonly spriteSets: Record<EnemyArtId, SpriteFrameSet>;

  // Lighting rig
  private readonly hemiLight: THREE.HemisphereLight;
  private cellaCosy=0;
  private readonly moonDirLight: THREE.DirectionalLight;
  private readonly torchLight: THREE.PointLight;
  private readonly wetReflection=new TorchWetReflection();
  private readonly worldLightPool: THREE.PointLight[] = [];

  // First-person camera attachments (torch & combat weapons)
  private readonly handTorch: HandTorch;
  private readonly authoredProps: AuthoredProps;
  private readonly weaponContainer: THREE.Group;
  private readonly weaponRig: FirstPersonWeapons;
  private readonly meleeVisuals: MeleeSlashVisuals;
  private readonly meleeSample = new THREE.Object3D();
  private meleePose: WeaponPose6D = {...GUARD_POSES.slash_right};
  private meleeSampleWeapon: WeaponId = 'dagger';
  private meleeSampleMode: MeleeAttackMode = 'slash_right';
  private meleeTrailIntensity=0;
  private meleeVisualKey='';
  private meleePoseKey='';
  private meleeStrikeSerial=0;
  /** 0 with the weapon in the hand, 1 with it put away. */
  private putAway = 0;
  private wasStruck = false;

  // Ambient floating ember particles
  private readonly emberPoints: THREE.Points;
  private readonly emberPosAttr: THREE.BufferAttribute;
  private readonly emberSeeds: Float32Array;
  private readonly dustPoints: THREE.Points;
  private readonly dustPosAttr: THREE.BufferAttribute;
  private readonly dustSeeds: Float32Array;


  // Dynamic level scene containers
  private levelGroup: THREE.Group | null = null;
  private flyIndexRoot:THREE.Object3D|null=null;
  private flyIndex:MuscaRayIndex|null=null;
  private flyRay=new THREE.Raycaster();
  private readonly sitterEyes=new THREE.Matrix4();
  /** The eyes are out over the grounds (outdoorFlight.ts): they see far, and the grounds themselves are in the way. */
  public aloft=false;
  /** The eyes have left the house by the window: nothing of the house is drawn with them. */
  public away=false;
  /** The floor that stands built now. */
  private builtFloor:number|null=null;
  private outdoorIndex:OutdoorRayIndex|null=null;
  /** Only stable indoor mesh geometry, and the grounds for eyes that fly over them. Dynamic cave meshes are streamed; they
   * keep the safe legacy flight envelope. Never before the floor asked about is the one that is built. */
  public muscaGeometry(state:GameState):boolean{
    return !!this.levelGroup&&state.floor!==3&&state.floor===this.builtFloor&&(!getLocationInfo(state).isOutdoors||this.aloft&&state.floor===PRECINCT);
  }
  /** Prepare once on possession, not on the first movement frame. */
  public prepareMuscaGeometry(state:GameState):void{
    if(!this.muscaGeometry(state))return;
    if(state.floor===PRECINCT){if(this.outdoorIndex?.root!==this.levelGroup)this.outdoorIndex=new OutdoorRayIndex(this.levelGroup!);return;}
    const root=this.levelGroup!.getObjectByName('monastery-static')??this.levelGroup!;
    if(this.flyIndexRoot!==root){
      root.updateWorldMatrix(true,true);const meshes:THREE.Mesh[]=[];
      root.traverseVisible(o=>{if((o as THREE.Mesh).isMesh){const m=o as THREE.Mesh,materials=Array.isArray(m.material)?m.material:[m.material];if(materials.some(v=>!v.transparent&&v.visible))meshes.push(m);}});
      this.flyIndex=new MuscaRayIndex(meshes);this.flyIndexRoot=root;
    }
  }
  public muscaProbe(state:GameState,origin:THREE.Vector3,dir:THREE.Vector3,distance:number):FlyHit|undefined{
    if(!this.muscaGeometry(state))return;
    this.prepareMuscaGeometry(state);
    this.flyRay.set(origin,dir);this.flyRay.near=.001;this.flyRay.far=distance;
    const h=(state.floor===PRECINCT?this.outdoorIndex!:this.flyIndex!).intersect(this.flyRay).find(h=>!!h.face);
    if(!h?.face)return;
    const normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
    if(normal.dot(dir)>0)normal.negate();return {point:h.point.clone(),normal,distance:h.distance};
  }
  /** Nearby real flame anchors, used by the winged roost controller. */
  public wingedFire(at:THREE.Vector3):THREE.Vector3|undefined{
    let best:THREE.Vector3|undefined,d=2.2;
    const take=(p:THREE.Vector3)=>{const r=p.distanceTo(at);if(r<d){best=p;d=r;}};
    for(const light of this.worldLights)if(light.kind==='sconce'&&light.baseIntensity>0)take(new THREE.Vector3(light.x,light.y,light.z));
    if(this.torchLight.visible&&this.torchLight.intensity>0)take(this.torchLight.getWorldPosition(new THREE.Vector3()));
    return best;
  }
  private caveRenderer:CaveChunkRenderer|null=null;
  private readonly warmedApertures=new WeakSet<THREE.Group>();
  private apertureWarmPending=false;

  private enemyGroup: THREE.Group;
  private enemyNodes = new Map<string, EnemyBillboardNode>();
  private readonly guardianLight=new THREE.PointLight(0xff8a36,0,6.5,2);
  private containerGroup: THREE.Group;
  /** What lies within a jackdaw's reach, and what is held in its beak (game/beakThings.ts). */
  private readonly beakNodes=new Map<string,THREE.Group>();
  private containerNodes = new Map<string, { group: THREE.Group; looted: boolean; glint: THREE.Object3D | null }>();
  private readonly crateNodes = new Map<string, THREE.Group>();
  private worldLights: WorldLightAnchor[] = [];
  private mistRibbons: MistRibbon[] = [];
  private drips:{mesh:THREE.Mesh;phase:number;splash:DripSplash;cycle?:number}[]=[];
  private splashes:DripSplash[]=[];
  private iceGroup:THREE.Group|null=null;
  private iceSignature='';
  private iceAssets:{geo:THREE.PlaneGeometry;mat:THREE.MeshStandardMaterial}|null=null;
  private animatedFlames: AnimatedFlameNode[] = [];
  private lastLevelSignature = '';

  // Smooth grid camera
  private cam: SmoothCamera = {
    x: 3.5,
    y: 8.5,
    angle: DIR_TO_RAD[0],
    bobPhase: 0,
    bobAmp: 0,
    floorId: -99,
  };
  private _isCameraMoving = false;
  private viewportW = 640;
  private viewportH = 360;
  private disposed = false;

  constructor() {
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.domElement = this.renderer.domElement;
    this.domElement.style.width = '100%';
    this.domElement.style.height = '100%';
    this.domElement.style.display = 'block';
    this.domElement.style.imageRendering = 'pixelated';

    this.scene = new THREE.Scene();
    this.catLift.add(this.catModel.root);this.scene.add(this.catLift);
    this.scene.add(this.emptyBody.root);
    this.scene.background = new THREE.Color(0x0b0e1d);
    this.scene.fog = new THREE.FogExp2(0x0b0e1d, 0.088);

    // No studio/radiance dome: every scene is lit by its actual diffuse lights.
    this.scene.environment = null;

    this.camera = new THREE.PerspectiveCamera(64, 16 / 10, 0.12, 85);
    this.scene.add(this.camera);

    // Build unified 128x128 pixel-art atlas & derived normal/roughness PBR maps
    this.ownedMaterials.push(this.exteriorRoof);if(this.exteriorRoof.map)this.ownedTextures.push(this.exteriorRoof.map);
    this.atlas = buildPixelAtlas();
    const aniso = this.isSoftwareGl ? 1 : 4;

    const makeTexturedStoneMat = (
      pixels: Uint32Array,
      normalStrength: number,
      metalness = 0.04,
      emissiveHex = 0x000000,
      emissiveInt = 0
    ): THREE.MeshStandardMaterial => {
      const map = createPixelDataTexture(pixels, TEX_SIZE, TEX_SIZE, true, true, aniso);
      const { normalMap, roughnessMap } = createNormalAndRoughnessTextures(
        pixels,
        TEX_SIZE,
        TEX_SIZE,
        normalStrength,
        aniso
      );
      this.ownedTextures.push(map, normalMap, roughnessMap);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map,
        normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap,
        roughness: 0.92,
        metalness,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt,
      });
      this.ownedMaterials.push(mat);
      return makeMatte(mat);
    };

    for (const v of this.atlas.stoneWallVariants) {
      this.cellarWallMats.push(makeTexturedStoneMat(v.mip0, 2.8));
    }
    for (const v of this.atlas.cryptWallVariants) {
      this.cryptWallMats.push(makeTexturedStoneMat(v.mip0, 2.9));
    }
    // Four stable parity variants allow authored flagstones to meet at the edges.
    for (let i = 0; i < 4; i++) {
      const v = this.atlas.stoneFloorVariants[i % this.atlas.stoneFloorVariants.length];
      this.cellarFloorMats.push(makeTexturedStoneMat(v.mip0, 2.3));
    }
    for (let i=0;i<4;i++) {
      const v=this.atlas.cryptFloorVariants[i%this.atlas.cryptFloorVariants.length];
      this.cryptFloorMats.push(makeTexturedStoneMat(v.mip0,2.5));
      const f=this.atlas.forestFloorVariants[i%this.atlas.forestFloorVariants.length];
      this.forestFloorMats.push(makeTexturedStoneMat(f.mip0,1.8));
    }

    this.secretWallMat = makeTexturedStoneMat(this.atlas.secretWall.mip0, 3.0);
    this.cellarSecretWallMat = this.secretWallMat.clone();this.ownedMaterials.push(this.cellarSecretWallMat);
    this.sealedDeepMat = makeTexturedStoneMat(this.atlas.sealedDeep.mip0, 3.0, 0.14, 0x450d10, 0.35);
    this.waterFloorMat = makeTexturedStoneMat(this.atlas.waterFloor.mip0, 1.4, 0.25, 0x0c2432, 0.22);
    this.waterFloorMat.roughness = 1;
    this.gasFloorMat = makeTexturedStoneMat(this.atlas.gasFloor.mip0, 2.0, 0.05, 0x163d2c, 0.32);
    this.hatchDownFloorMat = makeTexturedStoneMat(this.atlas.hatchDownFloor.mip0, 2.4, 0.12);
    this.cellarVaultMat = makeTexturedStoneMat(this.atlas.stoneCeil.mip0, 2.6);
    this.cryptVaultMat = makeTexturedStoneMat(this.atlas.cryptCeil.mip0, 2.6);
    this.outdoorMossWallMat = makeTexturedStoneMat(this.atlas.stoneWallVariants[1].mip0, 2.4);
    this.cryptRibMat=makeTexturedStoneMat(this.atlas.cryptWallVariants[0].mip0,2.1);
    this.cryptSpandrelMat=makeTexturedStoneMat(this.atlas.cryptCeil.mip0,2.1);
    this.groveGroundMat=makeTexturedStoneMat(this.atlas.forestFloorVariants[1].mip0,1.5);
    this.groveCopingMat=makeTexturedStoneMat(this.atlas.stoneWallVariants[1].mip0,1.6);
    this.puddleMat=this.waterFloorMat.clone();
    this.puddleMat.transparent=true;
    this.puddleMat.opacity=0.76;
    this.puddleMat.depthWrite=false;
    this.puddleMat.vertexColors=true;
    this.ownedMaterials.push(this.puddleMat);
    this.wetReflection.bind(this.waterFloorMat,'water');
    this.wetReflection.bind(this.puddleMat,'puddle');

    // Chalk X mark floor decal texture
    const chalkTex = this.buildChalkDecalTexture();
    this.ownedTextures.push(chalkTex);
    this.chalkMat = new THREE.MeshBasicMaterial({
      map: chalkTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.ownedMaterials.push(this.chalkMat);

    // Shared composite prop materials (stone ribs, carved pilasters, forged iron, brass, flames)
    const ribBaseTex = createPixelDataTexture(this.atlas.stoneWallVariants[0].mip0, TEX_SIZE, TEX_SIZE, true, true, aniso);
    const ribNR = createNormalAndRoughnessTextures(this.atlas.stoneWallVariants[0].mip0, TEX_SIZE, TEX_SIZE, 2.2, aniso);
    this.ownedTextures.push(ribBaseTex, ribNR.normalMap, ribNR.roughnessMap);

    this.propMats = {
      stoneCarved: new THREE.MeshStandardMaterial({
        color: 0xd0c2ae,
        map: ribBaseTex,
        normalMap: ribNR.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.86,
        metalness: 0.06,
      }),
      stoneDark: new THREE.MeshStandardMaterial({
        color: 0x6f6866,
        map: ribBaseTex,
        normalMap: ribNR.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.92,
        metalness: 0.06,
      }),
      oakWood: new THREE.MeshStandardMaterial({
        color: 0x6d472c,
        roughness: 0.84,
        metalness: 0.05,
      }),
      forgedIron: new THREE.MeshStandardMaterial({
        color: 0x454a54,
        roughness: 0.38,
        metalness: 0.84,
      }),
      brassGold: new THREE.MeshStandardMaterial({
        color: 0xd9a44a,
        roughness: 0.3,
        metalness: 0.88,
        emissive: 0x3b2204,
        emissiveIntensity: 0.25,
      }),
      crimsonCloth: new THREE.MeshStandardMaterial({
        color: 0x822424,
        roughness: 0.88,
        metalness: 0.04,
      }),
      flameCore: new THREE.MeshBasicMaterial({ color: 0xfff5ba }),
      flameOuter: new THREE.MeshBasicMaterial({
        color: 0xff6e1a,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
      }),
      parchment: new THREE.MeshStandardMaterial({
        color: 0xd9c79e,
        roughness: 0.85,
        metalness: 0.02,
        emissive: 0x261d0e,
        emissiveIntensity: 0.16,
      }),
      steelBlade: new THREE.MeshStandardMaterial({
        color: 0xc2ccd6,
        roughness: 0.22,
        metalness: 0.92,
      }),
    };
    allowSubtleMetalReflection(this.propMats.steelBlade);
    this.propMats.steelBlade.roughness=.72;this.propMats.steelBlade.metalness=.22;
    for(const m of Object.values(this.propMats))if((m as THREE.MeshStandardMaterial).isMeshStandardMaterial)makeMatte(m as THREE.MeshStandardMaterial);
    this.ownedMaterials.push(...Object.values(this.propMats));
    this.ribArtMat = this.propMats.stoneCarved.clone();
    this.ownedMaterials.push(this.ribArtMat);

    // Replace the fallback atlas with local, authored textures once decoded.
    // Geometry and game state remain entirely untouched.
    const materialPass=this.applyAuthoredMaterialPass(aniso);

    // Shared Gothic vault geometries
    this.vaultWebGeo = createGothicGroinVaultGeometry(CELL_SIZE, WALL_HEIGHT, VAULT_RISE, 8);
    this.diagRibGeoA = createGothicDiagonalRibGeometry(CELL_SIZE, WALL_HEIGHT, VAULT_RISE);
    this.diagRibGeoB = this.diagRibGeoA.clone();
    this.diagRibGeoB.rotateY(Math.PI / 2);
    this.transArchGeo = createGothicTransverseArchGeometry(CELL_SIZE, WALL_HEIGHT, VAULT_RISE);
    this.keystoneGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.18, 8);
    this.wallPlaneGeo = new THREE.PlaneGeometry(CELL_SIZE, WALL_HEIGHT + 0.06);
    this.spandrelPlaneGeo = new THREE.PlaneGeometry(CELL_SIZE, VAULT_RISE + 0.18);
    this.floorPlaneGeo = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
    this.floorPlaneGeo.rotateX(-Math.PI / 2);
    this.ownedMaterials.push(...this.clutterAtlas.materials);this.ownedTextures.push(this.clutterAtlas.texture);
    this.ownedGeometries.push(this.aoWallGeo,this.catWallGeo,this.impactCards.geometry,this.trailCards.geometry,this.smokeCards.geometry,this.projectileCard.geometry);
    this.projectileCard.visible=false;this.projectileCard.frustumCulled=false;this.scene.add(this.projectileCard);
    this.scene.add(this.stoneView.group);
    this.impactCards.visible=false;this.impactCards.frustumCulled=false;this.impactCards.name='Combat contact particles';this.scene.add(this.impactCards);
    // Smoke is the one translucent layer: the ordinary prop and combat
    // atlas materials remain opaque cutouts. A shared emissive cutout here
    // would look like white cardboard even in total darkness.
    const sourceSmoke=this.smokeCards.material as THREE.MeshBasicMaterial;
    const smokeMaterial=sourceSmoke.clone();smokeMaterial.onBeforeCompile=sourceSmoke.onBeforeCompile;
    smokeMaterial.customProgramCacheKey=sourceSmoke.customProgramCacheKey;smokeMaterial.transparent=true;
    smokeMaterial.depthWrite=false;smokeMaterial.alphaTest=.07;smokeMaterial.opacity=.28;
    this.smokeCards.material=smokeMaterial;this.ownedMaterials.push(smokeMaterial);
    this.trailCards.visible=this.smokeCards.visible=false;this.trailCards.frustumCulled=this.smokeCards.frustumCulled=false;
    this.trailCards.name='Actual enemy territory clues';this.smokeCards.name='Exploration smoke';this.scene.add(this.trailCards,this.smokeCards);
    gothicVaultAO(this.vaultWebGeo,CELL_SIZE,CELL_SIZE);
    this.ownedGeometries.push(
      this.vaultWebGeo,
      this.diagRibGeoA,
      this.diagRibGeoB,
      this.transArchGeo,
      this.keystoneGeo,
      this.wallPlaneGeo,
      this.spandrelPlaneGeo,
      this.floorPlaneGeo
    );

    // Mist & contact shadow soft radial textures
    this.mistTex = createSoftMistTexture();
    this.contactShadowTex = createContactShadowTexture();
    if (this.mistTex) this.ownedTextures.push(this.mistTex);
    if (this.contactShadowTex) this.ownedTextures.push(this.contactShadowTex);

    // Native pixel-art animated enemy frame textures + glowing eye emissive maps
    const nativeSprites:Record<EnemySpriteId,SpriteFrameSet> = {
      smuggler: this.buildSpriteFrameSet(buildNativeSmugglerSprite(), false),
      wolf: this.buildSpriteFrameSet(buildNativeWolfSprite(), true),
      wraith: this.buildSpriteFrameSet(buildNativeWraithSprite(), true),
      fire_guardian: this.buildSpriteFrameSet(buildNativeFireGuardianSprite(),true),
      spider_mother:this.buildSpriteFrameSet(buildNativeSpiderSprite(true),true),
      spiderling:this.buildSpriteFrameSet(buildNativeSpiderSprite(false),true),
      giant_fly: this.buildSpriteFrameSet(buildNativeGiantFlySprite(),false),
      bat:this.buildSpriteFrameSet(buildNativeWingedSprite(true),false),giant_bat:this.buildSpriteFrameSet(buildNativeWingedSprite(true),false),
      jackdaw:this.buildSpriteFrameSet(buildNativeWingedSprite(false),false),giant_jackdaw:this.buildSpriteFrameSet(buildNativeWingedSprite(false),false),
      giant_rat: this.buildSpriteFrameSet(buildNativeGiantRatSprite(),true),
      giant_snake: this.buildSpriteFrameSet(buildNativeGiantSnakeSprite(),true),
      giant_toad: this.buildSpriteFrameSet(buildNativeGiantToadSprite(),true),
      stone_giant: this.buildSpriteFrameSet(buildNativeFireGuardianSprite(),false),
    };
    this.spriteSets={...nativeSprites,miner:nativeSprites.smuggler,cave_dog:nativeSprites.wolf,miner_wraith:nativeSprites.wraith,fire_guardian_olda:nativeSprites.fire_guardian};

    // Lighting rig: cool monastery shadow ambient + dynamic right-hand torch + pooled world sconces
    this.hemiLight = new THREE.HemisphereLight(0x465d91, 0x161426, 0.42);
    this.scene.add(this.hemiLight);

    // Cool moonlight directional light (active outdoors on Floor 0)
    this.moonDirLight = new THREE.DirectionalLight(0xb0c3d9, 0);
    this.moonDirLight.position.set(-8, 18, -14);
    this.scene.add(this.moonDirLight);

    // Heroic right-hand flickering torch PointLight attached to camera!
    this.torchLight = new THREE.PointLight(0xff9a3c, 5.2, 16.5, 1.5);
    this.torchLight.position.set(0.45, -0.05, -0.55);
    if (!this.isSoftwareGl) {
      this.torchLight.castShadow = true;
      this.torchLight.shadow.mapSize.set(512, 512);
      this.torchLight.shadow.bias = -0.002;
    }
    this.camera.add(this.torchLight);

    // Pool of 5 closest world point lights (wall sconces, shrines, Carbunculus glow)
    for (let i = 0; i < 5; i++) {
      const pl = new THREE.PointLight(0xff8e36, 0, 10.5, 1.6);
      pl.visible = false;
      this.scene.add(pl);
      this.worldLightPool.push(pl);
    }

    // First-person 3D weapons rig attached to camera bottom-left
    this.weaponContainer = new THREE.Group();
    this.weaponContainer.position.set(-0.38, -0.34, -0.74);
    this.weaponRig = new FirstPersonWeapons(this.weaponContainer);
    this.meleeVisuals = new MeleeSlashVisuals(this.scene,this.camera);
    this.camera.add(this.weaponContainer);
    this.handTorch = new HandTorch(this.camera, this.weaponRig.material);
    this.authoredProps = new AuthoredProps(this.camera, () => {
      this.lastLevelSignature = ''; // rebuild decorative web/flames once local sprite textures load
    });

    // Subtle rising golden torch embers around corridor (kept clear of camera near plane!)
    const emberCount = 9;
    const emberPositions = new Float32Array(emberCount * 3);
    this.emberSeeds = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      this.emberSeeds[i*3]=Math.sin(i*2.39996);
      this.emberSeeds[i*3+1]=(i*.618034)%1;
      this.emberSeeds[i*3+2]=Math.cos(i*2.39996);
    }
    const emberGeo = new THREE.BufferGeometry();
    this.emberPosAttr = new THREE.BufferAttribute(emberPositions, 3);
    emberGeo.setAttribute('position', this.emberPosAttr);
    emberGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(emberCount*3),3));
    this.ownedGeometries.push(emberGeo);

    const emberMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.0065,vertexColors:true,
      transparent:true,opacity:.91,depthWrite:false,depthTest:false,
      fog:false,toneMapped:false,
      blending: THREE.NormalBlending,
    });
    this.ownedMaterials.push(emberMat);
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.frustumCulled = false;
    this.emberPoints.renderOrder=100.5;
    this.camera.add(this.emberPoints);

    const dustCount = 48;
    const dustPositions = new Float32Array(dustCount * 3);
    this.dustSeeds = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      this.dustSeeds[i * 3] = hashTile(i, 19, 101);
      this.dustSeeds[i * 3 + 1] = hashTile(i, 37, 211);
      this.dustSeeds[i * 3 + 2] = hashTile(i, 73, 307);
    }
    const dustGeo = new THREE.BufferGeometry();
    this.dustPosAttr = new THREE.BufferAttribute(dustPositions, 3);
    dustGeo.setAttribute('position', this.dustPosAttr);
    this.ownedGeometries.push(dustGeo);
    const dustMat = new THREE.PointsMaterial({
      color: 0xe6cfa8,
      size: 0.032,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      fog: true,
    });
    this.ownedMaterials.push(dustMat);
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);


    // Enemy & Deadbody Box containers
    this.enemyGroup = new THREE.Group();
    this.scene.add(this.enemyGroup);
    this.containerGroup = new THREE.Group();
    this.scene.add(this.containerGroup);
    matteTree(this.camera);
    this.artReady=Promise.allSettled([materialPass,this.authoredProps.loading,this.applyAuthoredEnemyPass(),this.applyEnvironmentArtPass(aniso),this.applyMonasteryArtPass(aniso)]).then(results=>{
      if(!this.authoredProps.ready)this.artFailures.add('Pochodeň a výzbroj');
      if(!this.cryptArtReady)this.artFailures.add('Krypta');
      if(!this.groveArtReady)this.artFailures.add('Venkovní terén');
      if(!this.foliageArt)this.artFailures.add('Vegetace');
      if(!this.skyArt)this.artFailures.add('Obloha');
      if(!this.monasteryArt)this.artFailures.add('Foculus');
      if(results.some(r=>r.status==='rejected'))this.artFailures.add('Načítání grafiky');
      this.lastLevelSignature='';
      matteTree(this.camera);
      for(const m of this.ownedMaterials)if((m as THREE.MeshStandardMaterial).isMeshStandardMaterial)makeMatte(m as THREE.MeshStandardMaterial);
      return {missing:[...this.artFailures]};
    });
  }

  /** Discrete brightness bands + Bayer dithering over real point lighting; retains all chroma and depth. */
  private applyPixelLightRamp(mat: THREE.MeshStandardMaterial): void {
    applyPixelLightRamp(mat);
  }

  /** Art pass 01 — update existing materials in place, including meshes already visible. */
  private async applyAuthoredMaterialPass(aniso: number): Promise<void> {
    try {
      const art = await loadAuthoredMaterials();
      if (this.disposed) return;
      const bind = (mat: THREE.MeshStandardMaterial, pixels: Uint32Array, strength: number,
        tint = 0xffffff, roughness = 0.92) => {
        const size = ART_MATERIAL_SIZE;
        const map = createPixelDataTexture(pixels, size, size, true, true, aniso);
        const { normalMap, roughnessMap } = createNormalAndRoughnessTextures(pixels, size, size, strength * 0.28, aniso);
        this.ownedTextures.push(map, normalMap, roughnessMap);
        mat.color.setHex(tint);
        mat.map = map;
        mat.normalMap = normalMap;
        mat.roughnessMap = roughnessMap;
        mat.normalScale.set(0.34, 0.34);
        mat.roughness = roughness;
        mat.metalness = 0.01;
        // A small light-ramp stops smooth PBR highlights from looking photographic.
        this.applyPixelLightRamp(mat);
        mat.needsUpdate = true;
      };
      // A coordinated stone palette for the cellar, without changing its masonry layout.
      const polish = (mat: THREE.MeshStandardMaterial, kind:GothicStone, variant:number, secret=false) => {
        const {map,normalMap,roughnessMap}=createGothicStoneTextures(kind,variant,aniso,secret);
        this.ownedTextures.push(map,normalMap,roughnessMap);
        mat.color.setHex(0xffffff);mat.map=map;mat.normalMap=normalMap;mat.roughnessMap=roughnessMap;
        mat.normalScale.set(.66,.66);mat.roughness=1;mat.metalness=0;
        this.applyPixelLightRamp(mat);mat.needsUpdate=true;
      };
      this.cellarWallMats.forEach((mat,i)=>polish(mat,'wall',i));
      this.cellarFloorMats.forEach((mat,i)=>{polish(mat,'floor',i);this.wetReflection.bind(mat,'dampFloor');});
      polish(this.cellarVaultMat,'vault',0);
      polish(this.cellarSecretWallMat,'wall',0,true);
      bind(this.secretWallMat, markSecretStone(art.wall), 1.8);
      bind(this.propMats.stoneCarved, art.limestone, 1.35, 0xc7d4ee);
      bind(this.ribArtMat, jointedRibMaterial(art.limestone), 1.5, 0xc9d2e8);
      bind(this.propMats.stoneDark, art.vault, 1.15, 0xd3dbf3);
      bind(this.propMats.oakWood, art.oak, 1.2, 0xe1c7a6, 0.9);
      // Old iron is less polished; it still responds to torchlight.
      this.propMats.forgedIron.color.setHex(0x575250);
      this.propMats.forgedIron.roughness = 0.69;
      this.propMats.forgedIron.metalness = 0;
      this.propMats.forgedIron.needsUpdate = true;

      // Art Pass 02: authored diffuse/normal materials for physical medieval props.
      try {
        const props = await loadPropSurfaces();
        if (this.disposed) return;
        bind(this.propMats.forgedIron, props.iron, 1.4, 0xffffff, 0.83);
        this.propMats.forgedIron.metalness = 0;
        bind(this.propMats.brassGold, props.bronze, 1.2, 0xffffff, 0.79);
        this.propMats.brassGold.metalness = 0;
        this.propMats.brassGold.emissiveIntensity = 0.02;
        bind(this.propMats.crimsonCloth, props.leather, 0.85, 0xe9dfd4, 0.92);
        bind(this.propMats.parchment, props.parchment, 0.65, 0xf0e3c9, 0.95);
        this.propMats.parchment.emissiveIntensity = 0.025;
      } catch (propError) {
        this.artFailures.add('Materiály rekvizit');
        console.warn('Subterraneum prop materials unavailable; existing materials retained.', propError);
      }
    } catch (error) {
      // The original procedural atlas remains functional if an asset is missing.
      this.artFailures.add('Materiály sklepů');
      console.warn('Subterraneum authored material pass unavailable.', error);
    }
  }

  private async applyMonasteryArtPass(aniso: number): Promise<void> {
    try {
      const art = await loadMonasteryArt(aniso);
      if (this.disposed) {
        art.geometries.forEach((g) => g.dispose());
        art.materials.forEach((m) => m.dispose());
        art.textures.forEach((t) => t.dispose());
        return;
      }
      this.monasteryArt = art;
      this.ownedGeometries.push(...art.geometries);
      this.ownedMaterials.push(...art.materials);
      this.ownedTextures.push(...art.textures);
      this.lastLevelSignature = '';
    } catch (error) {
      console.warn('Foculus art unavailable; fallback geometry retained', error);
    }
  }

  /** Apply independent location palettes; either location retains its old art on missing files. */
  private async applyEnvironmentArtPass(aniso:number):Promise<void>{
    const bind=(mat:THREE.MeshStandardMaterial,pixels:Uint32Array,strength:number,tint:number,roughness:number,ramp=true)=>{
      const map=createPixelDataTexture(pixels,ART_MATERIAL_SIZE,ART_MATERIAL_SIZE,true,true,aniso);
      const nr=createNormalAndRoughnessTextures(pixels,ART_MATERIAL_SIZE,ART_MATERIAL_SIZE,strength * 0.26,aniso);
      this.ownedTextures.push(map,nr.normalMap,nr.roughnessMap);
      mat.map=map;mat.normalMap=nr.normalMap;mat.roughnessMap=nr.roughnessMap;
      mat.color.setHex(tint);mat.metalness=0.015;mat.roughness=roughness;
      mat.normalScale.set(.36,.36);if(ramp)this.applyPixelLightRamp(mat);else makeMatte(mat);mat.needsUpdate=true;
    };
    await Promise.all([
      loadCryptSurfaces().then(art=>{
        if(this.disposed)return;
        this.cryptWallMats.forEach((m,i)=>bind(m,mirrorMaterial(art.wall,Boolean(i&1),false),1.6,0xc6d8df,0.86));
        this.cryptFloorMats.forEach((m,i)=>{bind(m,mirrorMaterial(art.floor,Boolean(i&1),Boolean(i&2)),1.4,0xc3d4d7,0.82);this.wetReflection.bind(m,'dampFloor');});
        bind(this.cryptVaultMat,art.vault,1.4,0xc8d3d5,.91);
        bind(this.cryptRibMat,jointedRibMaterial(art.vault),1.2,0xbecdd0,.89);
        bind(this.cryptSpandrelMat,art.vault,1.35,0xbdcbd0,.91);
        bind(this.gasFloorMat,art.gas,1.2,0xc0cbb0,.80);
        this.gasFloorMat.emissive.setHex(0x243b18);this.gasFloorMat.emissiveIntensity=.08;
        bind(this.waterFloorMat,art.water,.80,0xb0cbcd,.29);
        this.waterFloorMat.roughnessMap=null;
        this.waterFloorMat.normalScale.set(.28,.28);
        this.waterFloorMat.metalness=0;
        this.waterFloorMat.emissive.setHex(0x173b40);this.waterFloorMat.emissiveIntensity=.13;
        this.waterFloorMat.needsUpdate=true;
        this.wetReflection.bind(this.waterFloorMat,'water');
        this.puddleMat.copy(this.waterFloorMat);makeMatte(this.puddleMat);
        this.puddleMat.transparent=true;this.puddleMat.opacity=.76;this.puddleMat.depthWrite=false;this.puddleMat.vertexColors=true;
        this.puddleMat.needsUpdate=true;
        this.wetReflection.bind(this.puddleMat,'puddle');
        bind(this.sealedDeepMat,art.iron,1.2,0xbac0c3,.74);
        this.sealedDeepMat.metalness=.39;this.sealedDeepMat.emissiveIntensity=.05;
        this.cryptArtReady=true;
      }).catch(e=>console.warn('Crypt art unavailable',e)),
      loadOutdoorSurfaces().then(art=>{
        if(this.disposed)return;
        this.forestFloorMats.forEach((m,i)=>bind(m,mirrorMaterial(art.path,Boolean(i&1),Boolean(i&2)),1.25,0xdbd6c6,.94,false));
        bind(this.groveGroundMat,art.ground,1.0,0xc5c4b0,.96,false);
        bind(this.outdoorMossWallMat,art.wall,1.35,0xd4d8c6,.95,false);
        bind(this.groveCopingMat,art.coping,1.2,0xc7c8b7,.94,false);
        this.groveArtReady=true;
      }).catch(e=>console.warn('Grove surfaces unavailable',e)),
      loadFoliageSet().then(art=>{
        if(this.disposed){
          Object.values(art).forEach(v=>{v.material.map?.dispose();v.material.dispose();});return;
        }
        this.foliageArt=art;
        for(const v of Object.values(art))v.material.userData.season='tree';
        Object.values(art).forEach(v=>{this.ownedMaterials.push(v.material);if(v.material.map)this.ownedTextures.push(v.material.map);});
      }).catch(e=>console.warn('Foliage art unavailable',e)),
      loadTwilightSky().then(texture=>{
        if(this.disposed){texture.dispose();return;}
        this.skyArt=texture;this.ownedTextures.push(texture);
      }).catch(e=>console.warn('Twilight sky unavailable',e)),
    ]);
    if(!this.disposed && this.cam.floorId!==1)this.lastLevelSignature='';
  }

  public get isCameraMoving(): boolean {
    return this._isCameraMoving;
  }

  private drawnCalls=0;
  private drawnTriangles=0;
  /** For the frame meter: what the last picture took (docs/ZKOUSENI.md). */
  public drawStats():DrawStats{
    const {memory}=this.renderer.info;
    return {calls:this.drawnCalls,triangles:this.drawnTriangles,geometries:memory.geometries,textures:memory.textures,
      width:this.domElement.width,height:this.domElement.height,software:this.isSoftwareGl};
  }

  /** Resizes the low-res pixel-art WebGL drawing buffer cleanly while CSS upscales pixelated */
  public setViewportSize(cssWidth: number, cssHeight: number): void {
    const w = Math.max(320, Math.round(cssWidth));
    const h = Math.max(240, Math.round(cssHeight));
    if (w === this.viewportW && h === this.viewportH) return;
    this.viewportW = w;
    this.viewportH = h;

    // More texels on desktop; keep the original light framebuffer on narrow devices.
    const logicalHeight = w < 640 ? 218 : 264;
    const scale = Math.max(1, Math.round(h / logicalHeight));
    const targetW = Math.max(120, Math.floor(w / scale));
    const targetH = Math.max(120, Math.floor(h / scale));

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(targetW, targetH, false);
  }

  /** She arches her back and blinks slowly right when the player clicks on her. */
  public petCat():void{this.catModel.pet();}
  /** How high the ground under the eye lies. A step off a bank is a fall, however short; the way up is climbed. */
  private underfoot(state:GameState,x:number,z:number,dt:number,time:number,flight:number|null=null):number{
   const at=state.floor===PRECINCT?pondAt(x/CELL_SIZE+PLAN.x0,z/CELL_SIZE+PLAN.y0):null;
   // The pool past the Průlom: sinking in from the bank, floating, or down among the drains
   if((state.floor===3||inLacus(state)||inPalus(state)||inSilvaWest(state))&&swimming(state)){
     const want=(inSilvaWest(state)?(state.dive?Math.max(silvaGround(x,z,state.floors[SILVA_WEST])+.45,PALUS_WATER-.85):PALUS_WATER+.24+Math.sin(time*2.1)*.025):inPalus(state)?(state.dive?Math.max(palusGround(x,z,state.floors[PALUS])+.45,PALUS_WATER-.85):PALUS_WATER+.24+Math.sin(time*2.1)*.025):inLacus(state)?(state.dive?Math.max(lacusGround(x,z,state.floors[LACUS])+.45,LACUS_WATER_Y-.85):LACUS_WATER_Y+.24+Math.sin(time*2.1)*.025):poolEye(x,z,!!state.dive,time))-1.46;
     if(state.floor!==this.groundFloor||Math.abs(want-this.groundY)>3)this.groundY=want;else this.groundY+=(want-this.groundY)*Math.min(1,dt*5);
     this.groundFloor=state.floor;this.groundFall=0;
     return this.groundY;
   }
   const to=flight??terrainHeight(state,x,z);
   // Swimming: the eyes ride just over the water, or well under it; neither falls nor climbs, it floats there
   const pond=state.floor===PRECINCT&&swimming(state)?pondAt(state.x+PLAN.x0+.5,state.y+PLAN.y0+.5)??at:null;
   if(pond&&state.floor===this.groundFloor){
     const level=state.ponds?.level[pond.index]??PONDS[pond.index].full;
     const eye=state.dive?Math.max(PONDS[pond.index].bed+.45,level-.85):level+.22+Math.sin(time*2.1)*.035;
     this.groundFall=0;this.groundY+=(eye-1.46-this.groundY)*Math.min(1,dt*4);
     return this.groundY;
   }
   if(state.floor!==this.groundFloor||Math.abs(to-this.groundY)>2.5){this.groundFloor=state.floor;this.groundY=to;this.groundFall=0;}
   else if(to<this.groundY){this.groundFall+=9.8*dt;this.groundY=Math.max(to,this.groundY-this.groundFall*dt);}
   else{this.groundFall=0;this.groundY+=(to-this.groundY)*Math.min(1,dt*14);}
   return this.groundY;
  }
  /** Under the surface the water is all there is to see: green dusk by day, black by night. Says whether the eyes are under. */
  private lookThroughWater(state:GameState,sky:Sky):boolean{
    const pond=state.floor===PRECINCT&&state.dive&&swimming(state)?pondAt(state.x+PLAN.x0+.5,state.y+PLAN.y0+.5):null;
    const underground=state.floor===3||inLacus(state),wetland=inPalus(state)||inSilvaWest(state);
    const cave=(underground||wetland)&&swimming(state)&&this.camera.position.y<(wetland?PALUS_WATER:inLacus(state)?LACUS_WATER_Y:CAVE_POOL.waterY)-.02;
    const under=cave||!!pond&&this.camera.position.y<(state.ponds?.level[pond.index]??PONDS[pond.index].full)-.02;
    // the cave sets its fog once, so what the water changes is put back by hand
    if(cave&&!this.dryWater&&this.scene.fog instanceof THREE.FogExp2)
      this.dryWater={fog:this.scene.fog.density,fogColor:this.scene.fog.color.clone(),back:this.scene.background};
    else if(!cave&&this.dryWater){
      if((underground||wetland)&&this.scene.fog instanceof THREE.FogExp2){this.scene.fog.density=this.dryWater.fog;this.scene.fog.color.copy(this.dryWater.fogColor);this.scene.background=this.dryWater.back;}
      this.dryWater=null;
    }
    if(under){
      this.deepColor.setHex(0x06141a).lerp(this.waterTint.setHex(0x23595a),cave?.45:sky.daylight);
      this.scene.background=this.deepColor;this.scene.backgroundIntensity=1;
      if(this.scene.fog instanceof THREE.FogExp2){this.scene.fog.color.copy(this.deepColor);this.scene.fog.density=cave?.15:.2;}
      this.hemiLight.color.lerp(this.waterTint.setHex(0x66bdb2),.65);this.hemiLight.groundColor.lerp(this.waterTint.setHex(0x163b40),.65);
      this.moonDirLight.intensity*=.35;
    }else if(this.wasUnder&&!underground&&this.scene.fog instanceof THREE.FogExp2)this.scene.fog.density=fogDensity(sky);
    // no rain, moon or far hills down there
    if(under||this.wasUnder){
      if(this.outdoor){this.outdoor.falling.root.visible=!under;if(this.outdoor.moon)this.outdoor.moon.visible=!under;}
      if(this.skyline)this.skyline.visible=!under;
    }
    this.wasUnder=under;
    return under;
  }
  /** Everything loose stands on the bottom of a basin, not on the level of the land; the cat swims. */
  private standInPonds(state:GameState):void{
   const ground=(x:number,z:number)=>groundAt(x/CELL_SIZE+PLAN.x0,z/CELL_SIZE+PLAN.y0);
   const stand=(o:THREE.Object3D)=>{o.position.y=ground(o.position.x,o.position.z);};
   for(const node of this.enemyNodes.values())stand(node.group);
   for(const node of this.containerNodes.values())stand(node.group);
   for(const group of this.crateNodes.values())stand(group);
   const cat=this.catModel.root.position,at=pondAt(cat.x/CELL_SIZE+PLAN.x0,cat.z/CELL_SIZE+PLAN.y0);
   this.catLift.position.y=at?Math.max(PONDS[at.index].bed*slope(at.r),(state.ponds?.level[at.index]??PONDS[at.index].full)-.14):0;
  }

  /** True mesh picking, not a clickable rectangle in front of other hotspots. */
  /** Where the eye is and which way it looks, as last drawn: what a throw is aimed by. */
  public eye():{x:number;y:number;z:number;yaw:number;pitch:number}{
    const d=this.camera.getWorldDirection(new THREE.Vector3()),p=this.camera.position;
    return {x:p.x,y:p.y,z:p.z,yaw:Math.atan2(d.z,d.x),pitch:Math.asin(Math.max(-1,Math.min(1,d.y)))};
  }
  /** Where the top of a foe's head falls in the picture as last drawn, 0..1 across and down; null when he is not
   * drawn or stands behind the eye. It may lie outside the picture. */
  public headOnScreen(enemyId:string):{x:number;y:number}|null{
    const node=this.enemyNodes.get(enemyId);
    if(!node||!node.group.visible)return null;
    const p=node.group.position,head=new THREE.Vector3(p.x,p.y+node.baseH,p.z).applyMatrix4(this.camera.matrixWorldInverse);
    if(head.z>-this.camera.near)return null;
    head.applyMatrix4(this.camera.projectionMatrix);
    return {x:(head.x+1)/2,y:(1-head.y)/2};
  }
  public isPointOnCat(nx:number,ny:number,state:GameState):boolean{
    const c=localFriendlyCat(state);
    if(!c||state.mode!=='playing'||state.activeEnemyId||this.cam.floorId!==state.floor)return false;
    this.catRaycaster.setFromCamera(new THREE.Vector2(nx*2-1,1-ny*2),this.camera);
    const hit=this.catModel.hit(this.catRaycaster);
    if(!hit)return false;
    // Ignore translucent atmospheric cards and test real opaque world surfaces.
    const world=this.caveRenderer?.root??this.levelGroup;
    const cover=world&&this.catRaycaster.intersectObject(world,true).find(h=>{
      if(h.distance>=hit.distance)return false;
      const mesh=h.object as THREE.Mesh;
      const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      return mesh.visible&&materials.some(m=>m&&m.visible&&!m.transparent&&m.alphaTest===0&&m.opacity>=.99);
    });
    return !cover;
  }

  /** Center interaction zone so clicking on chests, lecterns, grates or stairs triggers interact */
  public isPointInHotspot(x: number, y: number, state?: GameState): boolean {
    const nx = x / Math.max(1, this.viewportW);
    const ny = y / Math.max(1, this.viewportH);
    if (state?.floor === -1 && this.foculusHatch) {
      const map = state.floors[-1];
      const delta = [[0, -1], [1, 0], [0, 1], [-1, 0]][state.dir];
      const here = map.tiles[state.y]?.[state.x];
      const front = map.tiles[state.y + delta[1]]?.[state.x + delta[0]];
      if (here?.kind === 'hatch_down' || front?.kind === 'hatch_down') {
        if (this.cam.floorId !== -1 || this.isCameraMoving || state.mode !== 'playing' || state.activeEnemyId) return false;
        this.hatchRaycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), this.camera);
        return this.hatchRaycaster.intersectObject(this.foculusHatch, true).length > 0;
      }
    }
    return nx >= 0.2 && nx <= 0.8 && ny >= 0.14 && ny <= 0.88;
  }

  /**
   * Software-WebGL-safe frame pacing (per threejs skill):
   * Waits for GPU command completion via gl.fenceSync + 80ms pause on SwiftShader,
   * or normal requestAnimationFrame on real hardware GPUs!
   */
  public scheduleNextFrame(cb: () => void): () => void {
    let cancelled = false;
    let timerId = 0;
    let rafId = 0;

    if (!this.isSoftwareGl) {
      rafId = requestAnimationFrame(() => {
        if (!cancelled && !this.disposed) cb();
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
      };
    }

    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled || this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (!sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!cancelled && !this.disposed) cb();
          }, 80);
          return;
        }
        timerId = window.setTimeout(poll, 16);
      };
      timerId = window.setTimeout(poll, 16);
    } else {
      timerId = window.setTimeout(() => {
        if (!cancelled && !this.disposed) cb();
      }, 95);
    }

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      cancelAnimationFrame(rafId);
    };
  }

  /** On the rope, the steps or in the air: the legs are busy until the eyes arrive. */
  public inTransit():boolean{return this.relief.busy;}
  public isChunkReady(state:GameState,x:number,y:number):boolean{return state.floor!==3||!!this.caveRenderer?.ready(state,x,y);}
  public caveDiagnostics(){return {...(this.caveRenderer?.diagnostics??{chunks:0,meshBuilds:0}),geometries:this.renderer.info.memory.geometries};}

  /** Main per-frame 3D update + WebGL render pass */
  public render(
    state: GameState,
    timeSec: number,
    dt: number,
    anim: ViewportAnimState,
    freePose?: FreeCameraPose | null,
    atmosphere?: TitleAtmosphere
  ): void {
    if (this.disposed || state.mode === 'title') return;
    const floorMap = getLocationInfo(state);
    const sky=this.skyNow(atmosphere);
      if(state.floor===3){
      if(!this.caveRenderer){
        this.leaveOutdoors();this.monasteryVisual?.dispose();this.monasteryVisual=null;this.cellaViews=null;this.views=[];this.precinctVisual?.dispose();this.precinctVisual=null;this.undercroftVisual?.dispose();this.undercroftVisual=null;this.silvaVisual=null;this.foculusHatch=null;this.breachVisual=null;this.sanctumVisual=null;
        if(this.levelGroup){this.disposeLevelGroup(this.levelGroup);this.scene.remove(this.levelGroup);this.levelGroup=null;this.flyIndex=null;this.flyIndexRoot=null;this.outdoorIndex=null;this.builtFloor=null;}
        this.worldLights=[];this.animatedFlames=[];this.mistRibbons=[];this.foliageBatches=[];this.drips=[];
        this.caveRenderer=new CaveChunkRenderer(this.wetReflection);this.scene.add(this.caveRenderer.root);
        this.scene.background=new THREE.Color(0x0c131d);this.scene.fog=new THREE.FogExp2(0x0c131d,0.072);
        this.camera.far=48;this.camera.updateProjectionMatrix();this.lastLevelSignature='';
      }
      this.caveRenderer.update(state,timeSec,freePose?.active?freePose.x*CELL_SIZE:(state.x+.5)*CELL_SIZE,freePose?.active?freePose.y*CELL_SIZE:(state.y+.5)*CELL_SIZE,atmosphere);this.worldLights=this.caveRenderer.lights;this.splashes.push(...this.caveRenderer.drainDrops());
    }
    else{
      if(this.caveRenderer){this.scene.remove(this.caveRenderer.root);this.caveRenderer.dispose();this.caveRenderer=null;this.camera.far=85;this.camera.updateProjectionMatrix();this.lastLevelSignature='';}
      const map=state.floors[state.floor];
      // Snow and bare branches are built into the views, so the house is built again when they change.
      const sig=this.computeLevelSignature(state.floor,map)+(state.floor===-1||floorMap.isOutdoors?`|${sky.season==='winter'}|${sky.foliage.leaf<.35}`:'');
      if(sig!==this.lastLevelSignature){
        // walking over an open border the air stays as thick as it was: no jump in the fog
        const air=openBorder(this.builtFloor,state.floor)&&this.scene.fog instanceof THREE.FogExp2?this.scene.fog.density:null;
        this.rebuildLevelGeometry(state.floor,map,sky,state.floors);this.lastLevelSignature=sig;
        if(air!==null&&this.scene.fog instanceof THREE.FogExp2)this.scene.fog.density=air;
      }
    }

    this.silvaVisual?.update(timeSec,(state.x+.5)*CELL_SIZE,(state.y+.5)*CELL_SIZE,false,!!getTile(state,state.x,state.y)?.silva);
    this.precinctVisual?.update(timeSec,this.camera.position.x,this.camera.position.z,false,!!getTile(state,state.x,state.y)?.silva,floorMap as FloorMap,state.ponds,state.sunk,state.frost,this.camera.position.y);
    if(this.skyline){this.skyline.position.set(this.camera.position.x,0,this.camera.position.z);}
    // The church is longer than one sees out of doors: with its inside in sight the camera has to reach further
    const roofed=state.floor===PRECINCT?this.precinctVisual?.church():undefined;
    // from the bells and from the lookout the whole abbey lies below: the camera reaches further and the air is clearer;
    // for eyes on the wing this begins as soon as they are over the eaves (outdoorFlight.ts)
    const aloft=this.aloft&&state.floor===PRECINCT;
    const high=state.floor===PRECINCT?THREE.MathUtils.clamp((this.camera.position.y-(aloft?3:12))/(aloft?21:24),0,1):0;
    if(state.floor!==3){
      const base=roofed?.seen?125:85,far=aloft?Math.max(base,85+Math.round((HIGH_FAR-85)*high/5)*5):high>.7?HIGH_FAR:base;
      if(this.camera.far!==far){this.camera.far=far;this.camera.updateProjectionMatrix();}
    }
    if(inPalus(state)||inSilvaWest(state)){const water=this.levelGroup?.userData.palusWater as THREE.Texture|undefined;water?.offset.set(timeSec*.032,Math.sin(timeSec*.23)*.008);}
    if(inLacus(state)){const water=this.levelGroup?.userData.lacusWater as THREE.Texture|undefined;water?.offset.set(Math.sin(timeSec*.31)*.016,Math.cos(timeSec*.23)*.012);}
    if(state.floor===SANCTUM.floor){this.breachVisual?.update(anim.breach,timeSec);this.sanctumVisual?.update(timeSec);}

    // 2. Smooth 3D grid camera glide or Free 3D Look pose
    const stepDip = Math.sin(anim.stepPulse * Math.PI) * 0.035;
    const shakeX = anim.shake > 0 ? Math.sin(timeSec * 65) * anim.shake * 0.012 : 0;
    const shakeY = anim.shake > 0 ? Math.cos(timeSec * 58) * anim.shake * 0.01 : 0;

    let worldX: number;
    let worldZ: number;
    let bobPhase: number;
    let bobAmp: number;
    let lookSwayX = 0;
    let lookSwayY = 0;

    // On the grid the tower stair is climbed along its path, not from square to square
    this.towerRelief = state.relief;
    const climbing = this.tower.step(state, dt);
    if (freePose?.active) {
      this.cam.x = freePose.x;
      this.cam.y = freePose.y;
      this.cam.angle = freePose.yaw;
      this.cam.floorId = state.floor;
      this.cam.bobPhase = freePose.bobPhase;
      this.cam.bobAmp = freePose.bobAmp;
      this._isCameraMoving = freePose.bobAmp > 0.08;

      worldX = freePose.x * CELL_SIZE;
      worldZ = freePose.y * CELL_SIZE;
      bobPhase = freePose.bobPhase;
      bobAmp = freePose.bobAmp;
      lookSwayX = freePose.swayYaw;
      lookSwayY = freePose.swayPitch;

      const glance=this.glanceAtLowFoe(state,anim,worldX,worldZ,freePose.yaw,dt);
      const walkBobY = Math.sin(bobPhase) * 0.048 * bobAmp;
      const eyeY = 1.46 + this.underfoot(state,worldX,worldZ,dt,timeSec,freePose.climbY??null) + freePose.eyeOffsetY + walkBobY - stepDip * 0.45 + shakeY;
      this.camera.position.set(worldX + shakeX, eyeY, worldZ);
      if(freePose.muscaView){
        const v=freePose.muscaView;this.camera.position.copy(v.position);
        const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(v.position,v.position.clone().add(v.forward),v.up));
        this.camera.quaternion.slerp(q,1-Math.exp(-16*dt));
      }else{
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(
        // Only while the player is looking level; their own aim always wins.
        freePose.pitch + (freePose.climbTilt ?? 0) + glance * Math.max(0, 1 - Math.abs(freePose.pitch) / 0.35) + (anim.realtimeView?.soul?0:anim.realtimeView?.meleeKick?.[0]??0),
        -freePose.yaw - Math.PI * 0.5 + (anim.realtimeView?.soul?0:anim.realtimeView?.meleeKick?.[1]??0),
        -freePose.swayYaw * 0.14 + (anim.realtimeView?.soul?0:anim.realtimeView?.meleeKick?.[2]??0)
      );
      }
    } else if (climbing) {
      this.cam.x = worldX = climbing.x; this.cam.y = worldZ = climbing.z;
      this.cam.x /= CELL_SIZE; this.cam.y /= CELL_SIZE; this.cam.angle = climbing.yaw; this.cam.floorId = state.floor;
      this._isCameraMoving = true;
      bobPhase = this.cam.bobPhase; bobAmp = 0;
      // the feet go by the path, so neither a fall nor an easing of their own
      this.groundFloor = state.floor; this.groundY = climbing.y; this.groundFall = 0;
      this.camera.position.set(worldX + shakeX, 1.46 + climbing.y - stepDip * 0.4 + shakeY, worldZ);
      _vLook.set(worldX + Math.cos(climbing.yaw) * 4, 1.46 + climbing.y - 0.04 + Math.tan(climbing.pitch) * 4, worldZ + Math.sin(climbing.yaw) * 4);
      this.camera.lookAt(_vLook);
    } else {
      // On the stair under the church the eye keeps to the middle of the flight, and through its turn it glides
      // on to the other floor: the same stone, other numbers
      const spot = state.floor === PRECINCT && floorOf(state.relief) ? floorSpot(state.relief as FloorId, state.x, state.y) : stairSpot(state.floor, state.x, state.y);
      const toX = spot ? spot.x / CELL_SIZE - 0.5 : state.x, toY = spot ? spot.z / CELL_SIZE - 0.5 : state.y;
      const over = stairShift(this.cam.floorId, state.floor) ?? seamShift(this.cam.floorId, state.floor);
      if (over && Math.hypot(this.cam.x + over.x - toX - 0.5, this.cam.y + over.y - toY - 0.5) < 1.6) {
        this.cam.x += over.x; this.cam.y += over.y; this.cam.floorId = state.floor;
      }
      this._isCameraMoving = stepCameraTowards(this.cam, toX, toY, state.dir, state.floor, dt);

      worldX = this.cam.x * CELL_SIZE;
      worldZ = this.cam.y * CELL_SIZE;
      bobPhase = this.cam.bobPhase;
      bobAmp = this.cam.bobAmp;
      const walkBobY = Math.sin(bobPhase) * 0.055 * bobAmp;

      const eyeY = 1.46 + this.underfoot(state,worldX,worldZ,dt,timeSec,stairEyeGround(state.floor,state.x,state.y,worldX)) + walkBobY - stepDip + shakeY;
      this.camera.position.set(worldX + shakeX, eyeY, worldZ);

      const lookAngle = this.cam.angle + anim.turnPulse * 0.14;
      const dirX = Math.cos(lookAngle);
      const dirZ = Math.sin(lookAngle);
      // The chest stands at the feet: the view bends down to it
      // Looking down at what stands low and close: the chest, the desk, the washstand and the tray
      const low=state.floor===-1?getTile(state,state.x,state.y)?.wallFacility:undefined,facing=low?.face===state.dir?low.facility:undefined;
      const down=facing==='chest'?(state.monastery.chest?.places?1:0):facing==='desk'?.55:facing==='washstand'?.45:facing==='tray'?.6:0;
      this.chestGlance+=(down-this.chestGlance)*Math.min(1,dt*5);
      const glance=this.glanceAtLowFoe(state,anim,worldX,worldZ,lookAngle,dt);
      // On a narrow screen what lies on a table does not fit from the middle of the square: take a step back
      // The stove is tall and deep: from its own square the view steps back as far as the square before it
      const back=facing==='desk'||facing==='washstand'||facing==='tray'?Math.min(.8,Math.max(0,1.1-this.camera.aspect)*1.8):facing==='stove'&&state.x===cellaSlot(state.floors[-1]?.cellaLayout,'stove').x&&state.y===cellaSlot(state.floors[-1]?.cellaLayout,'stove').y?2.4:0;
      this.stepBack+=(back-this.stepBack)*Math.min(1,dt*5);
      // Under water the grid view looks down, to where things lie
      this.diveGlance+=((state.dive&&swimming(state)?1:0)-this.diveGlance)*Math.min(1,dt*4);
      this.camera.position.x-=dirX*this.stepBack;this.camera.position.z-=dirZ*this.stepBack;
      this.flightGlance+=(stairTilt(state.floor,state.x,state.y,state.dir)-this.flightGlance)*Math.min(1,dt*5);
      _vLook.set(worldX + dirX * 4, eyeY - 0.04 - this.chestGlance * 2.7 - this.diveGlance * 1.1 + Math.tan(glance) * 4 + Math.tan(this.flightGlance) * 4, worldZ + dirZ * 4);
      this.camera.lookAt(_vLook);
    }

    // Sitting down: the body stays on its square, only the eyes go to the seat and back
    const sit=anim.seat;
    if(sit&&sit.k>0){
      this.camera.position.x+=(sit.x-this.camera.position.x)*sit.k;
      this.camera.position.z+=(sit.z-this.camera.position.z)*sit.k;
      this.camera.position.y+=(this.groundY+sit.eye+shakeY-this.camera.position.y)*sit.k;
    }

    // The director's shot, over whatever view the player has: free, on the squares, or seated. Where the sitter's
    // eyes are is kept, for what he holds stays with him.
    const shot=anim.director&&anim.director.k>0?anim.director:null;
    if(shot){
      this.camera.updateMatrixWorld();this.sitterEyes.copy(this.camera.matrixWorld);
      this.camera.position.lerp(shot.position,shot.k);this.camera.quaternion.slerp(shot.quaternion,shot.k);
    }

    // Rope, steps and the leap: the state already stands at the far end, the eyes still have to get there
    const splash=this.relief.step(state,this.camera,dt);
    if(splash)this.caveRenderer?.splash(splash.x,splash.z,timeSec);

    // 3. Atmospheric lighting, fog & first-person torch flicker
    // Down the well of the stair under the church the light goes over to that of the crypt, before the floors change
    const deep=state.floor===PRECINCT&&stairDistance(worldX,worldZ)<9?THREE.MathUtils.clamp((-this.groundY-.2)/2,0,1):0;
    const appearance=torchAppearance(state.torchFuel, getTile(state,state.x,state.y)?.kind==='gas', state.floor===2||state.floor===3||inLacus(state)||inPalusTunnel(state)||inSilvaCave(state)||state.floor===GALLERY||state.floor===UNDERCROFT||deep>.5,state.torchKind);
    const fuel=appearance.fuel;

    // Authored viewmodels follow the same fuel, movement and combat events as the fallback rigs.
    const tBobX =
      Math.cos(bobPhase * 0.5) * 0.02 * bobAmp +
      Math.sin(timeSec * 1.9) * 0.005 +
      lookSwayX * 0.038;
    const tBobY =
      Math.abs(Math.sin(bobPhase * 0.5)) * 0.022 * bobAmp +
      Math.cos(timeSec * 2.4) * 0.005 +
      lookSwayY * 0.032;
    const indoor=!floorMap.isOutdoors&&state.floor!==-1;
    // Indoors above ground the hour decides: after dark one sees by what one carries and what burns.
    const house=state.floor===-1,outside=!!floorMap.isOutdoors,dark=house&&sky.indoor<.35||outside&&sky.daylight<.5;
    // The local viewmodel also catches a nearby wall lamp if our own torch dies.
    let nearbyGlow=0;
    if(indoor||house||outside)for(const a of this.worldLights){
      const d2=(a.x-worldX)**2+(a.z-worldZ)**2;
      if(d2<25&&enemySight(state,state,{x:Math.floor(a.x/CELL_SIZE),y:Math.floor(a.z/CELL_SIZE)}))
        nearbyGlow=Math.max(nearbyGlow,a.baseIntensity/(10+d2));
    }
    const bodyAmbient=indoor?Math.min(.57,.24+nearbyGlow*.44):Math.min(.57,(house?.1+sky.indoor*.44:THREE.MathUtils.lerp(.08+sky.daylight*.44,.24,deep))+nearbyGlow*.44);
    const inHand=state.party.havel.gear.weapon;
    this.authoredProps.modelStrike=Boolean(this.strikingModel(state));
    this.authoredProps.noShield=Boolean(inHand&&itemDef(inHand).twoHanded);
    this.authoredProps.update(!indoor&&!dark&&deep<=.5,appearance,timeSec,tBobX,tBobY,anim,Boolean(state.activeEnemyId),Boolean(state.activeEnemyId||anim.realtimeView?.combat),state.party.havel.guarding||state.party.player.guarding,bodyAmbient,isSlingReady(state));
    if(shot)this.authoredProps.hide();
    if (state.floor === -1) {
      if(dark&&appearance.lit)this.carryTorch(appearance,.86,anim);
      else{this.torchLight.visible=false;this.torchLight.intensity=0;this.emberPoints.visible=false;}
      const day=sky.indoor,flash=lightning(sky,timeSec),dim=Math.min(1,day*1.6);
      // the step through the Cella's door is taken softly
      this.cellaCosy+=((inCella(state.x)?1:0)-this.cellaCosy)*Math.min(1,dt*3);
      this.hemiLight.intensity=houseLight(day,sky.moon,flash,this.cellaCosy,this.hemiLight.color,this.hemiLight.groundColor);
      this.moonDirLight.intensity = 0;
      if(this.scene.background instanceof THREE.Color)this.scene.background.setHex(0x040408).lerp(_sky.setHex(0x211810),dim);
      if(this.scene.fog instanceof THREE.FogExp2)this.scene.fog.color.setHex(HOUSE_LIGHT.fog.night).lerp(_sky.setHex(HOUSE_LIGHT.fog.day),dim);
      this.monasteryVisual?.update(state.monastery, timeSec, state.y, state.x, sky, this.camera.position, state.floors[PRECINCT]&&{map:state.floors[PRECINCT],ponds:state.ponds,snow:sky.season==='winter'});
      if(this.cellaViews){const inside=inCella(state.x);for(const v of this.cellaViews.inside)v.visible=inside;for(const v of this.cellaViews.outside)v.visible=!inside;}
      for(const v of this.views)if(v.visible)applySkyToView(v,sky,timeSec);
    } else if (floorMap.isOutdoors) {
      // In the open the sky decides (outdoorSky.ts): by day no help is needed, after dark only what burns.
      if((dark||deep>.5)&&appearance.lit)this.carryTorch(appearance,THREE.MathUtils.lerp(.95,1.06,deep),anim);
      else{this.torchLight.visible=false;this.torchLight.intensity=0;this.emberPoints.visible=false;}
      outdoorLight(sky,timeSec,this.hemiLight,this.moonDirLight);
      const wooded=state.floor!==PRECINCT&&!!getTile(state,state.x,state.y)?.silva;
      const dome=this.skyDome(sky);
      if(dome){this.scene.background=dome;this.scene.backgroundIntensity=wooded?.82:1;}
      if(this.scene.fog instanceof THREE.FogExp2){
        const under=roofed?.under??0;
        this.scene.fog.color.setHex(sky.horizon).lerp(_sky.setHex(0x17110c),under);
        const thick=(fogDensity(sky)+(state.floor===PRECINCT?0:(inPalus(state)||inSilvaWest(state))?.032:wooded?.022:.012))*(1-.6*high);
        this.scene.fog.density=THREE.MathUtils.lerp(this.scene.fog.density,THREE.MathUtils.lerp(thick,.006,under),Math.min(1,dt*(under?3:1.1)));
        if(deep>0){this.scene.fog.color.lerp(_sky.setHex(0x09141c),deep);this.scene.fog.density=THREE.MathUtils.lerp(this.scene.fog.density,.112,deep);}
      }
      if(deep>0){
        this.scene.backgroundIntensity*=1-deep;
        this.hemiLight.color.lerp(_sky.setHex(0x88afc6),deep);
        this.hemiLight.groundColor.lerp(_sky.setHex(0x314751),deep);
        this.hemiLight.intensity=THREE.MathUtils.lerp(this.hemiLight.intensity,.56,deep);
        this.moonDirLight.intensity*=1-deep;
      }
      if(this.outdoor){
        // over the roofs nothing is kept dry, up in the roof storey the ledges are not; the rain falls round the eye
        // however high it stands
        this.outdoor.falling.keepDry(roofed?dryFrom(this.camera.position.y,roofed.dry,roofed.high):[]);
        this.outdoor.falling.update(sky,timeSec,this.camera.position.x,this.camera.position.z,this.camera.position.y);
        this.outdoor.dress.apply(sky,timeSec);
        this.precinctVisual?.daylight(sky.daylight);
        // The moon stands where she does over Olomouc; the skyline group already travels with the viewer.
        const moon=this.outdoor.moon;
        if(moon){skyDirection(sky.moonAt.azimuth,sky.moonAt.elevation,moon.position).multiplyScalar(this.skyline?78:46);if(!this.skyline){moon.position.x+=this.camera.position.x;moon.position.z+=this.camera.position.z;}moon.lookAt(this.camera.position.x,this.camera.position.y,this.camera.position.z);}
      }
    } else {
      // Indoor Gothic Vaults: dramatic warm firelight vs deep cold monastery shadows!
      const theme = 'visualTheme' in floorMap ? floorMap.visualTheme : undefined;
      const isCrypt = theme === 'crypt' || (!theme && (state.floor === 2 || state.floor === 3));
      this.carryTorch(appearance,isCrypt?1.06:.86,anim);
      this.showHatches(sky);
      this.hemiLight.color.setHex(state.floor===1?0x7895bb:isCrypt?0x88afc6:0x879bd8);
      this.hemiLight.groundColor.setHex(state.floor===1?0x25313e:isCrypt?0x314751:0x28334d);
      this.hemiLight.intensity = inLacus(state)?.63:state.floor===3?0.63:isCrypt ? 0.56 : 0.30;
      this.moonDirLight.intensity = 0;
      
    }

    this.lightByCat(state,anim,appearance.lit,timeSec);

    // 4. Update 5 closest dynamic world lights (wall sconces, shrines, Carbunculus crimson glow)
    // Cave receivers have baked contact shading, not shadow-map receivers;
    // avoid six pointless point-shadow passes during first reveal.
    this.torchLight.castShadow=!this.isSoftwareGl&&state.floor!==3&&!inLacus(state);
    if(state.floor===3&&!this.torchLight.visible){this.torchLight.intensity=0;this.torchLight.visible=true;}
    // the lamps that are lit are the ones round the eyes, wherever those have gone
    const lampsX=shot?worldX+(this.camera.position.x-worldX)*shot.k:worldX,lampsZ=shot?worldZ+(this.camera.position.z-worldZ)*shot.k:worldZ;
    this.updatePooledWorldLights(lampsX, lampsZ, timeSec,state.floor===3,state.floor===-1);
    this.wetReflection.beginFrame(timeSec);
    if(indoor){
      this.wetReflection.setLight(0,this.torchLight);
      // Reuse two existing lamps only when line of sight is open; no new
      // point lights, shadow maps or rendering passes.
      let slot=1;
      for(let i=0;i<this.worldLightPool.length&&slot<3;i++){
        const l=this.worldLightPool[i],a=_vLightSort[i]?.anchor;
        if(!a||!l.visible||(a.kind!=='sconce'&&a.kind!=='shrine'))continue;
        if(!enemySight(state,state,{x:Math.floor(a.x/CELL_SIZE),y:Math.floor(a.z/CELL_SIZE)}))continue;
        this.wetReflection.setLight(slot++,l);
      }
    }

    // 5. Animate wall sconce & shrine flames + silky drifting 3D volumetric floor mist
    for (let i = 0; i < this.animatedFlames.length; i++) {
      const f = this.animatedFlames[i];
      const pulse = 0.86 + Math.sin(timeSec * 13.5 + f.phase) * 0.18;
      f.mesh.scale.set(0.95 + (pulse - 1) * 0.4, f.baseScaleY * pulse, 0.95 + (pulse - 1) * 0.4);
    }
    for (let i = 0; i < this.mistRibbons.length; i++) {
      const m = this.mistRibbons[i];
      m.sprite.position.x = m.baseX + Math.sin(timeSec * m.speed + m.phase) * 0.42;
      m.sprite.position.y = m.baseY + Math.cos(timeSec * (m.speed * 0.7) + m.phase) * 0.07;
      m.sprite.position.z = m.baseZ + Math.cos(timeSec * (m.speed * 0.85) + m.phase) * 0.35;
    }
    
    this.dustPoints.visible = indoor;
    if (indoor) {
    const dArr = this.dustPosAttr.array as Float32Array;
    const span = 10.0;
    for (let i = 0; i < this.dustSeeds.length / 3; i++) {
    const sx = this.dustSeeds[i * 3], sy = this.dustSeeds[i * 3 + 1], sz = this.dustSeeds[i * 3 + 2];
    const rx = ((sx * span + Math.sin(timeSec * 0.18 + i) * 0.4 - worldX) % span + span) % span - span * 0.5;
    const rz = ((sz * span + Math.cos(timeSec * 0.15 + i * 1.3) * 0.4 - worldZ) % span + span) % span - span * 0.5;
    const ry = 0.25 + ((sy + timeSec * 0.018) % 1) * 2.4;
    dArr[i * 3] = worldX + rx;
    dArr[i * 3 + 1] = ry;
    dArr[i * 3 + 2] = worldZ + rz;
    }
    this.dustPosAttr.needsUpdate = true;
 }

    const under=this.lookThroughWater(state,sky);

    // 6. Animate first-person 3D combat weapon swings (Havel flail/sword/dagger, Písař staff, abbey shield)
    this.updateFirstPersonWeapons(anim, state, timeSec, dt);
    // The ball of the flail follows the hand, once per hit it is stopped by what it struck
    const struck = (anim.hitStop ?? 0) > 0;
    this.weaponRig.setAmbient(bodyAmbient + (appearance.lit || !indoor ? 0.3 : 0));
    const props=this.authoredProps;
    this.handTorch.update(dt,props.torchShown,props.drawnFlame,props.torchSize,appearance,this.camera.position,this.camera.rotation.y);
    if(under||shot)this.handTorch.root.visible=false;
    const strikeSerial=anim.realtimeView?.strikeSerial??0;
    const meleeStruck=!!anim.realtimeView?.active&&strikeSerial!==this.meleeStrikeSerial;
    this.meleeStrikeSerial=strikeSerial;
    this.weaponRig.swing(dt, meleeStruck || (struck && !this.wasStruck), this.camera.position, this.camera.rotation.y);
    this.wasStruck = struck;
    const liveMelee=anim.realtimeView?.active&&!anim.realtimeView.soul&&!anim.director&&state.mode==='playing';
    const visualKey=liveMelee?`${state.seed}:${state.floor}:${this.meleeSampleWeapon}`:'';
    if(visualKey!==this.meleeVisualKey){
      this.meleeVisuals.clearTrail();this.meleeVisualKey=visualKey;
    }
    this.camera.updateMatrixWorld();
    this.meleeVisuals.update(dt,liveMelee&&this.meleeSample.visible?this.meleeSample:null,
      this.meleeSampleWeapon,this.meleeSampleMode,this.meleeTrailIntensity,
      liveMelee?anim.realtimeView!.meleeImpacts:[],this.camera);

    // 7. Sync & animate grounded pixel-art enemy billboards + 3D Bestiary models + Deadbody Box props
    this.updateEnemies(state, timeSec, anim);
    this.updateImpactCards(state,anim);
    this.updateSlingProjectile(state,anim);
    this.stoneView.update(state,anim.stone??null);
    this.updateExplorationCards(state,timeSec);
    this.updateContainers(state, timeSec);
    this.updateCrates(state, timeSec);
    this.updateBeakThings(state, anim.beakCarry, timeSec);
    this.syncWater(state, timeSec);
    this.camera.getWorldDirection(_vLook);const flat=Math.hypot(_vLook.x,_vLook.z)||1;
    this.catModel.update(state,timeSec,dt,{x:worldX,z:worldZ,fx:_vLook.x/flat,fz:_vLook.z/flat,moving:this._isCameraMoving});dressCat(this.catModel.root,state.catBond?.coat??'black');
    // She waits above while he is down the rope or up on the rock, and in the house while his eyes are out of it
    if(onLevel(state)||this.away)this.catModel.root.visible=false;
    const rtView=anim.realtimeView,soul=rtView?.soul??null;
    this.catStage.enter(rtView?.cat??null,!!soul&&soul.kind!=='fly');
    // A fly sees wide, and from a finger's width off a loaf. Whoever looks through her eyes sees as she does: the
    // one who has become her, and the director's watcher, whose sight goes over as gradually as the camera.
    const spiderEyes=!shot&&soul?.kind==='fly'&&soul.spider;
    const winged=!shot&&soul?.spell&&isWingedSpell(soul.spell)?soul.spell:undefined;
    const flyEyes=shot?shot.k:soul?.kind==='fly'&&!soul.spider&&!winged?1:0;
    const fov=(winged==='monedula'?(soul?.focus?53:86):winged==='vespertilio'?80:64)+(muscaVerticalFov(this.camera.aspect)-64)*flyEyes+(spiderEyes?soul?.form==='mother'?24:18:0),near=shot||spiderEyes?.02:.12;
    if(this.camera.fov!==fov||this.camera.near!==near){this.camera.fov=fov;this.camera.near=near;this.camera.updateProjectionMatrix();}
    const body=this.emptyBody.root;body.visible=!!soul&&!this.away;
    if(soul||(state.catBond?.level??0)>=CAT_POWERS.become.level)this.emptyBody.fetch();
    if(soul){body.position.set(soul.x*CELL_SIZE,terrainHeight(state,soul.x*CELL_SIZE,soul.y*CELL_SIZE),soul.y*CELL_SIZE);body.rotation.y=Math.PI/2-soul.yaw;this.emptyBody.update(timeSec,state.torchFuel>0);}
    const petted=!!state.catBond?.trip.care;if(petted&&this.catPetted===false)this.catModel.pet();this.catPetted=petted;

    if((state.floor===2 || ('visualTheme' in floorMap && floorMap.visualTheme==='crypt')) && this.cryptArtReady){
      const o=waterOffsets(timeSec);
      this.waterFloorMat.map?.offset.set(o.x,o.y);
      this.waterFloorMat.normalMap?.offset.set(o.nx,o.ny);
    }
    if(floorMap.isOutdoors && this.foliageBatches.length){
      const fx=this.camera.position.x-this.foliageAt.x,fz=this.camera.position.z-this.foliageAt.z;
      // On the big map the scrub is one corner of many: far away it is neither turned nor drawn
      const near=state.floor!==PRECINCT||Math.hypot(fx-12,fz-12)<100;
      for(const b of this.foliageBatches)b.mesh.visible=near;
      if(near)faceFoliage(this.foliageBatches,fx,fz,timeSec);
    }

    if(state.floor===PRECINCT)this.standInPonds(state);else this.catLift.position.y=undercroftGround(state,this.catModel.root.position.x,this.catModel.root.position.z);
    this.undercroftVisual?.key(!state.floors[DOOR.floor]?.tiles[CABINET.y]?.[CABINET.x]?.loot?.collected);
    this.standYard(yardSolids(state).length>0);
    if(shot){
      // the torch in the sitter's hand does not fly off with his eyes
      this.camera.updateMatrixWorld();
      this.torchLight.position.copy(this.camera.worldToLocal(_vBody.copy(this.torchLight.position).applyMatrix4(this.sitterEyes)));
      this.emberPoints.visible=false;
    }

    // 8. Render crisp pixel-art WebGL frame
    this.renderer.render(this.scene, this.camera);
    // what the room itself cost, before a second pass counts over it
    this.drawnCalls=this.renderer.info.render.calls;this.drawnTriangles=this.renderer.info.render.triangles;
    if(flyEyes>0){
      this.muscaVision??=new MuscaVision();
      this.muscaVision.paint(this.renderer,this.camera.aspect,!!floorMap.isOutdoors,flyEyes);
    }
    if(winged){this.wingedVision??=new WingedVision();this.wingedVision.paint(this.renderer,this.scene,this.camera,winged,!!soul?.focus,soul?.echoAt);}
    if(spiderEyes){
      this.araneaVision??=new AraneaVision();
      this.araneaVision.paint(this.renderer,this.camera.aspect,soul?.form??'young');
    }
    this.catStage.leave();
    this.prewarmCaveApertures();
  }

  /** Only precompile the two small landmark groups, in an idle slice and
   * only with nonblocking driver support. Never force a full scene compile. */
  private prewarmCaveApertures():void{
    if(!this.caveRenderer||this.apertureWarmPending||typeof window==='undefined'||!window.requestIdleCallback||!this.renderer.extensions.has('KHR_parallel_shader_compile'))return;
    const cave=this.caveRenderer,group=cave.daylightGroups.find(g=>!this.warmedApertures.has(g));
    if(!group)return;
    this.apertureWarmPending=true;
    window.requestIdleCallback(()=>{
      if(this.disposed||this.caveRenderer!==cave||!cave.daylightGroups.includes(group)){this.apertureWarmPending=false;return;}
      this.warmedApertures.add(group);
      try{
        void this.renderer.compileAsync(group,this.camera,this.scene).catch(()=>{/* First normal draw remains the fallback. */}).finally(()=>{this.apertureWarmPending=false;});
      }catch{this.apertureWarmPending=false;}
    });
  }

  /** Between the walls of a stair the light must not end up on the far side of one. */
  private keepTorchWithin():void{
    this.camera.updateMatrixWorld();
    const held=this.camera.localToWorld(_vBody.copy(this.torchLight.position));
    const kept=towerLamp(this.cam.floorId,this.towerRelief,this.camera.position,held)??stairTorch(this.cam.floorId,this.camera.position,held);
    if(kept)this.torchLight.position.copy(this.camera.worldToLocal(held.set(kept.x,held.y,kept.z)));
  }

  /** The torch in the hand: its light and the sparks over it. */
  private carryTorch(appearance:ReturnType<typeof torchAppearance>,strength:number,anim:ViewportAnimState):void{
    const fire=torchFlicker(appearance,this.handTorch.clock);
    this.torchLight.color.setHex(appearance.color);
    this.torchLight.intensity=appearance.light*strength*fire.intensity;
    this.torchLight.distance=appearance.range;
    // Disable the held light entirely when it dies. Existing ambient and fixed
    // wall lamps do not depend on fuel, keeping the darkness navigable.
    this.torchLight.visible=appearance.lit;

    this.emberPoints.visible = appearance.sparks>0 && anim.torchView!=='hidden';

    const flameHeight=this.authoredProps.flameHeight,anchor=this.authoredProps.flameAnchor;
    this.torchLight.position.set(anchor.x+fire.x,anchor.y+flameHeight*.24+fire.y,anchor.z+fire.z);
    this.keepTorchWithin();

    // A tiny batch of sparks rises from the cage itself, not randomly around
    // the corridor. Near extinction only a stray ember remains.
    const arr=this.emberPosAttr.array as Float32Array;
    const colors=this.emberPoints.geometry.getAttribute('color') as THREE.BufferAttribute;
    const count=appearance.sparks;
    const {x:ex,y:ey,z:ez}=this.handTorch.ember,eh=this.handTorch.size*appearance.flameHeight/.595;
    this.emberPoints.geometry.setDrawRange(0,count);
    for(let i=0;i<count;i++){
      const sx=this.emberSeeds[i*3],sy=this.emberSeeds[i*3+1],sz=this.emberSeeds[i*3+2];
      const age=(sy+this.handTorch.clock*(.60+(i%4)*.11))%1;
      arr[i*3]=ex+sx*(.014+age*.042)+Math.sin(this.handTorch.clock*3.1+i)*age*.012;
      arr[i*3+1]=ey+eh*.18+age*(eh*.94+.06);
      arr[i*3+2]=ez+sz*.03;
      colors.setXYZ(i,1-age*.66,.63-age*.48,.18-age*.14);
    }
    this.emberPosAttr.needsUpdate=true;colors.needsUpdate=true;
  }

  /** Through her eyes the dark is only dim and the torch burns by the empty body; her own glowing eyes light the way for a while. */
  private lightByCat(state:GameState,anim:ViewportAnimState,lit:boolean,timeSec:number):void{
    const soul=anim.realtimeView?.soul;
    if(soul){
      this.hemiLight.color.setHex(0xb9c79a);this.hemiLight.groundColor.setHex(0x5a6340);this.hemiLight.intensity=Math.max(1.35,this.hemiLight.intensity*2.4);
      if(state.floor!==-1&&!getLocationInfo(state).isOutdoors){
        this.camera.updateMatrixWorld();
        // by the flame in his right hand: `x` to his left and `z` ahead of him, as the figure stands. A little further out
        // than the flame itself, or his sleeve and cheek burn white
        const [gx,gy,gz]=HERO_STAND.torch.grip,x=gx-.2,y=gy+.6,z=gz+.3,bx=soul.x*CELL_SIZE,bz=soul.y*CELL_SIZE,c=Math.cos(soul.yaw),n=Math.sin(soul.yaw);
        this.torchLight.position.copy(this.camera.worldToLocal(_vBody.set(bx+n*x+c*z,terrainHeight(state,bx,bz)+y,bz-c*x+n*z)));
      }
      this.emberPoints.visible=false;this.handTorch.root.visible=false;
    }else if(anim.director){
      // the fly's eyes, as when one goes into her: the dark is only dim
      const k=anim.director.k;
      this.hemiLight.color.lerp(_sky.setHex(0xb9c79a),k);this.hemiLight.groundColor.lerp(_sky.setHex(0x5a6340),k);
      this.hemiLight.intensity+=k*Math.max(0,1.15-this.hemiLight.intensity);
    }else if(state.catBond?.shining||state.lux){
      // Lux is the same light as her eyes, only greener and a touch wider
      const spoken=!!state.lux,k=(spoken?11:10)+.8*Math.sin(timeSec*(spoken?2.3:5.1));
      this.hemiLight.color.setHex(spoken?0xbcd9a2:0xe0c27a);this.hemiLight.intensity=Math.max(spoken?1.05:.95,this.hemiLight.intensity*1.6);
      this.torchLight.visible=true;this.torchLight.color.setHex(lit?0xffab3e:spoken?0xc4e89a:0xe9b84a);
      this.torchLight.intensity=Math.max(this.torchLight.intensity,k);this.torchLight.distance=Math.max(this.torchLight.distance||0,15);
      if(!lit){this.torchLight.position.set(-.25,-.55,-1.7);this.keepTorchWithin();}
    }
  }

  private updateFirstPersonWeapons(anim: ViewportAnimState, state: GameState, timeSec: number, dt: number): void {
    this.weaponRig.hide();
    this.meleeSample.visible=false;this.meleeTrailIntensity=0;
    // Out in a sixth of a second, back into the sheath a little slower
    const to = anim.weaponsAway ? 1 : 0;
    this.putAway += Math.max(-dt / 0.17, Math.min(dt / 0.3, to - this.putAway));
    const away = this.putAway * this.putAway * (3 - 2 * this.putAway);

    const rt = anim.realtimeView;
    if (rt?.soul || anim.director) return;
    if (rt && rt.active && state.mode === 'playing') {
      const havelDown = state.party.havel.hp <= 0;
      const weaponId = state.party.havel.gear.weapon;
      const offhandId = state.party.havel.gear.offhand;
      const hasShield = Boolean(!havelDown && offhandId && itemDef(offhandId).guard);

      // Smooth idle breath + walk bob + mouse-look weapon sway
      const breath = Math.sin(timeSec * 2.1) * 0.008;
      const bobX = Math.cos(rt.bobPhase * 0.5) * 0.016 * rt.bobAmp;
      const bobY = Math.abs(Math.sin(rt.bobPhase)) * -0.022 * rt.bobAmp;
      const swayX = -rt.swayYaw * 0.04;
      const swayY = -rt.swayPitch * 0.03;

      if (!havelDown && away < 1) {
        const model = weaponId ? itemDef(weaponId).model : undefined;
        const activeKind =
          weaponId === 'silvered_sword'
            ? 'sword'
            : weaponId && itemDef(weaponId).swing === 'flail'
              ? 'flail'
              : 'dagger';
        const wep = model ? this.weaponRig.designed[model] : this.weaponRig[activeKind];
        wep.visible = true;

        // The donor's 6-DOF poses are camera-local. Our original rig is nested inside
        // a translated camera container, so subtract that offset, not the pose.
        const id=rt.swingPhase==='idle'?meleeWeaponId(state):rt.swingWeaponId;
        const mode=rt.swingPhase==='idle'?rt.style:rt.swingStyle;
        const active=rt.swingPhase!=='idle';
        const timings=active?rt.swingTimings:getMeleeTimings(meleeWeapon(state),mode,rt.chargeRatio);
        const pose=evaluateMeleePose({weaponId:id, mode, active, elapsed:rt.swingElapsed,
          timings, charge:rt.charging?rt.chargeRatio:0, recoil:rt.recoil,
          weaponParrying:rt.blocking&&!hasShield, time:timeSec});
        const poseKey=`${state.seed}:${state.floor}:${id}`;
        if(poseKey!==this.meleePoseKey){this.meleePose={...pose};this.meleePoseKey=poseKey;}
        const alpha=1-Math.exp(-(rt.swingPhase==='swing'?46:active?28:15)*dt);
        for(const k of ['x','y','z','rx','ry','rz'] as const)this.meleePose[k]+=(pose[k]-this.meleePose[k])*alpha;
        const m=this.meleePose, sway=active?.25:1, container=this.weaponContainer.position;
        let wx=m.x+ (bobX+swayX)*sway-container.x, wy=m.y+(breath+bobY+swayY)*sway-container.y, wz=m.z-container.z;
        const rx=m.rx+swayY*1.1*sway, ry=m.ry+swayX*1.4*sway, rz=m.rz-swayX*.9*sway;
        // Keep the existing mobile dock clearance and sheathing, while leaving attack curves intact.
        const depth=Math.max(.12,-m.z);
        const half=Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*.5)*depth;
        const hand=container.y+wy+(model?0:this.weaponRig.grip[activeKind])*Math.cos(rx)*Math.cos(rz);
        wy+=Math.max(0,Math.min(.26,half*(2*(anim.panelBelow??0)-1)+.075-hand));
        if(hasShield&&rt.blockAnim>.01){wy-=rt.blockAnim*.12;wx+=rt.blockAnim*.08;}
        wep.position.set(wx+away*.16,wy-away*.95,wz+away*.1);
        wep.rotation.set(rx-away*.5,ry,rz-away*.5);
        // The imported trail samples local position/quaternion; pass the actual weapon in camera space.
        this.meleeSample.position.copy(wep.position).add(container);
        this.meleeSample.quaternion.copy(wep.quaternion);this.meleeSample.scale.copy(wep.scale);
        this.meleeSample.visible=away<.5 && !!weaponId && !isSlingReady(state);
        this.meleeSampleWeapon=id;this.meleeSampleMode=mode;this.meleeTrailIntensity=pose.trailIntensity;

      }

      if (hasShield && away < 1) {
        const sh = this.weaponRig.shield;
        sh.visible = true;
        const b = rt.blockAnim;
        const parryJolt = rt.parryFlash * 0.08;
        sh.position.set(
          -0.02 + b * 0.28 - bobX * 0.7 + swayX * 0.6,
          -0.2 + b * 0.24 + parryJolt + breath * 0.6 + bobY * 0.6 + swayY * 0.5 - away * 0.6,
          0.08 - b * 0.16 - parryJolt
        );
        sh.rotation.set(0.1 - b * 0.08 + parryJolt * 1.4, 0.36 - b * 0.14, -0.14 + b * 0.12);
      }

      // Scribe staff sweep visual when triggering [4] Podrazit holí
      if (anim.weaponSwing && anim.weaponSwing.kind === 'staff') {
        const st = this.weaponRig.staff;
        st.visible = true;
        const p = 1 - Math.max(0, Math.min(1, anim.weaponSwing.life));
        const arc = Math.sin(p * Math.PI);
        st.position.set(0.12 + p * 0.55, -0.12 + arc * 0.14, -0.12 - arc * 0.36);
        st.rotation.set(-0.9 - arc * 0.35, -0.45 + p * 1.25, -0.5 + p * 0.9);
      }
      return;
    }

    const held=!!state.activeEnemyId&&(state.party.havel.guarding||state.party.player.guarding|| (anim.impact?.target!=='enemy'&&(anim.impact?.kind==='block'||anim.impact?.kind==='glance')));
    const sw = anim.weaponSwing??(held?{kind:'guard' as const,life:.22}:null);
    // A designer's weapon has no painted picture of its strike: its model is shown in turn combat as well
    const model = sw?.kind === 'dagger' ? this.strikingModel(state) : undefined;
    if (!sw || this.authoredProps.ready && !model) return;

    const p = 1 - Math.max(0, Math.min(1, sw.life)); // 0 -> 1 over swing duration

    if (model) {
      this.poseModelStrike(this.weaponRig.designed[model], WEAPON_HOLD[model].pose, anim, p);
    } else if (sw.kind === 'flail') {
      const f = this.weaponRig.flail;
      f.visible = true;
      const arc = Math.sin(p * Math.PI);
      f.position.set(0.08 + arc * 0.56, -0.05 + arc * 0.24 - p * 0.14, -arc * 0.26);
      f.rotation.set(-0.35 - arc * 0.95, 0.2 - p * 0.85, 0.65 - p * 1.9);
    } else if (sw.kind === 'dagger' || sw.kind === 'staff') {
      const d = sw.kind === 'staff' ? this.weaponRig.staff : this.weaponRig.dagger;
      d.visible = true;
      const thrust = Math.sin(p * Math.PI);
      d.position.set(0.18 + thrust * 0.26, -0.04 + thrust * 0.16, -thrust * 0.48);
      d.rotation.set(-1.15 - thrust * 0.38, -0.15 + thrust * 0.25, -0.45 + thrust * 0.35);
    } else if (sw.kind === 'guard' && !this.authoredProps.noShield) {
      const s = this.weaponRig.shield;
      s.visible = true;
      const lift = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      s.position.set(0.24, -0.18 + lift * 0.28, -0.08);
      s.rotation.set(0.06, 0.28, -0.08);
    }
  }

  private strikingModel(state: GameState) {
    const id = state.party.havel.gear.weapon;
    return state.party.havel.hp > 0 && id ? itemDef(id).model : undefined;
  }

  /** One strike in turn combat, p from 0 to 1: drawn back from the place of the right hand, then across to the left. */
  private poseModelStrike(piece: THREE.Object3D, pose: readonly [number, number, number, number, number, number], anim: ViewportAnimState, p: number): void {
    const [dx, dy, dz, turnX, turnY, turnZ] = pose;
    let x = 0.62 + dx, y = dy - 0.02, z = 0.06 + dz, rx = -0.22 + turnX, ry = -0.18 + turnY, rz = 0.16 + turnZ;
    // The hand is held above the combat panel, whatever the height of the window
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5) * (0.74 - z);
    y += Math.max(0, Math.min(0.3, half * (2 * (anim.panelBelow ?? 0) - 1) + 0.1 - (this.weaponContainer.position.y + y)));
    const back = Math.sin(Math.min(1, p / 0.7) * Math.PI), q = Math.max(0, (p - 0.3) / 0.7), arc = Math.sin(q * Math.PI);
    x += back * 0.08 - q * 0.46;
    y += back * 0.06 + arc * 0.05 - q * 0.1;
    z += -arc * 0.3;
    rx += -0.5 * arc;
    ry += -0.4 * back - q * 0.7;
    rz += -0.4 * back + q * 1.1;
    piece.visible = true;
    piece.position.set(x, y, z);
    piece.rotation.set(rx, ry, rz);
  }

  /** Ten cutout particles pooled in one draw. No physics or logical positions
   * are changed, and no particle exists on an unresolved action. */
  private updateExplorationCards(state:GameState,t:number):void{
    if(this.trailState!==state){
      this.trailState=state;
      const m=this.trailCards,tracks=enemyTracks(state),cell=m.geometry.getAttribute('atlasCell'),d=this.impactDummy;
      m.visible=tracks.length>0;m.count=tracks.length;
      tracks.forEach((p,i)=>{
        d.position.set((p.x+.5)*CELL_SIZE+p.ox,.028,(p.y+.5)*CELL_SIZE+p.oz);
        d.rotation.set(-Math.PI/2,0,p.yaw);d.scale.set(p.size,p.size*.73,1);d.updateMatrix();m.setMatrixAt(i,d.matrix);cell.setXY(i,...spriteCell(p.kind));
      });
      m.instanceMatrix.needsUpdate=true;cell.needsUpdate=true;
    }
    const s=state.explorationSmoke,m=this.smokeCards;
    m.visible=!!s&&s.floor===state.floor&&s.remaining>0;
    if(!m.visible||!s)return;
    const material=m.material as THREE.MeshBasicMaterial;
    material.color.set(state.torchFuel>0?0x9b8e79:0x5d6570);
    material.opacity=(state.torchFuel>0?.36:.24)*(.64+.18*s.remaining);
    for(let i=0;i<6;i++){
      const d=this.impactDummy,a=i*2.39996+t*.22,x=(s.x+.5)*CELL_SIZE+Math.cos(a)*(.65+i%2*.29),z=(s.y+.5)*CELL_SIZE+Math.sin(a)*(.65+i%2*.29);
      d.position.set(x,.36+i*.14+Math.sin(t*1.1+i)*.10,z);
      d.rotation.set(0,Math.atan2(this.camera.position.x-x,this.camera.position.z-z),Math.sin(t*.6+i)*.18);
      d.scale.setScalar((.60+i%3*.12)*(.7+s.remaining*.16));d.updateMatrix();m.setMatrixAt(i,d.matrix);
    }
    m.instanceMatrix.needsUpdate=true;
  }
  private updateSlingProjectile(state:GameState,anim:ViewportAnimState):void{
    const p=anim.projectile,m=this.projectileCard;
    m.visible=!!p&&p.life>0&&p.floor===state.floor&&p.fromX===state.x&&p.fromY===state.y;
    if(!m.visible||!p)return;
    const t=.07+.93*(1-p.life),d=this.impactDummy;
    const x=(p.fromX+.5+(p.toX-p.fromX)*t)*CELL_SIZE,z=(p.fromY+.5+(p.toY-p.fromY)*t)*CELL_SIZE;
    d.position.set(x,1.31-.60*t+Math.sin(t*Math.PI)*.34,z);
    d.rotation.set(0,Math.atan2(this.camera.position.x-x,this.camera.position.z-z),t*11);
    d.scale.setScalar(.23);d.updateMatrix();m.setMatrixAt(0,d.matrix);m.instanceMatrix.needsUpdate=true;
  }
  private updateImpactCards(state:GameState,anim:ViewportAnimState):void {
    const p=anim.impact,m=this.impactCards;
    if(!p||p.life<=0||p.kind==='hurt'||p.kind==='curse'){m.visible=false;return;}
    const foe=state.enemies.find(e=>e.id===p.enemyId);
    if(p.target==='enemy'&&(!foe||foe.floor!==state.floor)){m.visible=false;return;}
    m.visible=true;
    const age=1-p.life,kind:DungeonSprite=p.kind==='block'||p.kind==='glance'?'spark_chip':p.kind==='blood'?'blood_trace':p.kind==='spirit'?'ectoplasm_trace':p.kind==='smoke'?'smoke_clump':'stone_dust';
    const atlas=m.geometry.getAttribute('atlasCell'),d=this.impactDummy,cam=this.camera.position;
    const node=foe&&this.enemyNodes.get(foe.id),ex=node?.group.position.x??((foe?.x??state.x)+.5)*CELL_SIZE,ez=node?.group.position.z??((foe?.y??state.y)+.5)*CELL_SIZE;
    const yaw=Math.atan2(cam.x-ex,cam.z-ez);
    const camDir=this.cam.angle;
    const near=p.target!=='enemy';
    const ox=near?cam.x+Math.cos(camDir)*.95:ex+Math.sin(yaw)*.12,oz=near?cam.z+Math.sin(camDir)*.95:ez+Math.cos(yaw)*.12;
    const h=near?cam.y-.32:p.kind==='dust'?.10:(node?.baseH??1.4)*.50;
    const count=p.strong?10:7;m.count=count;
    for(let i=0;i<count;i++){
      const a=i*2.39996+p.id*.37,spread=.14+age*(p.kind==='smoke'?.36:.57),rise=p.kind==='dust'?.30:p.kind==='smoke'?.52:.41;
      d.position.set(ox+Math.cos(a)*spread,Math.max(.05,h+Math.sin(a*.7)*.09+age*rise-.38*age*age),oz+Math.sin(a)*spread);
      d.rotation.set(0,Math.atan2(cam.x-d.position.x,cam.z-d.position.z),a*.30+age);
      const size=(p.kind==='smoke'?.42:p.kind==='dust'?.18:.12)*(1+((i%3)*.18))*(.36+.64*p.life);
      d.scale.setScalar(size);d.updateMatrix();m.setMatrixAt(i,d.matrix);atlas.setXY(i,...spriteCell(kind));
    }
    m.instanceMatrix.needsUpdate=true;atlas.needsUpdate=true;
  }

  private updatePooledWorldLights(playerX: number, playerZ: number, timeSec: number, stableCave=false, house=false): void {
    _vLightSort.length = 0;
    for (let i = 0; i < this.worldLights.length; i++) {
      const a = this.worldLights[i];
      if (a.baseIntensity <= 0) continue;
      const dx = a.x - playerX;
      const dz = a.z - playerZ;
      _vLightSort.push({ anchor: a, distSq: dx * dx + dz * dz });
    }
    _vLightSort.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < this.worldLightPool.length; i++) {
      const pl = this.worldLightPool[i];
      if (i < _vLightSort.length && _vLightSort[i].distSq < 280) {
        const a = _vLightSort[i].anchor;
        const flick =
          a.kind === 'moon'
            ? 1.0
            : a.kind === 'crimson'
            ? 0.78 + Math.sin(timeSec * 3.1 + a.phase) * 0.28
            : 0.88 + Math.sin(timeSec * 12.2 + a.phase) * 0.14;
        pl.visible = true;
        const fire=fireMotion(timeSec,a.phase);
        const candle=a.kind==='sconce';
        pl.position.set(a.x+(candle?fire.x:0),a.y+(candle?fire.y:0),a.z+(candle?fire.z:0));
        pl.color.setHex(a.color);
        if(candle)pl.color.lerp(_sconceTint,fire.warmth*.16);
        pl.intensity = a.baseIntensity * (candle?fire.intensity:flick) * (house?lampGain(a.kind,this.cellaCosy):1);
        pl.distance = a.distance;
      } else {
        pl.visible = stableCave;
        pl.intensity = 0;
      }
    }
  }

  /** Replace the art only after its complete idle/attack pair is available. */
  private async applyAuthoredEnemyPass(): Promise<void> {
    await Promise.all(AUTHORED_ENEMY_IDS.map(async id => {
      try {
        const art = await loadAuthoredEnemySet(id);
        if (this.disposed) {
          art.colorFrames.forEach(tex=>tex.dispose());
          return;
        }
        this.spriteSets[id]=art;
        this.ownedTextures.push(...art.colorFrames);
        for (const [key,node] of this.enemyNodes) {
          if (node.artId===id) this.removeEnemyNode(key,node);
        }
      } catch {
        if (!this.disposed) {this.artFailures.add('Nepřítel: '+AUTHORED_ENEMY_LABELS[id]);console.warn('Subterraneum: fallback enemy art retained: '+id);}
      }
    }));
  }

  private removeEnemyNode(id:string,node:EnemyBillboardNode):void {
    this.enemyGroup.remove(node.group);
    if(node.death)disposeDeath(node.death);
    node.fire?.dispose();
    node.vitModel?.dispose();node.wolfModel?.dispose();node.wraithModel?.dispose();node.spiderModel?.dispose();node.caveModel?.dispose();node.giantModel?.dispose();node.flyModel?.dispose();node.web?.dispose();
    node.bodyMesh.geometry.dispose();
    node.bodyMat.dispose();
    node.shadowMesh.geometry.dispose();
    for(const o of [...node.smoke,node.traces,node.tell])o.geometry.dispose();
    node.windupRing.geometry.dispose();
    node.windupRingMat.dispose();
    (node.shadowMesh.material as THREE.Material).dispose();
    this.enemyNodes.delete(id);
  }

  /** Only instantiated, living volumetric actors own contact audio. Sprites
   * (including generated cave enemies) retain the existing fallback cues. */
  /** Eases the view a little down while a low animal is fighting just ahead,
   * or while one stands at a wall spring on a narrow screen, so that neither is
   * hidden behind the combat panel. A picture only: the player's own pitch and
   * the rules are untouched. */
  private glanceAtLowFoe(state:GameState,anim:ViewportAnimState,x:number,z:number,angle:number,dt:number):number{
    const rt=anim.realtimeView?.active?anim.realtimeView:undefined;
    const ahead=state.enemies.some(e=>{
      if(e.defeated||e.floor!==state.floor||!LOW_FOES.has(e.sprite))return false;
      const snap=rt?.enemies.get(e.id);
      const fighting=rt?Boolean(snap&&['chase','windup','strike','recover','staggered','orbit'].includes(snap.aiState)):e.id===state.activeEnemyId;
      if(!fighting)return false;
      const dx=(snap?snap.wx:e.x+.5)*CELL_SIZE-x,dz=(snap?snap.wz:e.y+.5)*CELL_SIZE-z,d=Math.hypot(dx,dz);
      return d<5&&(dx*Math.cos(angle)+dz*Math.sin(angle))>d*.72;
    });
    // Also while someone ahead is going down, so the fall is not lost below the view.
    const falling=[...this.enemyNodes.values()].some(n=>{
      if(!n.death||this.sceneTime-n.death.start>2.4)return false;
      const dx=n.group.position.x-x,dz=n.group.position.z-z,d=Math.hypot(dx,dz);
      return d<5&&(dx*Math.cos(angle)+dz*Math.sin(angle))>d*.72;
    });
    const covered=anim.coveredBelow??0;
    const spring=covered>0&&!!springFacing(state)?-.75*covered:0;
    const want=Math.min(spring,ahead?-(0.12+0.35*Math.min(0.4,rt?anim.panelBelow??0:0.15)):falling?-.14:0);
    this.lowGlance+=(want-this.lowGlance)*Math.min(1,dt*3.5);
    return this.lowGlance;
  }

  public activeActorIds():ReadonlySet<string>{
    return new Set([...this.enemyNodes.values()].filter(n=>(n.vitModel||n.wolfModel||n.wraithModel||n.spiderModel||n.caveModel)&&n.deathStartedAt===null).map(n=>n.id));
  }
  public drainSplashes():DripSplash[]{return this.splashes.splice(0);}

  public drainActorContacts():ActorContact[]{
    const out:ActorContact[]=[];
    for(const n of this.enemyNodes.values()){
      if(n.deathStartedAt!==null)continue;
      for(const f of n.vitModel?.locomotion.drainFootfalls()??[])out.push({enemyId:n.id,x:f.foot.x,z:f.foot.z,kind:'boot',motion:f.kind});
      out.push(...n.wolfModel?.locomotion.drainContacts()??[],...n.wraithModel?.locomotion.drainContacts()??[],...n.spiderModel?.locomotion.drainContacts()??[],...n.caveModel?.locomotion.drainContacts()??[]);
    }
    return out;
  }

  private updateEnemies(state: GameState, timeSec: number, anim: ViewportAnimState): void {
    const aliveIds = new Set<string>();
    const camPos = this.camera.position;
    const trace=combatSoundTrace(state),primaryAttack=trace.enemyAttack;
    // Static floors/editor previews use the same silk geometry. Cave nests
    // are owned by their chunk, so abandoned ones survive unload/reload.
    const desired=new Map<string,NonNullable<DungeonEnemy['spiderBrood']>>();
    if(state.floor!==3)for(const e of state.enemies)if(e.floor===state.floor&&e.sprite==='spider_mother'&&e.spiderBrood){
      const b=e.spiderBrood;desired.set(state.floor+':'+b.id+':'+b.homeX+','+b.homeY+':'+b.x0+','+b.y0,b);
    }
    for(const [key,w] of this.staticSpiderWebs)if(!desired.has(key)){w.dispose();this.staticSpiderWebs.delete(key);}
    for(const [key,b] of desired)if(!this.staticSpiderWebs.has(key)){const web=createSpiderWeb(b,(x,y)=>tileAt(state,state.floor,x,y));this.scene.add(web.group);this.staticSpiderWebs.set(key,web);}

    let fireDistance=Infinity,fireNode:EnemyBillboardNode|undefined;

    for (const enemy of state.enemies) {
      if (enemy.defeated || enemy.floor !== state.floor || state.floor===3&&!this.caveRenderer?.ready(state,enemy.x,enemy.y)) continue;
      aliveIds.add(enemy.id);
      let node = this.enemyNodes.get(enemy.id);
      // A fall cannot be undone, so one who stands again is drawn anew.
      if(node&&node.deathStartedAt!==null){this.removeEnemyNode(enemy.id,node);node=undefined;}
      if (!node) {
        node = this.createEnemyNode(enemy);
        this.enemyNodes.set(enemy.id, node);
        matteTree(node.group);this.enemyGroup.add(node.group);
      }
      const bound=!!anim.webbed?.has(enemy.id);
      if(bound&&!node.web){node.web=createWebWrap(Math.max(.7,node.baseH),Math.max(.8,node.baseW));node.group.add(node.web.mesh);}
      else if(!bound&&node.web){node.web.dispose();node.web=undefined;}
      node.group.visible=anim.realtimeView?.soul?.targetId!==enemy.id&&!(anim.director?.enemyId===enemy.id&&anim.director.k>.5);
      if(!node.group.visible)continue;
      const wingedPet=node.flyModel&&anim.wingedPets?.get(enemy.id);
      if(wingedPet){
        node.group.position.copy(wingedPet.position);node.shadowMesh.visible=node.windupRing.visible=false;
        node.bodyMesh.position.set(0,0,0);node.bodyMesh.rotation.set(0,node.flyModel!.ready?0:Math.atan2(camPos.x-wingedPet.position.x,camPos.z-wingedPet.position.z),0);node.bodyMesh.scale.setScalar(1);
        node.bodyMat.visible=!node.flyModel!.ready;node.flyModel!.root.quaternion.copy(wingedPet.quaternion);
        node.flyModel!.pose(timeSec,wingedPet.airborne);
        node.wingY=wingedPet.position.y;node.wingAt=timeSec;continue;
      }
      const pet=node.flyModel&&anim.flyPets?.get(enemy.id);
      if(pet){
        // a friend about her room: the model hangs as told, with none of the shadow and signs of a foe on a square
        const ready=node.flyModel!.ready;
        node.group.position.copy(pet.position);node.shadowMesh.visible=node.windupRing.visible=false;
        node.bodyMesh.position.set(0,0,0);node.bodyMesh.rotation.set(0,ready?0:Math.atan2(camPos.x-pet.position.x,camPos.z-pet.position.z),0);
        node.bodyMesh.scale.setScalar(ready?1:FLY_PET.scale);node.bodyMat.visible=!ready;
        node.flyModel!.root.quaternion.copy(pet.quaternion);node.flyModel!.pose(timeSec,pet.airborne);
        continue;
      }
      const set = this.spriteSets[node.artId];
      const model=node.vitModel??node.wolfModel??node.wraithModel??node.spiderModel??node.caveModel;
      const rtSnap = anim.realtimeView?.active ? anim.realtimeView.enemies.get(enemy.id) : undefined;
      if(node.giantModel){
        const x=rtSnap?rtSnap.wx*CELL_SIZE:(enemy.x+.5)*CELL_SIZE,z=rtSnap?rtSnap.wz*CELL_SIZE:(enemy.y+.5)*CELL_SIZE;
        node.group.position.set(x,0,z);
        const attack=primaryAttack?.enemy.id===enemy.id;
        if(rtSnap?.aiState==='strike'&&node.lastRtState!=='strike'||!rtSnap&&attack&&node.lastFxId!==state.nextLogId){
         node.attackStartedAt=timeSec;node.lastFxId=state.nextLogId;
        }
        node.lastRtState=rtSnap?.aiState;
        const yaw=Math.atan2(camPos.x-x,camPos.z-z);
        node.giantModel.pose(timeSec,!!enemy.roam?.giantProvoked,yaw,rtSnap?.windupProgress??0,node.attackStartedAt,rtSnap?.hitRecoil??0);
        node.windupRing.visible=!!rtSnap&&rtSnap.windupProgress>0;
        if(node.windupRing.visible){node.windupRing.scale.setScalar(1.15-rtSnap!.windupProgress*.35);node.windupRingMat.color.setHex(rtSnap!.windupProgress>.7?0xff4c38:0xe8a840);}
        continue;
      }
      const rtEngaged = Boolean(rtSnap && rtSnap.aiState !== 'idle');
      const isActive = enemy.id === state.activeEnemyId;
      const supportIndex=trace.spiderSupport?.findIndex(e=>e.enemy.id===enemy.id)??-1;
      const resolvedAttack=supportIndex>=0?trace.spiderSupport![supportIndex]:primaryAttack;
      // Changing intentIndex is evidence of a resolved counterattack, including a blocked blow.
      // In real-time 3D mode, entering 'strike' triggers the articulated 3D model's attack animation!
      if (rtSnap) {
        if (rtSnap.aiState === 'strike' && node.lastRtState !== 'strike') {
          // The wind-up has already been shown while it charged: cave creatures strike at once.
          node.attackStartedAt = node.caveModel ? timeSec - .12 : timeSec;
          node.blocked = false;
          node.vitAttackKind = enemy.intents[enemy.intentIndex % enemy.intents.length]?.kind ?? 'heavy';
        }
        node.lastRtState = rtSnap.aiState;
      } else {
        node.lastRtState = undefined;
        if(resolvedAttack?.enemy.id===enemy.id&&node.lastFxId!==state.nextLogId){
          node.attackStartedAt=timeSec+(supportIndex>=0?.68+.26*supportIndex:model?(anim.actorAttack?.logId===state.nextLogId&&anim.actorAttack.enemyId===enemy.id?anim.actorAttack.delay:resolvedAttack.opportunity?.04:.39):(resolvedAttack.opportunity?0:.25));node.blocked=resolvedAttack.guarded;node.lastFxId=state.nextLogId;node.vitAttackKind=resolvedAttack.intent;
        }else if(isActive && enemy.intentIndex!==node.lastIntentIndex){node.attackStartedAt=timeSec;node.blocked=false;node.vitAttackKind=enemy.intents[node.lastIntentIndex]?.kind??'heavy';}
      }
      node.lastIntentIndex=enemy.intentIndex;
      let motion=enemyAttackMotion(timeSec-node.attackStartedAt);
      const visual=enemyVisualState(enemy,isActive || rtEngaged);
      const baseHit = isActive && (anim.impact?.target==='enemy'||(!anim.impact&&state.lastFx?.target==='enemy')) ? anim.hitFlash : 0;
      const measuredHit = Math.max(baseHit, rtSnap?.hitRecoil ?? 0);
      const recoil = measuredHit*0.24;
      const targetX = rtSnap ? rtSnap.wx * CELL_SIZE : (enemy.x+.5)*CELL_SIZE;
      const targetZ = rtSnap ? rtSnap.wz * CELL_SIZE : (enemy.y+.5)*CELL_SIZE;
      if(!model&&!rtSnap&&(targetX!==node.walkToX||targetZ!==node.walkToZ)){
        const previous=enemyWalkMotion(timeSec-node.walkStartedAt).travel;
        const oneTile=Math.abs(targetX-node.walkToX)+Math.abs(targetZ-node.walkToZ)===CELL_SIZE;
        node.walkFromX=oneTile?node.walkFromX+(node.walkToX-node.walkFromX)*previous:targetX;
        node.walkFromZ=oneTile?node.walkFromZ+(node.walkToZ-node.walkFromZ)*previous:targetZ;
        node.walkToX=targetX;node.walkToZ=targetZ;node.walkStartedAt=oneTile?timeSec:-Infinity;
      }
      const walking=enemyWalkMotion(timeSec-node.walkStartedAt);
      const facing=awarenessOf(enemy,state).facing;
      const yaw = rtSnap
        ? rtSnap.aiState === 'idle'
          ? Math.PI - facing * Math.PI / 2
          : rtSnap.aiState === 'fleeing'
            ? Math.atan2(targetX - camPos.x, targetZ - camPos.z)
            : Math.atan2(camPos.x - targetX, camPos.z - targetZ)
        : isActive || supportIndex >= 0
          ? Math.atan2(state.x - enemy.x, state.y - enemy.y)
          : Math.PI - facing * Math.PI / 2;
      const engagedForModel = isActive || rtEngaged;
      const vitGround=node.vitModel?.advance(timeSec,targetX,targetZ,yaw,engagedForModel,!!rtSnap);
      const wolfGround=node.wolfModel?.advance(timeSec,targetX,targetZ,yaw,engagedForModel,!!rtSnap);
      const wraithGround=node.wraithModel?.advance(timeSec,targetX,targetZ,yaw,engagedForModel,!!rtSnap);
      const spiderGround=node.spiderModel?.advance(timeSec,targetX,targetZ,yaw,engagedForModel||supportIndex>=0,!!rtSnap);
      const caveGround=node.caveModel?.advance(timeSec,targetX,targetZ,yaw,engagedForModel,!!rtSnap);
      const ground=vitGround??wolfGround??wraithGround??spiderGround??caveGround;
      if(!rtSnap && ground&&ground.motion!=='idle'&&Number.isFinite(node.attackStartedAt)&&timeSec-node.attackStartedAt<.76){
        // Finish the physical turn/approach before swinging, only when necessary.
        node.attackStartedAt=Math.max(node.attackStartedAt,timeSec+.02);
        motion=enemyAttackMotion(timeSec-node.attackStartedAt);
      }
      const ex = ground?.x ?? (rtSnap ? targetX : node.walkFromX+(node.walkToX-node.walkFromX)*walking.travel);
      const ez = ground?.z ?? (rtSnap ? targetZ : node.walkFromZ+(node.walkToZ-node.walkFromZ)*walking.travel);
      // A giant on the wing climbs, gathers and stoops; one at rest hangs where it was put, or stands if it is a bird in the open
      const winged=wingedSpell(enemy.sprite),roofed=!getLocationInfo(state).isOutdoors,resting=!!winged&&dormantWinged(enemy);
      let wingPitch=0,wingY=resting?(winged==='monedula'&&!roofed?.2:FOE_FLIGHT.rest):0;
      if(winged&&!resting){
        const flown=flyFoe(node.wingY??FOE_FLIGHT.rest,foeHeight(winged,{state:rtSnap?.aiState,windup:rtSnap?.windupProgress,lunge:rtSnap?.lungeAmount,time:timeSec,phase:enemy.x,roofed}),rtSnap?.aiState==='strike',timeSec-(node.wingAt??timeSec));
        wingY=flown.y;wingPitch=flown.pitch;
      }
      if(winged){node.wingY=wingY;node.wingAt=timeSec;}
      const hoverY = winged?wingY:enemy.sprite==='giant_fly'?.83+Math.sin(timeSec*7+enemy.x)*.11-(rtSnap?.lungeAmount??0)*.32 : enemy.sprite === 'wraith' ? 0.14 + Math.sin(timeSec * 2.5) * 0.07 : 0;
      const dx = ex-camPos.x;
      const dz = ez-camPos.z;
      const dist = Math.max(0.01,Math.hypot(dx,dz));
      const animal=isAnimalEnemy(enemy.sprite);
      const lungeScale = enemy.sprite==='wolf'?0.38:enemy.sprite==='wraith'?0.22:enemy.sprite==='giant_toad'?.50:animal?.36:0.27;
      const lunge = rtSnap
        ? rtSnap.lungeAmount * lungeScale
        : (set.authored||animal) && isActive
          ? motion.lunge*(node.blocked?.45:1)*lungeScale
          : 0;
      const displacement=model?0:recoil-lunge;
      node.group.position.set(ex+dx/dist*displacement,winged&&!roofed?terrainHeight(state,ex,ez):0,ez+dz/dist*displacement);
      const walkLift=!isActive&&!rtSnap&&walking.moving
        ? walking.stride*(enemy.sprite==='giant_toad'?.14:enemy.sprite==='giant_snake'||enemy.sprite==='wraith'?0:.035):0;
      const billboardYaw=Math.atan2(camPos.x-ex,camPos.z-ez);
      node.bodyMesh.position.y=model?0:hoverY+walkLift+(isActive&&enemy.sprite==='giant_toad'?motion.lunge*.34:0);
      node.bodyMesh.rotation.x=0;
      node.bodyMesh.rotation.y=model?0:billboardYaw;
      if(node.flyModel){
        node.bodyMat.visible=!node.flyModel.ready;
        node.flyModel.pose(timeSec+enemy.x*.03,!resting);
        node.flyModel.root.rotation.order='YXZ';
        node.flyModel.root.rotation.set((rtSnap?.lungeAmount??0)*.32+wingPitch,yaw-billboardYaw,0);
      }
      node.bodyMesh.rotation.z=set.authored && measuredHit>0.01 ? Math.sin(measuredHit*Math.PI)*0.065 : 0;
      node.bodyMesh.scale.set(1,1,1);
      const breathing=Math.sin(timeSec*(enemy.sprite==='wolf'?3.0:2.6)+enemy.x+enemy.y);
      if(set.authored) {
        // Grounded gentle breathing. The origin remains exactly on the feet.
        node.bodyMesh.scale.set(1+breathing*0.005+(!isActive&&walking.moving&&enemy.sprite==='giant_snake'?walking.stride*.045:0),1+breathing*0.009+(isActive?motion.lean:0),1);
        if(!isActive&&walking.moving&&enemy.sprite!=='wraith')node.bodyMesh.rotation.z=Math.sin(walking.travel*Math.PI*2)*.018;
      }
      // Wounded posture/intent preparation is grounded on feet; never teleports.
      const basePrep=visual.windup&&!motion.attacking?(.5+.5*Math.sin(timeSec*3.4+enemy.x*.3)):0;
      const preparation = rtSnap ? Math.max(basePrep, rtSnap.windupProgress) : basePrep;
      const isStaggered = visual.unbalanced || rtSnap?.aiState === 'staggered';
      node.bodyMesh.scale.y*=visual.wounded?.965:1;
      node.bodyMesh.scale.y*=isStaggered?.94:1;
      node.bodyMesh.scale.y*=1-preparation*.025;
      node.bodyMesh.rotation.z+=isStaggered?.035:preparation*.018;
      if(model){
        // No camera-facing plane or fake sprite-scale motion on a solid actor.
        node.bodyMesh.rotation.set(0,0,0);node.bodyMesh.scale.set(1,1,1);
        const pose={time:timeSec,attackElapsed:timeSec-node.attackStartedAt,
          attackKind:node.vitAttackKind,nextKind:enemy.intents[enemy.intentIndex % enemy.intents.length]?.kind,room:dist,
          blocked:node.blocked,windup:preparation,wounded:visual.wounded,
          unbalanced:isStaggered,hit:measuredHit};
        node.vitModel?.pose({...pose,ground:vitGround});
        node.wolfModel?.pose({...pose,ground:wolfGround});
        node.wraithModel?.pose({...pose,ground:wraithGround});
        node.spiderModel?.pose({...pose,ground:spiderGround,angry:!!enemy.roam?.spiderAngry||rtEngaged});
        node.caveModel?.pose({...pose,ground:caveGround});
        // The contact shadow stays under a leaping body.
        if(node.caveModel)node.shadowMesh.position.set(node.caveModel.root.position.x,.016,node.caveModel.root.position.z);
        if(wolfGround||spiderGround||caveGround)node.shadowMesh.rotation.y=(wolfGround??spiderGround??caveGround)!.yaw;
      }
      // Real-time 3D ground telegraph ring (contracts from amber -> crimson during wind-up; cyan when staggered)
      if (rtSnap && rtSnap.windupProgress > 0.02) {
        node.windupRing.visible = true;
        const ringScale = 1.18 - rtSnap.windupProgress * 0.44;
        node.windupRing.scale.setScalar(ringScale);
        node.windupRingMat.color.setHex(rtSnap.windupProgress > 0.72 ? 0xff4c38 : 0xe8a840);
        node.windupRingMat.opacity = 0.34 + rtSnap.windupProgress * 0.56;
      } else if (rtSnap && rtSnap.aiState === 'staggered') {
        node.windupRing.visible = true;
        node.windupRing.scale.setScalar(0.95);
        node.windupRingMat.color.setHex(0x88c9e8);
        node.windupRingMat.opacity = 0.44;
      } else {
        node.windupRing.visible = false;
      }
      node.traces.visible=visual.wounded&&enemy.sprite!=='fire_guardian';
      node.traces.position.set(.13,.027,-.13);
      node.traces.scale.set(Math.min(.74,node.baseH*.45),.48,1);
      node.traces.rotation.set(-Math.PI/2,0,.45);
      node.smoke.forEach((smoke,i)=>{
        smoke.visible=visual.blinded;const angle=timeSec*2.7+i*Math.PI*2/node.smoke.length;
        smoke.position.set(Math.cos(angle)*.23,node.baseH*.79+Math.sin(angle*1.7)*.09,Math.sin(angle)*.23);
        smoke.rotation.y=billboardYaw;smoke.rotation.z=Math.sin(angle)*.28;
        smoke.scale.setScalar(.36+i*.04);
      });
      node.tell.visible=visual.magic&&!motion.attacking;
      node.tell.position.set(Math.sin(timeSec*4.4)*.06,node.baseH*.52+.06*Math.sin(timeSec*6),.10);
      node.tell.rotation.y=billboardYaw;node.tell.scale.setScalar(.17+preparation*.10);
      const frameIdx=set.authored?(isActive&&(motion.attacking||enemy.sprite==='fire_guardian'&&visual.windup)?1:0):animal?(isActive&&motion.attacking?2:Math.sin(timeSec*3.1+enemy.x+enemy.y)>.65?1:0): ((Math.floor(timeSec*4.2+enemy.x+enemy.y)%set.colorFrames.length)+set.colorFrames.length)%set.colorFrames.length;
      if(enemy.sprite==='fire_guardian'){
        node.fire?.update(timeSec,node.artId,!!set.authored,frameIdx,node.baseW,node.baseH,set.footRatio,visual.wounded?.83:1);
        if(dist<8&&dist<fireDistance&&enemySight(state,enemy,state)){fireDistance=dist;fireNode=node;}
      }
      const nextColor=set.colorFrames[frameIdx];
      const nextEmissive=set.emissiveFrames[frameIdx];
      if(node.bodyMat.map!==nextColor) {
        node.bodyMat.map=nextColor;
        node.bodyMat.emissiveMap=nextEmissive;
        node.bodyMat.needsUpdate=true;
      }
      node.bodyMat.color.setHex(measuredHit>0.12?0xeed4b9:visual.wounded?0xc7b8ab:visual.magic?0xd4e3e4:0xffffff);
      if(set.authored) {
        node.bodyMat.emissive.setHex(measuredHit>0.12?0xffbd86:0xffffff);
        node.bodyMat.emissiveIntensity=(enemy.sprite==='fire_guardian'?.58:enemy.sprite==='wraith'?0.23:0.135)+measuredHit*0.45;
      } else if (measuredHit>0.05) {
        node.bodyMat.emissive.setHex(0xffd28a);
        node.bodyMat.emissiveIntensity=1.1+measuredHit*2.2;
      } else {
        node.bodyMat.emissive.setHex(0xffffff);
        node.bodyMat.emissiveIntensity=enemy.sprite==='wraith'?1.35:1.05;
      }
      model?.appearance(node.bodyMat.color,node.bodyMat.emissive,node.bodyMat.emissiveIntensity);
    }

    // The nearest living guardian uses one light. Cave mode keeps the slot
    // at zero intensity even when empty to avoid recompiling material variants.
    if(fireNode){
      if(!this.guardianLight.parent)this.scene.add(this.guardianLight);
      this.guardianLight.position.set(fireNode.group.position.x,fireNode.baseH*.48,fireNode.group.position.z);
      this.guardianLight.intensity=8.5+1.25*Math.sin(timeSec*9.3)+.55*Math.cos(timeSec*17.4);
    }else{
      this.guardianLight.intensity=0;
      if(state.floor===3){if(!this.guardianLight.parent)this.scene.add(this.guardianLight);}
      else this.guardianLight.removeFromParent();
    }

    this.updateRemains(state,timeSec,aliveIds);
    this.updateQuestPegs(state,timeSec);
    for(const [id,node] of this.enemyNodes)if(!aliveIds.has(id))this.removeEnemyNode(id,node);
  }

  /** A peg marks where an accepted quest points. A hunt has none: the animal is the mark. */
  private updateQuestPegs(state:GameState,timeSec:number):void {
    const shown=new Set<string>();
    for(const mark of questMarks(state)){
      if(mark.area||mark.ready||Math.max(Math.abs(mark.x-state.x),Math.abs(mark.y-state.y))>10||!this.caveRenderer?.ready(state,mark.x,mark.y))continue;
      const id=`${mark.questId}:${mark.x},${mark.y}`;
      let peg=this.questPegs.get(id);
      if(!peg){peg=createQuestPeg();peg.root.position.copy(pegPosition(mark.x,mark.y));this.questPegs.set(id,peg);this.scene.add(peg.root);}
      peg.update(timeSec);shown.add(id);
    }
    for(const [id,peg] of this.questPegs)if(!shown.has(id)){this.scene.remove(peg.root);peg.dispose();this.questPegs.delete(id);}
  }

  /** The killed fall where they stood and stay there: bodies, ectoplasm, ash. */
  private updateRemains(state:GameState,timeSec:number,shown:Set<string>):void {
    this.bodyIds.clear();this.sceneTime=timeSec;
    for(const r of remainsHere(state)){
      if(shown.has(r.id)||Math.max(Math.abs(r.x-state.x),Math.abs(r.y-state.y))>10)continue;
      if(state.floor===3&&!this.caveRenderer?.ready(state,r.x,r.y))continue;
      let node=this.enemyNodes.get(r.id);
      const fresh=!node;
      if(!node){
        node=this.createEnemyNode({id:r.id,sprite:r.sprite,look:r.look,floor:r.floor,x:r.x,y:r.y,intentIndex:0,intents:[],
          dnd:{archetype:r.sprite==='wraith'?'undead':'beast'}} as unknown as DungeonEnemy);
        this.enemyNodes.set(r.id,node);matteTree(node.group);this.enemyGroup.add(node.group);
      }
      shown.add(r.id);
      const model=node.vitModel??node.wolfModel??node.wraithModel??node.spiderModel??node.caveModel;
      if(node.giantModel){
        if(node.deathStartedAt===null)node.deathStartedAt=fresh?timeSec-4:timeSec;
        node.group.position.set((r.x+.5)*CELL_SIZE,0,(r.y+.5)*CELL_SIZE);
        node.giantModel.death(timeSec-node.deathStartedAt,r.yaw);node.windupRing.visible=false;
        this.bodyIds.add(r.id);continue;
      }
      if(node.flyModel){
        if(node.deathStartedAt===null)node.deathStartedAt=fresh?timeSec-2:timeSec;
        const t=Math.max(0,Math.min(1,(timeSec-node.deathStartedAt)/.55));
        node.group.visible=true;node.group.position.set((r.x+.5)*CELL_SIZE,0,(r.y+.5)*CELL_SIZE);
        node.bodyMesh.position.set(0,.83*(1-t*t),0);node.bodyMesh.rotation.set(0,r.yaw,t*Math.PI*.85);
        node.bodyMesh.scale.set(1,1,1);node.flyModel.root.rotation.set(0,0,0);node.flyModel.pose(timeSec,false);
        node.bodyMat.visible=!node.flyModel.ready;node.windupRing.visible=false;this.bodyIds.add(r.id);continue;
      }
      // A painted stand-in (art still loading) cannot lie down.
      if(!model){node.group.visible=false;continue;}
      if(!node.death){
        node.death=createDeath(node.group,r,fresh?SETTLED:timeSec,fresh?new THREE.Vector3((r.x+.5)*CELL_SIZE,0,(r.y+.5)*CELL_SIZE):node.group.position,
          this.spriteSets[node.artId].authored?(r.sprite==='wraith'?.23:.135):1.05);
        node.deathStartedAt=node.death.start;
        if(fresh)model.root.rotation.y=r.yaw;
        for(const o of [...node.smoke,node.tell,node.traces,node.windupRing])o.visible=false;
        node.bodyMesh.position.set(0,0,0);node.bodyMesh.rotation.set(0,0,0);node.bodyMesh.scale.set(1,1,1);
      }
      this.bodyIds.add(r.id);
      updateDeath(node.death,node.group,model,node.shadowMesh,timeSec);
    }
  }

  private createEnemyNode(enemy: DungeonEnemy): EnemyBillboardNode {
    const artId=enemyArtId(enemy),set=this.spriteSets[artId];
    // Physically realistic heights relative to 2.65m Gothic wall height!
    const baseH = wingedSpell(enemy.sprite)?(isWingedFriend(enemy)?.36:.7):enemy.sprite==='giant_fly'?.55:enemy.sprite==='stone_giant'?6.6:(enemy.sprite==='spider_mother'?1.1:enemy.sprite==='spiderling'?.52:enemy.sprite === 'wolf' ? 1.06 : enemy.sprite === 'wraith' ? 1.88 : enemy.sprite==='giant_rat'?1.13:enemy.sprite==='giant_snake'?1.70:enemy.sprite==='giant_toad'?1.32:enemy.sprite==='fire_guardian'?1.96:1.82) * (set.heightScale??1);
    const baseW = enemy.sprite==="stone_giant"?4.86:baseH * set.aspect;

    // Shift geometry up so local y = 0 sits EXACTLY at footBottomY (zero floating!)
    const footPadFraction = 1 - set.footRatio;
    const geo = new THREE.PlaneGeometry(baseW, baseH);
    geo.translate(0, baseH * (0.5 - footPadFraction), 0);

    const bodyMat = makeMatte(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: set.colorFrames[0],
      emissiveMap: set.emissiveFrames[0],
      emissive: 0xffffff,
      emissiveIntensity: set.authored ? (enemy.sprite==='wraith'?0.23:0.135) : 1.05,
      alphaTest: set.authored ? 0.15 : 0.45,
      roughness: 0.88,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }));

    const bodyMesh = new THREE.Mesh(geo, bodyMat);
    bodyMesh.castShadow = !this.isSoftwareGl;
    let vitModel:SmugglerVitModel|undefined,wolfModel:WolfModel|undefined,wraithModel:WraithModel|undefined,spiderModel:SpiderModel|undefined,caveModel:CaveCreatureModel|undefined;
    const winged=wingedSpell(enemy.sprite);
    const flyModel=winged?new WingedModel(winged,isWingedFriend(enemy)):enemy.sprite==='giant_fly'?new FlyModel():undefined;
    if(flyModel){if(!winged)flyModel.root.scale.setScalar(isFriendlyFly(enemy)?FLY_PET.scale:1);bodyMesh.add(flyModel.root);}
    const giantModel=enemy.sprite==='stone_giant'?new StoneGiantModel():undefined;
    if(giantModel){bodyMat.visible=false;bodyMesh.castShadow=false;bodyMesh.add(giantModel.root);}
    const kind=namedModel(enemy,!!set.authored);
    if(kind||isSpider(enemy.sprite)||set.authored){
      try{
        if(isSpider(enemy.sprite))spiderModel=new SpiderModel(enemy.sprite==='spider_mother',enemy.id,isCellaSpider(enemy)?FRIENDLY_SPIDER_SIZE:1);
        if(set.authored&&artId==='smuggler')vitModel=new SmugglerVitModel(set.colorFrames[0]);
        else if(set.authored&&artId==='wolf')wolfModel=new WolfModel(set.colorFrames[0],enemy.id);
        else if(set.authored&&artId==='wraith')wraithModel=new WraithModel(set.colorFrames[0],enemy.id);
        if(set.authored&&isCaveModelArt(artId))caveModel=new CaveCreatureModel(artId,set.colorFrames[0],enemy.id);
        const model=vitModel??wolfModel??wraithModel??spiderModel??caveModel;
        if(model){
          model.root.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=!this.isSoftwareGl;});
          bodyMat.visible=false;bodyMesh.castShadow=false;bodyMesh.add(model.root);
        }
      }catch(err){
        vitModel?.dispose();wolfModel?.dispose();wraithModel?.dispose();spiderModel?.dispose();caveModel?.dispose();
        vitModel=undefined;wolfModel=undefined;wraithModel=undefined;spiderModel=undefined;caveModel=undefined;
        console.warn('Subterraneum: fallback enemy sprite retained',enemy.id,err);
      }
    }

    // Soft radial contact shadow disc pinned directly on floor at y = 0.016
    const shW = giantModel?4.6:caveModel?caveModel.shadow[0]:spiderModel?2.16*spiderModel.scale:wolfModel ? .95 : vitModel ? 1.0 : (enemy.sprite === 'wolf'||isAnimalEnemy(enemy.sprite)) ? baseW * 0.96 : baseW * 0.95;
    const shD = giantModel?3.5:caveModel?caveModel.shadow[1]:spiderModel?1.95*spiderModel.scale:wolfModel ? 2.0 : vitModel ? .72 : enemy.sprite === 'wolf' ? 1.0 : 0.94;
    const shGeo = new THREE.PlaneGeometry(shW, shD);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      color: 0x05050a,
      transparent: true,
      opacity: enemy.sprite === 'wraith' ? 0.50 : 0.90,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shGeo, shMat);
    shadowMesh.position.y = 0.016;

    const group = new THREE.Group();
    group.add(shadowMesh, bodyMesh);
    const fire=enemy.sprite==='fire_guardian'&&!caveModel?new FireGuardianFlames(this.clutterAtlas):undefined;
    if(fire)bodyMesh.add(fire.mesh);
    const card=(kind:DungeonSprite,lit=false)=>{const m=new THREE.Mesh(this.clutterAtlas.geometry(false,kind),lit?this.clutterAtlas.lit:this.clutterAtlas.solid);m.visible=false;group.add(m);return m;};
    const smoke=Array.from({length:3},()=>card('smoke_clump',true));
    const traces=card(enemy.dnd.archetype==='undead'?'ectoplasm_trace':'blood_trace');
    const tell=card('spark_chip',true);

    const ringRadius = giantModel?2.45:Math.max(0.56, Math.min(1.05, Math.max(shW, shD) * 0.56));
    const windupRingGeo = new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 28);
    windupRingGeo.rotateX(-Math.PI / 2);
    const windupRingMat = new THREE.MeshBasicMaterial({
      color: 0xe8a840,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const windupRing = new THREE.Mesh(windupRingGeo, windupRingMat);
    windupRing.position.y = 0.032;
    windupRing.visible = false;
    group.add(windupRing);

    const x=(enemy.x+.5)*CELL_SIZE,z=(enemy.y+.5)*CELL_SIZE;
    return { id: enemy.id, spriteId: enemy.sprite, artId, walkFromX:x,walkFromZ:z,walkToX:x,walkToZ:z,walkStartedAt:-Infinity,
      group, bodyMesh, bodyMat, shadowMesh, baseH, baseW, fire, vitModel, wolfModel,wraithModel,spiderModel,caveModel,giantModel,flyModel, smoke,traces,tell,windupRing,windupRingMat,lastFxId:-1,blocked:false,lastIntentIndex:enemy.intentIndex, attackStartedAt:-Infinity, deathStartedAt:null };
  }

  /** Builds 4-frame crisp pixel-art DataTextures + emissive eye-glint DataTextures */
  private buildSpriteFrameSet(sprite: PixelSprite, glowEyes: boolean): SpriteFrameSet {
    const rawFrames = sprite.frames && sprite.frames.length > 0 ? sprite.frames : [sprite.pixels];
    const colorFrames: THREE.DataTexture[] = [];
    const emissiveFrames: THREE.DataTexture[] = [];

    const glowSet = new Set<number>([PALETTE_U32[17], PALETTE_U32[18], PALETTE_U32[24]]);

    for (const frame of rawFrames) {
      const colTex = createPixelDataTexture(frame, sprite.w, sprite.h, true, false, 1);
      colTex.minFilter = THREE.NearestFilter;
      colTex.generateMipmaps = false;
      this.ownedTextures.push(colTex);
      colorFrames.push(colTex);

      // Extract emissive glow pixels (predator amber eyes, wraith cyan eyes & censer!)
      const emBuf = new Uint32Array(frame.length);
      if (glowEyes) {
        for (let i = 0; i < frame.length; i++) {
          if (glowSet.has(frame[i])) emBuf[i] = frame[i];
        }
      }
      const emTex = createPixelDataTexture(emBuf, sprite.w, sprite.h, true, false, 1);
      emTex.minFilter = THREE.NearestFilter;
      emTex.generateMipmaps = false;
      this.ownedTextures.push(emTex);
      emissiveFrames.push(emTex);
    }

    return {
      colorFrames,
      emissiveFrames,
      aspect: sprite.w / Math.max(1, sprite.h),
      footRatio: (sprite.footBottomY + 1) / Math.max(1, sprite.h),
    };
  }

  private buildChalkDecalTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = '#efe7d2';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, 14);
      ctx.lineTo(50, 50);
      ctx.moveTo(50, 14);
      ctx.lineTo(14, 50);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  private silvaVisual: ReturnType<typeof buildSilvaForest> = null;

  /** Every change of the game state brings a new map object, so the same object means the same map. */
  /** Moon and the far town over the abbey grounds: they travel with the viewer, like the sky. */
  private skyline: THREE.Group | null = null;
  private foliageAt = {x:0,z:0};
  private signed: { map: FloorMap; floorId: number; text: string } | null = null;
  private computeLevelSignature(floorId: number, map: FloorMap): string {
    if (this.signed?.map === map && this.signed.floorId === floorId) return this.signed.text;
    if (floorId === PRECINCT) return `${PRECINCT}:${map.width}x${map.height}:${map.revision??''}`; // what changes there, the visual shows by itself
    let s = `${floorId}:${map.width}x${map.height}:${map.cellaLayout?cellaLayoutKey(map.cellaLayout):''}:${map.cellaHidden??''}:`;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.tiles[y][x];
        s += t.kind + ':' + (t.loot?.collected ? '1' : '0') + (t.chalkMark ? 'x' : '') + (t.looseBrick ? 'b' : '') + (t.lamp ? 'l' : '') + (t.catHole ? 'h' : '') + (t.barred ? 'i' : '') + (t.silva?JSON.stringify(t.silva):'') + (t.portal?JSON.stringify(t.portal):'');
      }
    }
    this.signed = { map, floorId, text: s };
    return s;
  }

  /** The one stone basin of a built floor, on its wall, with the tap that drips into it. */
  private crackArt: ReturnType<typeof createCrackAssets> | null = null;
  private addCracks(group:THREE.Group,floorId:number,map:FloorMap):void{
    for(const crack of cracksOn(floorId)){
      // a map drawn differently (an old save, the editor) may have a wall here: no crack then
      if(!crackSquares(crack).every(s=>{const t=map.tiles[s.y]?.[s.x];return t&&!isSolidRayWall(t);}))continue;
      if(!this.crackArt){
        this.crackArt=createCrackAssets(CELL_SIZE);
        this.ownedTextures.push(this.crackArt.texture);this.ownedMaterials.push(this.crackArt.material);this.ownedGeometries.push(this.crackArt.geometry);
      }
      const card=new THREE.Mesh(this.crackArt.geometry,this.crackArt.material);
      card.position.set((crack.x+(crack.side==='E'?1:.5))*CELL_SIZE,.016,(crack.y+(crack.side==='S'?1:.5))*CELL_SIZE);
      if(crack.side==='S')card.rotation.y=Math.PI/2;
      card.receiveShadow=!this.isSoftwareGl;card.name='floor-crack';
      group.add(card);
    }
  }

  private addWashBasins(group:THREE.Group,floorId:number,map:FloorMap):void{
    for(const b of BASINS){
      if(b.floor!==floorId)continue;
      const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][b.dir],here=map.tiles[b.y]?.[b.x],wall=map.tiles[b.y+dy]?.[b.x+dx];
      // An edited map may have no wall there any more; then there is nothing to hang it on
      if(!here||!wall||isSolidRayWall(here)||!isSolidRayWall(wall))continue;
      const water=new THREE.MeshStandardMaterial({color:0x3d7b8c,roughness:.12,metalness:.25,emissive:0x17414e,emissiveIntensity:.5});
      const {root,drop}=createWashBasin(this.propMats.stoneCarved,this.propMats.forgedIron,water);
      const x=(b.x+.5+dx*.47)*CELL_SIZE,z=(b.y+.5+dy*.47)*CELL_SIZE;
      root.position.set(x,BASIN_LIFT,z);root.rotation.y=-b.dir*Math.PI/2;group.add(root);
      this.drips.push({mesh:drop,phase:b.x*.37+b.y*.11,splash:{tile:{x:b.x,y:b.y},at:{x:b.x+dx*.47,y:b.y+dy*.47}}});
      this.worldLights.push({x:x-dx*.5,y:1.75,z:z-dy*.5,color:0x8fc4d8,baseIntensity:.85,distance:3.6,phase:b.x+b.y,kind:'sconce'});
    }
  }

  /** The drop that falls from each tap and the ice of Glacies, which comes and goes with the game. */
  private syncWater(state:GameState,timeSec:number):void{
    for(const d of this.drips){
      // A slow swelling at the spout, then a quick fall
      const turn=timeSec*.55+d.phase,cycle=Math.floor(turn),k=turn-cycle,fall=Math.max(0,(k-.7)/.3);
      // a new cycle: the drop has just struck the water
      if(d.cycle!==undefined&&cycle===d.cycle+1)this.splashes.push(d.splash);
      d.cycle=cycle;
      d.mesh.position.y=DROP_TOP+(DROP_BOTTOM-DROP_TOP)*fall*fall;
      const size=k<.7?.45+.55*k/.7:1;
      d.mesh.scale.set(size,size*1.6,size);
    }
    const ice=state.ice?.floor===state.floor?state.ice:undefined;
    // In the fish ponds the ice lies on the water wherever that stands now.
    const surface=(x:number,y:number)=>{
      if(state.floor!==PRECINCT)return .045;
      const at=pondAt(x+PLAN.x0+.5,y+PLAN.y0+.5);
      return at?(state.ponds?.level[at.index]??PONDS[at.index].full)+.03:.045;
    };
    const signature=ice?state.floor+':'+ice.cells.map(c=>{const [x,y]=c.split(',').map(Number);return c+'@'+surface(x,y).toFixed(2);}).join(' '):'';
    if(signature===this.iceSignature)return;
    this.iceSignature=signature;
    if(this.iceGroup){this.scene.remove(this.iceGroup);this.iceGroup=null;}
    if(!ice)return;
    this.iceAssets??={geo:new THREE.PlaneGeometry(CELL_SIZE*.99,CELL_SIZE*.99),mat:createIceMaterial()};
    this.iceGroup=createIce(ice.cells,CELL_SIZE,this.iceAssets.geo,this.iceAssets.mat,surface);
    this.scene.add(this.iceGroup);
  }

  /** Rebuilds the complete 3D Gothic Vaulted level, Foculus monastery hall, or Chronicon 3D outdoor twilight grove */
  private rebuildLevelGeometry(floorId: number, map: FloorMap, sky: Sky = this.skyNow(), floors: GameState['floors'] = {[floorId]:map}): void {
    this.leaveOutdoors();this.hatches={sky:[],tree:[]};
    this.dryWater=null;this.wasUnder=false;
    this.monasteryVisual?.dispose();
    this.precinctVisual?.dispose();
    this.precinctVisual=null;
    this.undercroftVisual?.dispose();
    this.undercroftVisual=null;
    this.silvaVisual=null;
    this.monasteryVisual = null;
    this.cellaViews = null;
    this.views = [];
    this.foculusHatch = null;
    this.breachVisual=null;this.sanctumVisual=null;
    if (this.levelGroup) {
      this.disposeLevelGroup(this.levelGroup);
      this.scene.remove(this.levelGroup);
      this.levelGroup = null;this.flyIndex=null;this.flyIndexRoot=null;this.outdoorIndex=null;
    }
    this.builtFloor=floorId;

    this.worldLights = [];
    this.mistRibbons = [];
    this.drips = [];
    this.animatedFlames = [];
    this.foliageBatches=[];this.foliageAt={x:0,z:0};this.skyline=null;

    const group = new THREE.Group();
    this.scene.backgroundIntensity=1;
    this.levelGroup = group;

    if (floorId === -1) {
      this.scene.background = new THREE.Color(0x211810);
      this.scene.fog = new THREE.FogExp2(0x221b18, 0.032);
      const snow=sky.season==='winter';
      this.monasteryVisual = buildMonasteryLevel(group, map, this.monasteryArt, () => this.authoredProps.createWorldFlame(), snow);
      this.worldLights = this.monasteryVisual.lights;
      const viewArt={ground:this.groveGroundMat,path:this.forestFloorMats[0],stone:this.outdoorMossWallMat,coping:this.groveCopingMat,foliage:this.foliageArt,sky:this.skyArt,snow,bare:sky.foliage.leaf<.35,bareTree:this.monasteryArt?.garden['bare-tree']};
      const views=createHouseViews({...viewArt,indoors:houseFootprint(map,CELL_SIZE)});
      for(const v of views.all)group.add(v);
      this.cellaViews=views.cella;this.views=views.all;
      // Exact authored oak/iron hatch used in the original Moravian grove.
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (map.tiles[y][x].kind === 'hatch_down') {
            const hatch = createOutdoorHatch(
              this.monasteryArt ? { ...this.propMats, stoneDark: this.monasteryArt.surfaces.floor } : this.propMats
            );
            hatch.name = 'foculus-moravian-hatch';
            hatch.position.set((x + 0.5) * CELL_SIZE, 0, (y + 0.5) * CELL_SIZE);
            group.add(hatch);
            this.foculusHatch = hatch;
          }
        }
      }
    } else if (floorId === PRECINCT) {
      this.scene.background = this.skyArt??new THREE.Color(0x0f182c);
      this.scene.fog = new THREE.FogExp2(0x2b3a4c, 0.021);
      const winter=sky.season==='winter',bareTree=sky.foliage.leaf<.35?this.monasteryArt?.garden['bare-tree']:undefined,oak=this.foliageArt?.oak;
      const clean=(src:THREE.MeshStandardMaterial,tint:number)=>{const m=src.clone();m.vertexColors=false;m.color.setHex(tint);m.normalScale.set(.22,.22);return makeMatte(m);};
      const lift=(m:THREE.MeshStandardMaterial,k:number)=>{m.color.multiplyScalar(k);return m;};
      this.precinctVisual=buildPrecinct(group,map,{wall:lift(clean(this.cellarWallMats[0],0xe9ddd1),1.55),trim:lift(clean(this.cellarWallMats[1],0xf0e2cc),2.0),base:lift(clean(this.cellarWallMats[2]??this.cellarWallMats[0],0xe2d8cc),1.25),wood:lift(clean(this.propMats.oakWood,0xd8c3a6),1.45),herbs:Object.entries(this.monasteryArt?.garden??{}).filter(([n])=>/^(sage|mint|yarrow|plantain|chamomile)-growing$/.test(n)).map(([,a])=>a),iron:clean(this.propMats.forgedIron,0x5a5a60),roof:this.exteriorRoof,
        bareTree,leafy:oak?{map:oak.material.map,aspect:oak.aspect,bottomRatio:oak.bottomRatio}:null,flame:()=>this.authoredProps.createWorldFlame()},winter);
      this.worldLights=this.precinctVisual.lights;
      if(map.tiles[BANK.y]?.[BANK.x]?.portal?.targetFloor===PALUS)addPalusBankSign(group,(BANK.x+.5)*CELL_SIZE+1.04,(BANK.y+.5)*CELL_SIZE,0,this.propMats.oakWood);
      if(map.tiles[SILVA_BANK.y]?.[SILVA_BANK.x]?.portal?.targetFloor===SILVA_WEST)addPalusBankSign(group,(SILVA_BANK.x+.5)*CELL_SIZE+1.04,(SILVA_BANK.y+.5)*CELL_SIZE,0,this.propMats.oakWood);
      // The scrub, the west front of the north wing and the skyline are the old scene, set down in its place
      const at=onMap(SCRUB.x,SCRUB.y),dx=at.x*CELL_SIZE,dz=at.y*CELL_SIZE,first=this.worldLights.length,scrub=new THREE.Group();
      scrub.position.set(dx,0,dz);group.add(scrub);
      this.buildOutdoorChroniconScene(scrub,cutScrub(map),(x,y)=>map.tiles[y+at.y]?.[x+at.x],sky);
      scrub.add(this.wingFront());
      mergeStatic(scrub, CELL_SIZE * 8);
      for(const l of this.worldLights.slice(first)){l.x+=dx;l.z+=dz;}
      this.foliageAt={x:dx,z:dz};
      this.dressOutdoors(group,sky);
    } else if (floorId===PALUS&&isPalus(map)) {
      this.scene.background=this.skyArt??new THREE.Color(0x263344);
      this.scene.fog=new THREE.FogExp2(0x334c47,.047);
      const built=buildLand(group,floorId,floors,{snow:sky.season==='winter'});
      this.silvaVisual=built.silva;group.userData.palusWater=built.water;
      this.dressOutdoors(group,sky);
    } else if (floorId===SILVA_WEST&&isSilvaWest(map)) {
      this.scene.background=this.skyArt??new THREE.Color(0x0f182c);this.scene.fog=new THREE.FogExp2(0x263344,.044);
      const built=buildLand(group,floorId,floors,{snow:sky.season==='winter'});this.silvaVisual=built.silva;group.userData.palusWater=built.water;
      this.dressOutdoors(group,sky);
    } else if (floorId===SILVA_CAVE&&isSilvaCave(map)) {
      this.scene.background=new THREE.Color(0x09141c);this.scene.fog=new THREE.FogExp2(0x09141c,.071);buildSilvaCave(group,map);
    } else if (floorId===PALUS_TUNNEL&&isPalusTunnel(map)) {
      this.scene.background=new THREE.Color(0x09141c);
      this.scene.fog=new THREE.FogExp2(0x09141c,.071);
      buildPalusTunnel(group,map);
    } else if (floorId === LACUS && isLacusMap(map)) {
      this.scene.background=new THREE.Color(0x081111);
      this.scene.fog=new THREE.FogExp2(0x081111,.027);
      const built=buildLacus(group,map,this.wetReflection);
      group.userData.lacusWater=built.water;
      if(built.tree)this.worldLights.push({x:LACUS_OAK.x,y:lacusGround(LACUS_OAK.x,LACUS_OAK.z,map)+3.6,z:LACUS_OAK.z,color:0xbbcb61,baseIntensity:28,distance:25,phase:0,kind:'shrine'});
    } else if (map.isOutdoors) {
      this.scene.background = this.skyArt??new THREE.Color(0x0f182c);
      this.scene.backgroundIntensity=1;
      this.scene.fog = new THREE.FogExp2(0x263344, this.groveArtReady?0.035:0.044);
      this.buildOutdoorChroniconScene(group, map, undefined, sky);
      this.silvaVisual=buildSilvaForest(group,map,{snow:sky.season==='winter'});
      group.add(this.wingFront());
      this.dressOutdoors(group,sky);
    } else {
      const isCrypt = map.visualTheme === 'crypt' || (!map.visualTheme && floorId === 2);
      const fogHex = isCrypt ? 0x09141c : 0x080e18;
      this.scene.background = new THREE.Color(fogHex);
      this.scene.fog = new THREE.FogExp2(fogHex, isCrypt ? 0.112 : 0.097);
      // Under the church stands the author's model, not the built stone of the other floors
      if(floorId===UNDERCROFT)this.addChalk(group,map);
      else{
        this.buildIndoorGothicDungeon(group, floorId, map);
        this.addCracks(group, floorId, map);
        if(floorId===GALLERY)addPalusGalleryView(group,map);
        if(lacusPortalPresent(map)){
          const hatch=createOutdoorHatch(this.propMats);
          hatch.name='lacus entrance from crypt';
          hatch.position.set((LACUS_CRYPT.x+.5)*CELL_SIZE,.015,(LACUS_CRYPT.y+.5)*CELL_SIZE);
          group.add(hatch);
        }
        mergeStatic(group, CELL_SIZE * 4);
        this.addWashBasins(group, floorId, map);
        this.findHatches(group);
      }
      // the galleries show it through the open door
      if(floorId===UNDERCROFT||floorId===DOOR.floor&&doorOpen({[floorId]:map})){
        this.undercroftVisual=buildUndercroft(group,floorId);
        this.worldLights.push(...this.undercroftVisual.lights);
      }
      if(floorId===SANCTUM.floor&&hasSanctum(map)){
        this.breachVisual=createBreachVisual(map.tiles[BREACH.y][BREACH.x].kind==='floor',this.cryptWallMats[0],this.mistTex);
        this.sanctumVisual=createSanctumVisual(map.tiles[SANCTUM.portal.y][SANCTUM.portal.x].kind==='breach',this.cryptWallMats[0],this.mistTex);
        group.add(this.breachVisual.root,this.sanctumVisual.root);
        this.worldLights.push(...this.breachVisual.lights,...this.sanctumVisual.lights);
      }
    }

    matteTree(group);
    this.scene.add(group);
  }

  /** Chalk crosses on a floor whose stone is not built square by square. */
  private addChalk(group:THREE.Group,map:FloorMap):void{
    map.tiles.forEach((row,ty)=>row.forEach((tile,tx)=>{
      if(!tile.chalkMark)return;
      const x=(tx+.5)*CELL_SIZE,z=(ty+.5)*CELL_SIZE,chalk=new THREE.Mesh(this.floorPlaneGeo,this.chalkMat);
      chalk.scale.set(.45,1,.45);chalk.position.set(x,undercroftGround({floor:UNDERCROFT},x,z)+.02,z);
      group.add(chalk);
    }));
  }

  /** The movement yard comes and goes without the grounds being built again. */
  private standYard(on:boolean):void{
    if(on===!!this.yardGroup)return;
    if(on){this.yardGroup=buildPhysicsYard();this.scene.add(this.yardGroup);}
    else{this.disposeLevelGroup(this.yardGroup!);this.scene.remove(this.yardGroup!);this.yardGroup=null;}
  }

  /** Sync grounded 3D Deadbody Box / Dropped Pack / Ash Pile props on the active floor */
  private updateContainers(state: GameState, timeSec: number): void {
    const visible = (state.containers ?? []).filter((c) => c.floor === state.floor&&(state.floor!==3||this.caveRenderer?.ready(state,c.x,c.y)));
    const activeIds = new Set(visible.map((c) => c.id));

    for (const [id, node] of this.containerNodes) {
      if (!activeIds.has(id)) {
        this.disposeContainerNode(node.group);
        this.containerGroup.remove(node.group);
        this.containerNodes.delete(id);
      }
    }

    for (const c of visible) {
      // Beside a body (or what is left of one) only the glint marks the loot.
      const bare=c.kind!=='dropped_pack'&&c.sourceEnemyId!==undefined&&this.bodyIds.has(c.sourceEnemyId);
      let node = this.containerNodes.get(c.id);
      if(node&&node.group.userData.bare!==bare){this.disposeContainerNode(node.group);this.containerGroup.remove(node.group);node=undefined;}
      if (!node) {
        node = bare?this.createLootGlint():this.createContainerMesh(c);
        node.group.userData.bare=bare;
        node.group.position.set((c.x + 0.5) * CELL_SIZE, undercroftGround(state,(c.x + 0.5) * CELL_SIZE,(c.y + 0.5) * CELL_SIZE), (c.y + 0.5) * CELL_SIZE);
        if(c.kind==='cocoon'){
          const [dx,dy]=VECTORS.find(([dx,dy])=>tileAt(state,c.floor,c.x+dx,c.y+dy)?.kind==='wall')??[0,-1];
          node.group.position.x+=dx*.62;node.group.position.z+=dy*.62;
        }
        matteTree(node.group);this.containerGroup.add(node.group);
        this.containerNodes.set(c.id, node);
      }
      node.looted = c.looted;
      if (node.glint) {
        node.glint.visible = !c.looted;
        if (!c.looted) {
          const pulse = 0.88 + Math.sin(timeSec * 3.4 + c.x + c.y) * 0.18;
          node.glint.scale.setScalar(pulse);
        }
      }
    }
  }

  /** The thing held in the beak rides with the eyes, a little under them; the others lie where the rules say. */
  private updateBeakThings(state:GameState,held:string|undefined,timeSec:number):void{
    const lying=beakThingsOn(state,state.floor),carried=BEAK_THINGS.find(t=>t.id===held);
    const want=new Map(lying.map(l=>[l.thing.id,l]));
    for(const [id,node] of this.beakNodes){
      if(want.has(id)||carried?.id===id)continue;
      node.removeFromParent();disposeBeakModel(node);this.beakNodes.delete(id);
    }
    for(const thing of carried&&!want.has(carried.id)?[...lying.map(l=>l.thing),carried]:lying.map(l=>l.thing)){
      let node=this.beakNodes.get(thing.id);
      if(!node){node=createBeakModel(thing.item);this.beakNodes.set(thing.id,node);}
      const spark=node.getObjectByName('beak_spark')!;
      if(carried?.id===thing.id){
        if(node.parent!==this.camera){this.camera.add(node);node.position.set(0,-.085,-.3);node.rotation.set(.15,.12,0);node.scale.setScalar(.55);}
        spark.visible=false;
      }else{
        const {x,y,h}=want.get(thing.id)!.place,wx=x*CELL_SIZE,wz=y*CELL_SIZE;
        if(node.parent!==this.containerGroup){this.containerGroup.add(node);node.scale.setScalar(1);node.rotation.set(0,hashTile(Math.floor(x),Math.floor(y),37)*6.28,0);}
        node.position.set(wx,terrainHeight(state,wx,wz)+h,wz);
        spark.visible=true;spark.scale.setScalar(.7+Math.sin(timeSec*4+x+y)*.35);spark.rotation.y=timeSec*2;
      }
    }
  }

  private updateCrates(state: GameState, timeSec: number): void {
    const here = (state.crates ?? []).filter((c) => c.floor === state.floor);
    const keys = new Set(here.map((c) => `${c.id}:${c.opened}:${c.x},${c.y}`));
    for (const [key, group] of this.crateNodes) {
      if (keys.has(key)) continue;
      this.disposeContainerNode(group);
      this.containerGroup.remove(group);
      this.crateNodes.delete(key);
    }
    for (const c of here) {
      const key = `${c.id}:${c.opened}:${c.x},${c.y}`;
      let node = this.crateNodes.get(key);
      if (!node) {
        node = createEnemyCrateGroup(c.opened, this.propMats);
        node.position.set((c.x + 0.5) * CELL_SIZE, 0, (c.y + 0.5) * CELL_SIZE);
        node.rotation.y = hashTile(c.x, c.y, 71) * 0.5 - 0.25;
        matteTree(node);
        this.containerGroup.add(node);
        this.crateNodes.set(key, node);
      }
      // Every few seconds whatever is inside throws itself against the boards
      const body = node.getObjectByName('crate_body');
      const beat = (timeSec + c.x * 1.7 + c.y * 2.3) % 4.2;
      if (body) body.rotation.z = beat < 0.5 ? Math.sin(beat * 50) * 0.028 * (1 - beat / 0.5) : 0;
    }
  }

  private createLootGlint(): { group: THREE.Group; looted: boolean; glint: THREE.Object3D | null } {
    const group=new THREE.Group(),mark=this.clutterAtlas.geometry(true,'spark_chip');
    mark.scale(.085,.085,.085);
    const glint=new THREE.Mesh(mark,this.clutterAtlas.lit);glint.position.set(.08,.46,.05);group.add(glint);
    return {group,looted:false,glint};
  }

  private createContainerMesh(c: WorldContainer): { group: THREE.Group; looted: boolean; glint: THREE.Object3D | null } {
    const group = new THREE.Group();
    let glint: THREE.Object3D | null = null;

    if(c.kind==='cocoon'){
      return this.createLootGlint(); // the sacs themselves are drawn with the web
    }else if(c.kind==='web'){
      const silk=new THREE.Mesh(this.clutterAtlas.geometry(false,'web'),this.clutterAtlas.solid);
      silk.scale.setScalar(.8);silk.rotation.x=-Math.PI/2;silk.position.y=.05;group.add(silk);
      const mark=this.createLootGlint();group.add(mark.glint!);glint=mark.glint;
    }else if(c.kind==='ash_pile'&&c.sourceEnemyId?.startsWith('f:')){
      // A low pile of scorched armor, wood and a warm ember, not a generic gold glint.
      const rubble=new THREE.Mesh(this.clutterAtlas.geometry(true,'rubble'),this.clutterAtlas.solid);
      rubble.scale.set(.93,.44,.93);rubble.position.y=.20;group.add(rubble);
      const boards=new THREE.Mesh(this.clutterAtlas.geometry(true,'rotten_boards'),this.clutterAtlas.solid);
      boards.scale.set(.67,.28,.67);boards.position.set(.10,.18,.10);boards.rotation.y=.72;group.add(boards);
      const emberGeo=this.clutterAtlas.geometry(true,'spark_chip');emberGeo.scale(.20,.20,.20);
      glint=new THREE.Mesh(emberGeo,this.clutterAtlas.lit);glint.position.set(-.12,.31,.05);group.add(glint);
    }else if (c.kind === 'ash_pile') {
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 0.14, 9), this.propMats.stoneDark);
      mound.position.set(0, 0.07, 0);
      group.add(mound);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 12), this.propMats.forgedIron);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0.12, 0.15, 0.08);
      group.add(ring);
      glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), this.propMats.brassGold);
      glint.position.set(-0.08, 0.2, 0.04);
      group.add(glint);
    } else if (c.kind === 'dropped_pack') {
      const sack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.42), this.propMats.crimsonCloth);
      sack.position.set(0, 0.17, 0);
      sack.rotation.y = 0.35;
      group.add(sack);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.12), this.propMats.oakWood);
      strap.position.set(0, 0.24, 0);
      strap.rotation.y = 0.35;
      group.add(strap);
      glint = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), this.propMats.brassGold);
      glint.position.set(0.08, 0.24, 0.22);
      group.add(glint);
    } else if (c.floor === 3 && c.kind === 'corpse' && c.corpseSprite) {
      // New forage animals have their own painted remains rather than a human pack.
      const kind: DungeonSprite = c.corpseSprite === 'giant_rat' ? 'rat_carcass'
        : c.corpseSprite === 'giant_snake' ? 'snake_carcass' : c.corpseSprite==='giant_toad'?'toad_carcass':'wolf_carcass';
      const size = c.corpseSprite === 'wolf' ? 1.65 : c.corpseSprite === 'giant_snake' ? 1.38 : 1.15;
      const body = new THREE.Mesh(this.clutterAtlas.geometry(false, kind), this.clutterAtlas.solid);
      body.rotation.x = -Math.PI / 2;
      body.rotateZ(.34 + ((c.x * 17 + c.y * 11) & 7) * .27);
      body.scale.set(size, size * .72, 1);
      body.position.y = .065;
      group.add(body);
      const mark = this.clutterAtlas.geometry(true, 'spark_chip');
      mark.scale(.09, .09, .09);
      glint = new THREE.Mesh(mark, this.clutterAtlas.lit);
      glint.position.set(.13, .15, .12);
      group.add(glint);
    } else {
      // Fallen cloaked bundle + leather pack + glinting brass clasp
      const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.18, 8), this.propMats.crimsonCloth);
      cloak.rotation.z = Math.PI / 2;
      cloak.rotation.y = 0.42;
      cloak.scale.set(0.75, 1, 0.55);
      cloak.position.set(0, 0.16, 0);
      group.add(cloak);

      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.32), this.propMats.oakWood);
      pack.position.set(0.32, 0.12, 0.2);
      pack.rotation.y = -0.3;
      group.add(pack);

      glint = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), this.propMats.brassGold);
      glint.position.set(0.32, 0.27, 0.24);
      group.add(glint);
    }

    return { group, looted: c.looted, glint };
  }

  private disposeContainerNode(group: THREE.Group): void {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  }

  private buildIndoorGothicDungeon(root: THREE.Group, floorId: number, map: FloorMap): void {
    const isCrypt = map.visualTheme === 'crypt' || (!map.visualTheme && floorId === 2);
    const wallMats = isCrypt ? this.cryptWallMats : this.cellarWallMats;
    const floorMats = isCrypt ? this.cryptFloorMats : this.cellarFloorMats;
    const vaultMat = isCrypt ? this.cryptVaultMat : this.cellarVaultMat;
    const ribMat=isCrypt&&this.cryptArtReady?this.cryptRibMat:this.ribArtMat;
    const spandrelMat=isCrypt&&this.cryptArtReady?this.cryptSpandrelMat:this.propMats.stoneDark;

    const getTile = (tx: number, ty: number) =>
      ty >= 0 && ty < map.height && tx >= 0 && tx < map.width ? map.tiles[ty][tx] : null;

    const isOpen = (tx: number, ty: number) => {
      const t = getTile(tx, ty);
      return t !== null && !isSolidRayWall(t);
    };

    const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
    const pillar = createPilasterMeshGroup(this.propMats);
    const placedCorners = new Set<string>();
    const placedHoles = new Set<string>();
    const placedTransverse = new Set<string>();
    type Clutter={kind:DungeonSprite;x:number;y:number;z:number;yaw:number;w:number;h:number};
    const upright:Clutter[]=[],decals:Clutter[]=[],vaultWebs:Clutter[]=[],wallDetails:Clutter[]=[];
    const useVertexColor=(m:THREE.MeshStandardMaterial)=>{if(!m.vertexColors){m.vertexColors=true;m.needsUpdate=true;}};
    useVertexColor(vaultMat);

    // Past the door to the church the square is the model's, not built here
    const opened=floorId===DOOR.floor&&doorOpen({[floorId]:map});
    const modelled=(x:number,y:number)=>opened&&x===DOOR.x&&y===DOOR.y;

    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const tile = map.tiles[ty][tx];
        if (isSolidRayWall(tile)||modelled(tx,ty)) continue;

        const cx = (tx + 0.5) * CELL_SIZE;
        const cz = (ty + 0.5) * CELL_SIZE;
        // The passage to the well is built alike in both floors that hold it, so changing floors does not show
        const twin = infillVisualTwin(map, tx, ty) ?? passageTwin(floorId, tx, ty);
        const hashAt = (x: number, y: number, salt: number) => hashTile(x + twin.dx, y + twin.dy, salt);
        const h = hashAt(tx, ty, 31 + twin.floor * 17);

        // Stairs take one wall of their square: up through an arch in it, down in the floor along it.
        const stairs = tile.kind==='stairs_down'||tile.kind==='stairs_up'
          ? stairSide((d)=>isOpen(tx+WAYS[d][0],ty+WAYS[d][1]),(d)=>{const n=getTile(tx+WAYS[d][0],ty+WAYS[d][1]);return !n||(n.kind==='wall'&&!n.catHole&&!n.looseBrick);})
          : null;
        const stairUp = tile.kind==='stairs_up' && stairs!==null, stairDown = tile.kind==='stairs_down' && stairs!==null;

        // 1. Normal-mapped Flagstone / Water / Gas Floor Tile
        let fMat = floorMats[((tx + twin.dx) & 1) | (((ty + twin.dy) & 1) << 1)];
        if (tile.kind === 'water') fMat = this.waterFloorMat;
        else if (tile.kind === 'gas') fMat = this.gasFloorMat;

        let floorGeo=this.floorPlaneGeo;
        if(tile.kind!=='water'&&tile.kind!=='gas'){
          const mask=(!isOpen(tx,ty-1)?1:0)|(!isOpen(tx,ty+1)?2:0)|(!isOpen(tx-1,ty)?4:0)|(!isOpen(tx+1,ty)?8:0);
          let ao=this.aoFloorGeos.get(mask);
          if(!ao){ao=gothicFloorAO(mask,CELL_SIZE);this.aoFloorGeos.set(mask,ao);this.ownedGeometries.push(ao);}
          floorGeo=ao;useVertexColor(fMat);
        }
        const floorMesh = new THREE.Mesh(floorGeo, fMat);
        floorMesh.position.set(cx, 0, cz);
        floorMesh.receiveShadow = !this.isSoftwareGl;
        if(!stairDown) root.add(floorMesh);

        // Chalk X mark decal if player marked this tile
        if (tile.chalkMark) {
          const chalk = new THREE.Mesh(this.floorPlaneGeo, this.chalkMat);
          chalk.scale.set(0.45, 1, 0.45);
          chalk.position.set(cx - (stairDown ? WAYS[stairs!][0] * .35 : 0), 0.014, cz - (stairDown ? WAYS[stairs!][1] * .35 : 0));
          root.add(chalk);
        }

        // 2. TRUE 3D Gothic Pointed Groin Vault Overhead (`křížová žebrová klenba`)!
        if (tile.kind !== 'hatch_up') {
          const vaultWeb = new THREE.Mesh(this.vaultWebGeo, vaultMat);
          vaultWeb.position.set(cx, 0, cz);
          root.add(vaultWeb);

          // Crossed chamfered Gothic diagonal stone ribs
          const ribA = new THREE.Mesh(this.diagRibGeoA, ribMat);
          ribA.position.set(cx, 0, cz);
          root.add(ribA);

          const ribB = new THREE.Mesh(this.diagRibGeoB, ribMat);
          ribB.position.set(cx, 0, cz);
          root.add(ribB);

          // Carved octagonal Gothic keystone boss (`svorník`) at vault apex!
          const boss = new THREE.Mesh(this.keystoneGeo, this.propMats.stoneCarved);
          boss.position.set(cx, WALL_HEIGHT + VAULT_RISE + 0.02, cz);
          root.add(boss);
        }

        // 3. Transverse Pointed Gothic Arches (`pasy`) separating adjacent corridor bays!
        const adjDirs: [number, number, number][] = [
          [0, -1, 0], // North boundary
          [0, 1, 0],  // South boundary
          [-1, 0, Math.PI / 2], // West boundary
          [1, 0, Math.PI / 2],  // East boundary
        ];
        for (const [dx, dz, rotY] of adjDirs) {
          if (isOpen(tx + dx, ty + dz)&&!modelled(tx+dx,ty+dz)) {
            const key = `${Math.min(tx, tx + dx)},${Math.min(ty, ty + dz)}-${Math.max(tx, tx + dx)},${Math.max(ty, ty + dz)}`;
            if (!placedTransverse.has(key)) {
              placedTransverse.add(key);
              const arch = new THREE.Mesh(this.transArchGeo, ribMat);
              arch.position.set(cx + dx * CELL_SIZE * 0.5, 0, cz + dz * CELL_SIZE * 0.5);
              arch.rotation.y = rotY;
              root.add(arch);
            }
          }
        }

        // 4. Corner Gothic Stone Pilasters (`přípory`) where ribs spring from walls!
        for (const ox of [-1, 1]) {
          for (const oz of [-1, 1]) {
            const vx = tx + (ox > 0 ? 1 : 0);
            const vz = ty + (oz > 0 ? 1 : 0);
            const cKey = `${vx},${vz}`;
            if (placedCorners.has(cKey)||opened&&vz===DOOR.y&&(vx===DOOR.x||vx===DOOR.x+1)) continue;
            // Place pilaster if at least one adjacent cell around this corner is solid wall
            const touchesWall =
              !isOpen(tx + ox, ty) || !isOpen(tx, ty + oz) || !isOpen(tx + ox, ty + oz);
            if (touchesWall) {
              placedCorners.add(cKey);
              const pil = pillar.clone();
              pil.position.set(vx * CELL_SIZE, 0, vz * CELL_SIZE);
              root.add(pil);
            }
          }
        }

        // 5. Normal-Mapped Solid Wall Faces bordering this open chamber + Wall Sconces!
        const wallSides: {
          nx: number;
          ny: number;
          px: number;
          pz: number;
          rotY: number;
        }[] = [
          { nx: tx, ny: ty - 1, px: cx, pz: cz - CELL_SIZE * 0.5, rotY: 0 }, // North wall faces +Z
          { nx: tx, ny: ty + 1, px: cx, pz: cz + CELL_SIZE * 0.5, rotY: Math.PI }, // South wall faces -Z
          { nx: tx - 1, ny: ty, px: cx - CELL_SIZE * 0.5, pz: cz, rotY: Math.PI / 2 }, // West wall faces +X
          { nx: tx + 1, ny: ty, px: cx + CELL_SIZE * 0.5, pz: cz, rotY: -Math.PI / 2 }, // East wall faces -X
        ];

        for (let si = 0; si < wallSides.length; si++) {
          const side = wallSides[si];
          const nTile = getTile(side.nx, side.ny);
          if (modelled(side.nx,side.ny)) {
            // above the stone of the door the vault is closed as over a wall
            const above=new THREE.Mesh(this.spandrelPlaneGeo,spandrelMat);
            above.position.set(side.px,WALL_HEIGHT+VAULT_RISE*.5+.05,side.pz);above.rotation.y=side.rotY;
            root.add(above);continue;
          }
          if (!isSolidRayWall(nTile)) continue;
          // The portal's face carries its own stone arch: nothing else is hung there, and the chamber has no torches
          const shrineFace = floorId===SANCTUM.floor&&side.nx===SANCTUM.portal.x&&side.ny===SANCTUM.portal.y;
          const chamber = floorId===SANCTUM.floor&&tx>=SANCTUM.room.x0&&tx<=SANCTUM.room.x1&&ty>=SANCTUM.room.y0&&ty<=SANCTUM.room.y1;

          let wMat = wallMats[Math.floor(hashAt(side.nx, side.ny, 97 + si * 13) * wallMats.length) % wallMats.length];
          if (nTile?.kind === 'secret_wall'||nTile?.kind==='breachable_wall') wMat = isCrypt?this.secretWallMat:this.cellarSecretWallMat;
          else if (nTile?.kind === 'sealed_deep' && !this.cryptArtReady) wMat = this.sealedDeepMat;

          useVertexColor(wMat);
          // A hole for the cat opens only to the two sides it joins
          const hole = nTile?.catHole ? holeAxis(getTile, side.nx, side.ny) : null;
          const mouth = hole !== null && (hole === 'x') === (side.nx !== tx);
          if (mouth && !placedHoles.has(side.nx + ',' + side.ny)) {
            placedHoles.add(side.nx + ',' + side.ny);
            const tunnel = createCatTunnel(wMat, CELL_SIZE);
            tunnel.position.set((side.nx + 0.5) * CELL_SIZE, 0.004, (side.ny + 0.5) * CELL_SIZE);
            tunnel.rotation.y = hole === 'x' ? Math.PI / 2 : 0;
            root.add(tunnel);
          }
          // The way up opens in this wall: the stair brings its own face with the arch.
          const stairFace = stairUp && (stairs as number) === [0, 2, 3, 1][si];
          if(nTile?.kind!=='breachable_wall' && !stairFace){
            const wallMesh = new THREE.Mesh(mouth ? this.catWallGeo : this.aoWallGeo, wMat);
            wallMesh.position.set(side.px, WALL_HEIGHT * 0.5, side.pz);
            wallMesh.rotation.y = side.rotY;
            wallMesh.receiveShadow = !this.isSoftwareGl;
            root.add(wallMesh);
          }
          if (nTile?.looseBrick) {
            const brick = createLooseBrickGroup(Boolean(nTile.loot?.collected), wMat, 1.2);
            brick.position.set(side.px, 1.2, side.pz);
            brick.rotation.y = side.rotY;
            root.add(brick);
          }
          // Airtight masonry lunette spandrel sealing wall cornice up to the Gothic vault arch!
          const spandrel = new THREE.Mesh(this.spandrelPlaneGeo, spandrelMat);
          spandrel.position.set(side.px, WALL_HEIGHT + VAULT_RISE * 0.5 + 0.05, side.pz);
          spandrel.rotation.y = side.rotY;
          root.add(spandrel);
          if(shrineFace)continue;

          // Dusty triangular webs high on ordinary masonry. Non-interactive decals, never collision.
          if (!stairFace && nTile?.kind === 'wall' && this.authoredProps.ready &&
            (hashAt(tx, ty, 807 + si * 31) > 0.83 ||
             (floorId === 1 && tx === 3 && ty === 8 && si === 2) ||
             (floorId === 1 && tx === 3 && ty === 6 && si === 3))) {
            const web = this.authoredProps.createWeb();
            if (web) {
              const offset = -0.75;
              const inset = 0.028;
              web.position.set(
                side.px + Math.cos(side.rotY) * offset + Math.sin(side.rotY) * inset,
                WALL_HEIGHT - 0.25,
                side.pz - Math.sin(side.rotY) * offset + Math.cos(side.rotY) * inset
              );
              web.rotation.y = side.rotY;
              web.scale.set(1.38,1.04,1);
              root.add(web);
            }
          }

          // Smaller webs tucked into the upper stonework, in addition to the older authored webs.
          if(!stairFace&&floorId===1&&nTile?.kind==='wall'&&(hashAt(tx,ty,8291+si*31)>.94||
             (tx===3&&ty===4&&si===2))){
            const offset=.83,inset=.043;
            vaultWebs.push({kind:'web',x:side.px+Math.cos(side.rotY)*offset+Math.sin(side.rotY)*inset,
              z:side.pz-Math.sin(side.rotY)*offset+Math.cos(side.rotY)*inset,y:WALL_HEIGHT+.04,
              yaw:side.rotY,w:1.04,h:.95});
          }

          // One low-key painted detail per selected ordinary wall. Deliberately
          // exclude actual secret/quest/interactive walls so art never lies about gameplay.
          if(tile.kind==='floor'&&!tile.loot&&!tile.note&&!tile.facility&&!tile.wallFacility&&nTile?.kind==='wall'&&!nTile.wallFacility&&!nTile.note&&!nTile.looseBrick&&!nTile.catHole){
            const r=hashAt(tx,ty,5603+si*53),o=(hashAt(tx,ty,6407+si*23)-.5)*1.5;
            if(r>.64){
              const kind:DungeonSprite=r>.95?'cloth_remnant':r>.90?'iron_eye':r>.85?'inscription':r>.80?'nailed_plank':r>.73?'crack':'damp_stain';
              const lower=kind==='damp_stain',wide=lower||kind==='crack'||kind==='nailed_plank';
              wallDetails.push({kind,x:side.px+Math.cos(side.rotY)*o+Math.sin(side.rotY)*.021,
                z:side.pz-Math.sin(side.rotY)*o+Math.cos(side.rotY)*.021,y:lower?.58:kind==='cloth_remnant'?1.86:kind==='crack'?1.42:1.22,
                yaw:side.rotY,w:wide?(lower?1.26:.92):kind==='inscription'?.66:.43,h:lower?1.08:kind==='crack'?1.22:kind==='cloth_remnant'?.86:kind==='iron_eye'?.57:.45});
            }
          }

          // Small painted signs of age. These are not tiles, loot or interactive props.
          // Keep the entire walkable centre and any clue/quest wall clear.
          if(tile.kind==='floor'&&!tile.loot&&!tile.note&&!tile.chalkMark&&nTile?.kind==='wall'&&!nTile.catHole){
            const roll=hashAt(tx,ty,3401+si*13),along=(hashAt(tx,ty,4117+si)-.5)*1.5;
            const x=side.px+Math.sin(side.rotY)*.45+Math.cos(side.rotY)*along;
            const z=side.pz+Math.cos(side.rotY)*.45-Math.sin(side.rotY)*along;
            if(roll>.79){
              if(roll>.96)upright.push({kind:'broken_jar',x,y:.16,z,yaw:side.rotY+.35,w:.48,h:.34});
              else if(roll>.88)decals.push({kind:'rotten_boards',x,y:.022,z,yaw:side.rotY+.7,w:.78,h:.51});
              else upright.push({kind:twin.floor===2?'bone':'rubble',x,y:.095,z,yaw:side.rotY+.5,w:.48,h:.22});
            }
          }

          // Sparse, grounded abandoned barrels beside ordinary walls, never on a quest tile.
          if (floorId === 1 && tile.kind === 'floor' && nTile?.kind === 'wall' && !nTile.catHole && !tile.catLever &&
            ((tx === 3 && ty === 6 && si === 2) ||
             (hashAt(tx,ty,987+si*13)>0.965 && h>0.35))) {
            const barrel = createDecorativeBarrelGroup(this.propMats);
            const inset=0.42, offset=-0.67;
            barrel.position.set(
              side.px+Math.cos(side.rotY)*offset+Math.sin(side.rotY)*inset,
              0,
              side.pz-Math.sin(side.rotY)*offset+Math.cos(side.rotY)*inset
            );
            barrel.rotation.y=hashAt(tx,ty,175+si)*Math.PI*2;
            root.add(barrel);
          }

          // Tombs and seepage in ordinary crypt bays. All are decorative and keep the path center clear.
          if(isCrypt && this.cryptArtReady && tile.kind==='floor' && nTile?.kind==='wall'){
            const hasTomb=(tx===3&&ty===1&&si===0)||(tx===3&&ty===3&&si===1)||(tx===5&&ty===5&&si===2)||(tx===5&&ty===6&&si===2)||(tx===6&&ty===7&&si===1);
            if(hasTomb){
              const tomb=createCryptSarcophagus(this.propMats);
              tomb.position.set(side.px+Math.sin(side.rotY)*.43,0,side.pz+Math.cos(side.rotY)*.43);
              tomb.rotation.y=side.rotY;root.add(tomb);
            } else if(hashAt(tx,ty,659+si*13)>.77||(tx===3&&ty===2&&si===2)){
              const puddle=new THREE.Mesh(createPuddleGeometry(1.40,.72,h+si),this.puddleMat);
              puddle.position.set(side.px+Math.sin(side.rotY)*.62,.012,side.pz+Math.cos(side.rotY)*.62);
              puddle.rotation.y=side.rotY;
              root.add(puddle);
            }
          }
          if(isCrypt&&this.cryptArtReady&&nTile?.kind==='sealed_deep'){
            const portal=createSealedCryptGate(this.propMats,this.sealedDeepMat);
            portal.position.set(side.px+Math.sin(side.rotY)*.025,0,side.pz+Math.cos(side.rotY)*.025);
            portal.rotation.y=side.rotY;root.add(portal);
          }

          // Crimson Carbunculus portal glow right in front of sealed_deep!
          if (nTile?.kind === 'sealed_deep') {
            const inwardX = cx + (side.px - cx) * 0.6;
            const inwardZ = cz + (side.pz - cz) * 0.6;
            this.worldLights.push({
              x: inwardX,
              y: 1.55,
              z: inwardZ,
              color: this.cryptArtReady ? 0xb53f36 : 0xff3b2f,
              baseIntensity: this.cryptArtReady ? 1.65 : 5.5,
              distance: 11,
              phase: tx + ty,
              kind: 'crimson',
            });
          }

          // Mount warm flickering forged-iron wall sconces along corridor bays!
          if (
            !chamber && !BASINS.some(b=>b.floor===floorId&&b.x===tx&&b.y===ty&&side.nx-tx===[0,1,0,-1][b.dir]&&side.ny-ty===[-1,0,1,0][b.dir]) &&
            nTile?.kind === 'wall' &&
            tile.kind === 'floor' &&
            ((tx + ty * 2 + si) % 4 === 0) &&
            hashAt(tx, ty, 503 + si) > 0.22
          ) {
            const sconce = createWallSconceGroup(this.propMats);
            sconce.position.set(side.px, 1.72, side.pz);
            sconce.rotation.y = side.rotY;
            root.add(sconce);
            const authoredFlame = this.authoredProps.createWorldFlame();
            if (authoredFlame) {
              sconce.traverse(obj => { if (obj.name === 'animated_flame') obj.visible = false; });
              authoredFlame.position.set(0,0.14,GOTHIC_TORCH_Z);
              sconce.add(authoredFlame);
            } else {
              this.registerAnimatedFlames(sconce, (tx+twin.dx) * 1.7 + (ty+twin.dy) * 2.3 + si);
            }

            // The light reaches the vault, opposite wall and flagstones, not just its backplate.
            const lx = side.px + Math.sin(side.rotY) * GOTHIC_LIGHT_OFFSET;
            const lz = side.pz + Math.cos(side.rotY) * GOTHIC_LIGHT_OFFSET;
            if(floorId===1&&hashAt(tx,ty,779+si)>.28)decals.push({kind:'wax',x:lx,y:.019,z:lz,yaw:side.rotY,w:.33,h:.22});
            this.worldLights.push({
              x: lx,
              y: 1.98,
              z: lz,
              color: isCrypt ? 0xffa653 : 0xffa052,
              baseIntensity: isCrypt ? 8.2 : 12.2,
              distance: isCrypt ? 8.5 : 9.8,
              phase: (tx+twin.dx) * 2.1 + (ty+twin.dy) * 1.3 + si,
              kind: 'sconce',
            });
          }
        }

        if (tile.lamp) {
          // In a cage it hangs right behind the grate, so the light falls on the side turned to the visitor
          const gate = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).find(([dx, dz]) => ['door_locked', 'door_open'].includes(getTile(tx + dx, ty + dz)?.kind ?? ''));
          const lx = cx + (gate?.[0] ?? 0) * 1.05, lz = cz + (gate?.[1] ?? 0) * 1.05;
          const lantern = createHangingLanternGroup(this.propMats);
          lantern.position.set(lx, 0, lz);
          root.add(lantern);
          this.worldLights.push({ x: lx, y: 1.9, z: lz, color: 0xffb468, baseIntensity: 15, distance: 7.5, phase: tx * 1.9 + ty, kind: 'sconce' });
        }

        // What waits for the cat: on the floor, or low on the wall opposite to the way in
        if (tile.kind === 'floor' && (tile.catLever || tile.note || (tile.loot && !tile.loot.collected))) {
          const sides = ([[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]] as const).filter(([dx, dz]) => !isOpen(tx + dx, ty + dz) && !getTile(tx + dx, ty + dz)?.catHole);
          const back = sides.find(([dx, dz]) => isOpen(tx - dx, ty - dz) || getTile(tx - dx, ty - dz)?.catHole) ?? sides[0];
          const onWall = (g: THREE.Object3D) => {
            if (!back) return;
            g.position.set(cx + back[0] * CELL_SIZE * 0.5, 0, cz + back[1] * CELL_SIZE * 0.5);
            g.rotation.y = back[2];
            root.add(g);
          };
          if (tile.catLever) {
            const [gx, gy] = tile.catLever.split(',').map(Number);
            onWall(createCatLever(!getTile(gx, gy)?.barred, this.propMats));
          }
          if (tile.note) onWall(createCatTally());
          if (tile.loot && !tile.loot.collected) {
            const find = createCatFind(this.propMats);
            find.position.set(cx + 0.35, 0, cz - 0.2);
            find.rotation.y = h * 6;
            root.add(find);
          }
        }

        // 6. Grounded 3D Composite Medieval Props
        const faceCorridorYaw = (): number => {
          if (isOpen(tx, ty + 1)) return 0; // Face South (+Z)
          if (isOpen(tx, ty - 1)) return Math.PI; // Face North (-Z)
          if (isOpen(tx + 1, ty)) return Math.PI / 2; // Face East (+X)
          if (isOpen(tx - 1, ty)) return -Math.PI / 2; // Face West (-X)
          return 0;
        };

        if (tile.kind === 'door_locked' || tile.kind === 'door_open') {
          const gate = createGothicGateGroup(tile.kind === 'door_open', this.propMats);
          gate.position.set(cx, 0, cz);
          // Orient across the corridor axis!
          const eastWestCorridor = isOpen(tx - 1, ty) || isOpen(tx + 1, ty);
          const northSouthCorridor = isOpen(tx, ty - 1) || isOpen(tx, ty + 1);
          if (eastWestCorridor && !northSouthCorridor) {
            gate.rotation.y = Math.PI / 2;
          }
          if (tile.barred) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.86, 0.13, 0.1), this.propMats.oakWood);
            // A grate with a bar to be lifted shows it on that very side
            const z = tile.barFrom !== undefined ? (tile.barFrom === 1 || tile.barFrom === 2 ? 0.16 : -0.16)
              : eastWestCorridor && isOpen(tx - 1, ty) && getTile(tx + 1, ty)?.kind === 'floor' ? 0.16 : -0.16;
            bar.position.set(0, 1.12, z);
            gate.add(bar);
          }
          root.add(gate);
        } else if (tile.kind === 'alcove' && tile.loot?.id===CAVE_PICKAXE.lootId) {
          if(!tile.loot.collected){
            const pick=createAbandonedPickaxe(this.propMats);
            pick.position.set(cx+.24,.015,cz-.35);pick.rotation.y=-.63;root.add(pick);
          }
        } else if (tile.kind === 'alcove') {
          const chest = createAlcoveChestGroup(Boolean(tile.loot && !tile.loot.collected), this.propMats);
          chest.position.set(cx, 0, cz);
          chest.rotation.y = faceCorridorYaw();
          root.add(chest);
          if(tile.loot?.id==='gallery_kettle'&&!tile.loot.collected){
            // The cellarer's kettle stands out in front of the chest, where it cannot be missed
            const kettle=createKettle(this.propMats.forgedIron,this.propMats.stoneDark),yaw=chest.rotation.y;
            kettle.position.set(cx+Math.sin(yaw)*.62+Math.cos(yaw)*.55,0,cz+Math.cos(yaw)*.62-Math.sin(yaw)*.55);
            root.add(kettle);
          }
        } else if (tile.kind === 'inscription') {
          const lectern = createInscriptionLecternGroup(this.propMats);
          lectern.position.set(cx, 0, cz);
          lectern.rotation.y = faceCorridorYaw();
          root.add(lectern);
          const flame = this.authoredProps.createWorldFlame();
          if (flame) {
            lectern.traverse(obj => { if(obj.name === 'animated_flame') obj.visible=false; });
            flame.position.set(0.32,1.32,-0.14);
            flame.scale.set(0.21,0.25,1);
            lectern.add(flame);
          } else this.registerAnimatedFlames(lectern, tx + ty * 3);
          this.worldLights.push({
            x: cx,
            y: 1.52,
            z: cz,
            color: 0xffb85c,
            baseIntensity: 2.3,
            distance: 6.5,
            phase: tx + ty,
            kind: 'sconce',
          });
        } else if (tile.kind === 'foculus_up') {
          const ladder = createHatchLadderGroup(this.propMats, 'foculus', this.monasteryArt?.surfaces.wall);
          ladder.position.set(cx, 0, cz + 1.02);
          ladder.rotation.y = Math.PI;
          root.add(ladder);
          this.worldLights.push({x:cx,y:WALL_HEIGHT+.35,z:cz+.95,color:0xffbd83,baseIntensity:1.55,distance:5.5,phase:0,kind:'sconce'});
        } else if (tile.kind === 'hatch_up') {
          const ladder = createHatchLadderGroup(this.propMats,'grove',this.outdoorMossWallMat,this.skyArt,this.foliageArt?.oak.material.map);
          ladder.position.set(cx, 0, cz);
          root.add(ladder);
          this.worldLights.push({
            x: cx,
            y: WALL_HEIGHT + 0.25,
            z: cz,
            color: 0x7cb0de,
            baseIntensity: 3.4,
            distance: 9.0,
            phase: 0,
            kind: 'moon',
          });
        } else if ((tile.kind === 'stairs_down' || tile.kind === 'stairs_up') && stairs !== null) {
          const down = tile.kind === 'stairs_down', yaw = stairYaw(stairs);
          const si = [0, 3, 1, 2][stairs];
          const wall = wallMats[Math.floor(hashAt(tx + WAYS[stairs][0], ty + WAYS[stairs][1], 97 + si * 13) * wallMats.length) % wallMats.length];
          const floor = floorMats[((tx + twin.dx) & 1) | (((ty + twin.dy) & 1) << 1)];
          useVertexColor(wall); useVertexColor(floor);
          const trim = (ribMat as THREE.MeshStandardMaterial).clone(); trim.vertexColors = true;
          const art = { wall, floor, trim, props: this.propMats, beyond: (down ? this.cryptWallMats : this.cellarWallMats)[0]?.map ?? null };
          let group: THREE.Group;
          if (down) {
            // Down means away from the way one faces after climbing up.
            const entry = map.entryFromBelow;
            const away = ((entry && entry.x === tx && entry.y === ty ? entry.dir + 2 : 1) % 4) as Way;
            const local = (d: number) => ((d + stairs) % 4) as Way;
            const shut = (d: number) => !isOpen(tx + WAYS[local(d)][0], ty + WAYS[local(d)][1]);
            group = createStairDown(art, away === local(3) ? -1 : 1, { right: shut(1), front: shut(2), left: shut(3) }, yaw);
          } else {
            group = createStairUp(art);
          }
          group.position.set(cx, 0, cz);
          group.rotation.y = yaw;
          root.add(group);
          const cos = Math.cos(yaw), sin = Math.sin(yaw);
          for (const l of group.userData.lights as StairLamp[]) {
            this.worldLights.push({ x: cx + l.x * cos + l.z * sin, y: l.y, z: cz - l.x * sin + l.z * cos,
              color: l.color, baseIntensity: l.intensity, distance: l.distance, phase: tx * 1.3 + ty, kind: l.kind });
          }
        } else if (tile.kind === 'stairs_down' || tile.kind === 'stairs_up') {
          // No plain wall to lean on (only in a hand-made map): a free-standing flight.
          const free = createStoneStairsGroup(tile.kind === 'stairs_down', this.propMats);
          free.position.set(cx, 0, cz);
          free.rotation.y = faceCorridorYaw();
          root.add(free);
        }

        // 7. Silky 3D Volumetric Low-Lying Floor Vapor Ribbons (especially in Crypt, Water & Gas!)
        if (this.mistTex && (isCrypt || tile.kind === 'water' || tile.kind === 'gas' || h > 0.72)) {
          const mistMat = new THREE.SpriteMaterial({
            map: this.mistTex,
            color: tile.kind === 'gas' ? 0x62b884 : isCrypt ? 0x5c8ea6 : 0x5c688a,
            transparent: true,
            opacity: tile.kind === 'gas' ? 0.48 : isCrypt ? (tile.kind==='water'?0.20:0.23) : 0.16,
            depthWrite: false,
          });
          const sp = new THREE.Sprite(mistMat);
          const my = tile.kind === 'gas' ? 0.68 : 0.42;
          sp.position.set(cx, my, cz);
          sp.scale.set(CELL_SIZE * 1.25, tile.kind === 'gas' ? 1.35 : 0.92, 1);
          root.add(sp);
          this.mistRibbons.push({
            sprite: sp,
            baseX: cx,
            baseY: my,
            baseZ: cz,
            phase: h * Math.PI * 2,
            speed: 0.35 + h * 0.25,
          });
        }
      }
    }

    const putClutter=(items:Clutter[],cross:boolean,flat=false)=>{
      if(!items.length)return;
      const mesh=this.clutterAtlas.batch(items.map(i=>i.kind),cross);
      mesh.name=cross?'Painted corridor clutter':flat?'Painted floor decals':'Painted upper webs';
      const dummy=new THREE.Object3D();
      items.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(flat?-Math.PI/2:0,v.yaw,0,'YXZ');dummy.scale.set(v.w,v.h,v.w);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);
    };
    putClutter(upright,true);putClutter(decals,false,true);putClutter([...vaultWebs,...wallDetails],false);
  }

  /** The house front the scrub looks at, with a lantern on each side of its door. */
  private wingFront():THREE.Group{
    const clean=(src:THREE.MeshStandardMaterial,tint:number)=>{
      const m=src.clone();m.vertexColors=false;m.color.setHex(tint);m.normalScale.set(.22,.22);return makeMatte(m);
    };
    for(const s of [-1,1])this.worldLights.push({x:MONASTERY_EXTERIOR.x-.63,y:2.22,z:MONASTERY_EXTERIOR.z+s*1.45,color:0xffbd78,baseIntensity:3.6,distance:6,phase:s,kind:'shrine'});
    return createMonasteryExterior({wall:clean(this.cellarWallMats[0],0xe9ddd1),trim:clean(this.propMats.stoneCarved,0xe6d7c6),base:this.groveCopingMat,wood:clean(this.propMats.oakWood,0xd8c3a6),iron:this.propMats.forgedIron,roof:this.exteriorRoof});
  }

  /** `around` = the scrub is a corner of the big map: no ground, wood or horizon of its own, and what lies next to it
   * is asked there.
   * Art Pass 04 · textured full 3D clearing with six authored foliage billboard species. */
  private buildOutdoorChroniconScene(root:THREE.Group,map:FloorMap,around?:(x:number,y:number)=>DungeonTile|undefined,now:Sky=this.skyNow()):void{
    if(around&&(!this.foliageArt||!this.groveArtReady)){
      map.tiles.forEach((row,y)=>row.forEach((t,x)=>{const o=t.kind==='hatch_down'?createOutdoorHatch(this.propMats):t.kind==='shrine'?createGroveShrine(this.propMats):null;if(o){o.position.set((x+.5)*CELL_SIZE,0,(y+.5)*CELL_SIZE);root.add(o);}}));
      return;
    }
    if(!this.foliageArt||!this.groveArtReady){
      this.scene.background=new THREE.Color(0x0f182c);
      this.buildOutdoorChroniconLegacy(root,map);
      return;
    }
    const hasSilva=map.tiles.some(row=>row.some(t=>t.silva));
    const mx=map.width*CELL_SIZE*.5,mz=(hasSilva?8:map.height)*CELL_SIZE*.5;
    const groundGeo=new THREE.PlaneGeometry(90,90);
    groundGeo.rotateX(-Math.PI/2);
    const uv=groundGeo.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*30,uv.getY(i)*30);
    uv.needsUpdate=true;
    const forest=new THREE.Mesh(groundGeo,this.groveGroundMat);
    forest.position.set(mx,-.025,mz);forest.receiveShadow=!this.isSoftwareGl;if(!around)root.add(forest);
    const inside=(x:number,y:number)=>x>=0&&y>=0&&x<map.width&&y<map.height;
    const isSolid=(x:number,y:number)=>around&&!inside(x,y)?around(x,y)?.kind==='bush_wall':!map.tiles[y]?.[x]?.silva&&(map.tiles[y]?.[x]?.kind==='bush_wall'||!map.tiles[y]?.[x]);
    const plants:FoliagePlacement[]=[];
    const trees:FoliageKind[]=['oak','hornbeam','thorn'];
    const edges=[[0,-1], [1,0], [0,1], [-1,0]] as const;
    // Shared local geometry for the curtain wall segments.
    const wallGeo=new THREE.BoxGeometry(CELL_SIZE+.045,.86,.38);
    const capGeo=new THREE.BoxGeometry(CELL_SIZE-.014,.12,.49);
    let drift:{geo:THREE.BufferGeometry;mat:THREE.Material}|null=null;
    for(let ty=0;ty<map.height;ty++)for(let tx=0;tx<map.width;tx++){
      const tile=map.tiles[ty][tx];
      if(tile.silva)continue;
      const cx=(tx+.5)*CELL_SIZE,cz=(ty+.5)*CELL_SIZE;
      const h=hashTile(tx,ty,701);
      if(tile.kind==='bush_wall'){
        if(monasteryTreeClearance(cx,cz))continue;
        const border=tx===0||ty===0||tx===map.width-1||ty===map.height-1;
        // A deliberate northern opening above the wayside shrine preserves the distant skyline.
        const skylineGap=ty===0&&Math.abs(tx-Math.floor(map.width/2))<=1;
        if(!skylineGap && border && h>.12){
          const kind=trees[Math.floor(h*trees.length)%trees.length];
          plants.push({kind,x:cx+(hashTile(tx,ty,419)-.5)*.8,z:cz+(hashTile(tx,ty,559)-.5)*1.0,
            height:kind==='hornbeam'?5.4+h*1.5:kind==='oak'?4.7+h*1.6:2.9+h*1.3,seed:h*78});
        } else {
          plants.push({kind:'bramble',x:cx,z:cz,height:.9+h*.7,seed:h*91});
          if(!skylineGap&&h>.58)plants.push({kind:'thorn',x:cx+.42,z:cz-.4,height:2.4+h*.9,seed:h*93});
        }
        // Ground cover in the woodland, rather than more giant conifer cones.
        plants.push({kind:h>.53?'fern':'meadow',x:cx+(hashTile(tx,ty,271)-.5)*1.8,z:cz+(hashTile(tx,ty,541)-.5)*1.8,height:.48+h*.37,seed:h*20});
        continue;
      }

      const pathMat=this.forestFloorMats[(tx&1)|((ty&1)<<1)];
      const floor=new THREE.Mesh(this.floorPlaneGeo,pathMat);
      floor.position.set(cx,0,cz);floor.receiveShadow=!this.isSoftwareGl;root.add(floor);
      // Snow lies on the old paving too, in patches trodden through.
      if(now.season==='winter'){
        drift??={geo:new THREE.CircleGeometry(1,7).rotateX(-Math.PI/2),mat:new THREE.MeshLambertMaterial({color:0xc3cede})};
        for(let j=0;j<7;j++){
          const patch=new THREE.Mesh(drift.geo,drift.mat);
          patch.position.set(cx+(hashTile(tx,ty,611+j)-.5)*2.9,.008+j*.0006,cz+(hashTile(tx,ty,631+j)-.5)*2.9);
          patch.scale.set(.10+hashTile(tx,ty,651+j)*.34,1,.07+hashTile(tx,ty,671+j)*.24);
          patch.rotation.y=hashTile(tx,ty,691+j)*6.3;root.add(patch);
        }
      }
      for(let j=0;j<edges.length;j++){
        const [dx,dz]=edges[j];
        if(!isSolid(tx+dx,ty+dz)||dx===1&&monasteryFootprint(cx+CELL_SIZE,cz))continue;
        const ry=dx!==0?Math.PI/2:0;
        const height=.84+hashTile(tx,ty,300+j*17)*.055;
        const wall=new THREE.Mesh(wallGeo,this.outdoorMossWallMat);
        wall.position.set(cx+dx*1.68,height/2,cz+dz*1.68);
        wall.rotation.y=ry;wall.scale.y=height/.86;wall.receiveShadow=!this.isSoftwareGl;wall.castShadow=!this.isSoftwareGl;root.add(wall);
        const cap=new THREE.Mesh(capGeo,this.groveCopingMat);
        cap.rotation.y=ry;cap.position.set(wall.position.x,height+.06,wall.position.z);root.add(cap);
        if(tile.kind==='floor' && hashTile(tx,ty,191+j*23)>.47){
          const tangential=(hashTile(tx,ty,82+j)-.5)*1.7;
          plants.push({kind:j%2===0?'fern':'meadow',x:cx+dx*1.26+dz*tangential,z:cz+dz*1.26+dx*tangential,height:.28+h*.30,seed:h*30+j});
        }
      }
      if(tile.kind==='hatch_down'){
        const hatch=createOutdoorHatch(this.propMats);
        hatch.position.set(cx,0,cz);root.add(hatch);
      }
      if(tile.kind==='shrine'){
        const shrine=createGroveShrine(this.propMats);
        shrine.position.set(cx,0,cz);root.add(shrine);
        const flame=this.authoredProps.createWorldFlame();
        if(flame){flame.position.set(0,1.94,0);flame.scale.set(.18,.27,1);shrine.add(flame);}
        else{
          const ember=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),this.propMats.flameCore);
          ember.position.y=1.98;ember.scale.y=1.7;ember.name='animated_flame';shrine.add(ember);
          this.registerAnimatedFlames(shrine,42);
        }
        this.worldLights.push({x:cx,y:1.99,z:cz,color:0xffbd76,baseIntensity:4.7,distance:11.0,phase:1.5,kind:'shrine'});
      }
      if(this.mistTex&&h>.69){
        const mMat=new THREE.SpriteMaterial({map:this.mistTex,color:0x9caeb7,transparent:true,opacity:.13,depthWrite:false});
        const sp=new THREE.Sprite(mMat);sp.position.set(cx,.32,cz);sp.scale.set(CELL_SIZE*1.5,.75,1);root.add(sp);
        this.mistRibbons.push({sprite:sp,baseX:cx,baseY:.32,baseZ:cz,phase:h*6.28,speed:.23});
      }
    }
    // Far trees: layered parallax beyond the map boundary. A gap to the north keeps the skyline legible.
    if(!around)for(let i=0;i<40;i++){
      const a=i/40*Math.PI*2;
      if(Math.sin(a)<-.91&&Math.abs(Math.cos(a))<.32)continue;
      const r=18.5+(i%3)*3.2;
      const kind=trees[i%trees.length];
      if(monasteryTreeClearance(mx+Math.cos(a)*r,mz+Math.sin(a)*r)||hasSilva&&mz+Math.sin(a)*r>=7*CELL_SIZE)continue;
      plants.push({kind,x:mx+Math.cos(a)*r,z:mz+Math.sin(a)*r,height:kind==='thorn'?4.6+(i%3)*1.0:6.1+(i%4)*1.0,seed:i*7.31});
    }
    // With the leaves down the trees of the scrub stand bare.
    let art=this.foliageArt;
    const bare=now.foliage.leaf<.35?this.monasteryArt?.garden['bare-tree']:undefined;
    if(bare){
      const material=new THREE.MeshBasicMaterial({map:bare.map,color:now.season==='winter'?0xaeb8c8:0x8a7462,alphaTest:.46,side:THREE.DoubleSide,toneMapped:false});
      const tree={material,aspect:bare.width/bare.height,bottomRatio:0};
      art={...art,oak:tree,hornbeam:tree,thorn:tree};
    }
    this.foliageBatches=buildFoliageBatches(root,art,plants);
    faceFoliage(this.foliageBatches,mx,mz,0);
    // Ground-contact shadows for the taller plants, pinned to world space.
    if(this.contactShadowTex){
      const large=plants.filter(p=>p.height>1.8);
      const sg=new THREE.PlaneGeometry(1,1);sg.rotateX(-Math.PI/2);
      const sm=new THREE.MeshBasicMaterial({map:this.contactShadowTex,color:0x151b18,transparent:true,opacity:.44,depthWrite:false});
      const shadow=new THREE.InstancedMesh(sg,sm,large.length);
      const tmp=new THREE.Object3D();
      large.forEach((p,i)=>{
        tmp.position.set(p.x,-.012,p.z);tmp.scale.set(p.height*.54,1,p.height*.37);tmp.updateMatrix();shadow.setMatrixAt(i,tmp.matrix);
      });
      root.add(shadow);
    }
    // The Moon in her true phase, in front of the panorama of stars.
    const moon=createMoonDisc();moon.name='sky-moon';
    const sky=around?new THREE.Group():root;
    if(around){this.skyline=sky as THREE.Group;this.levelGroup?.add(sky);}
    moon.position.set(around?-15:mx-9,around?25:15.2,around?-72:mz-43);if(around)moon.scale.setScalar(1.65);sky.add(moon);

    // Distant evocative medieval town silhouette, not a reconstruction of present-day Olomouc.
    const distant=new THREE.Group(), distantMat=new THREE.MeshBasicMaterial({color:0x263344,fog:false,toneMapped:false});
    distantMat.userData.selfLit='far';
    const add=(geo:THREE.BufferGeometry,x:number,y:number,z:number,ry=0)=>{
      const m=new THREE.Mesh(geo,distantMat);m.position.set(x,y,z);m.rotation.y=ry;distant.add(m);return m;
    };
    add(new THREE.BoxGeometry(7.5,4.0,3.8),0,2.1,0);
    // Triangular roof ridge along X.
    const roofProfile=new THREE.Shape();
    roofProfile.moveTo(-2,0);roofProfile.lineTo(2,0);roofProfile.lineTo(0,1.9);roofProfile.closePath();
    add(new THREE.ExtrudeGeometry(roofProfile,{depth:7.5,bevelEnabled:false}),-3.75,4.0,0,Math.PI/2);
    for(const x of [-2.7,2.7]){
      add(new THREE.BoxGeometry(1.45,6.8,1.5),x,3.4,.2);
      add(new THREE.ConeGeometry(1.08,4.0,4),x,8.75,.2,Math.PI/4);
    }
    for(const x of [-7,-4.8,5.3,7.4]){
      const h=1.8+Math.abs(Math.sin(x))*.8;
      add(new THREE.BoxGeometry(2.2,h,2.3),x,h*.5,.3);
      add(new THREE.ConeGeometry(1.65,1.65,4),x,h+.70,.3,Math.PI/4);
    }
    distant.position.set(around?9:mx+1,-.65,around?-78:mz-52);if(around)distant.scale.setScalar(1.35);sky.add(distant);
  }

  /** Original outdoor scene fallback preserved when a complete art set cannot load. */
  private buildOutdoorChroniconLegacy(root: THREE.Group, map: FloorMap): void {
    const mapCenterX = map.width * CELL_SIZE * 0.5;
    const hasSilva=map.tiles.some(row=>row.some(t=>t.silva));
    const mapCenterZ = (hasSilva?8:map.height) * CELL_SIZE * 0.5;

    // 1. Extended seamless twilight ground plane (76m x 76m — NEVER floating in a void!)
    const extGroundGeo = new THREE.PlaneGeometry(76, 76);
    extGroundGeo.rotateX(-Math.PI / 2);
    const extMat = new THREE.MeshStandardMaterial({
      color: 0x223026,
      roughness: 0.95,
      metalness: 0.02,
    });
    const extGround = new THREE.Mesh(extGroundGeo, extMat);
    extGround.position.set(mapCenterX, -0.02, mapCenterZ);
    root.add(extGround);

    // 2. Crisp clearing flagstones, cellar hatch_down & 3D Boží muka lantern shrine
    const treePositions: { x: number; z: number; scale: number; seed: number }[] = [];

    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const tile = map.tiles[ty][tx];
        if(tile.silva)continue;
        const cx = (tx + 0.5) * CELL_SIZE;
        const cz = (ty + 0.5) * CELL_SIZE;
        const h = hashTile(tx, ty, 701);

        if (tile.kind === 'bush_wall') {
          if(monasteryFootprint(cx,cz))continue;
          // Low mossy medieval monastery boundary stone wall (1.02m tall — NEVER flat indoor ceiling box!)
          const lowWall = new THREE.Mesh(
            new THREE.BoxGeometry(CELL_SIZE, 1.02, CELL_SIZE),
            this.outdoorMossWallMat
          );
          lowWall.position.set(cx, 0.51, cz);
          root.add(lowWall);

          // Weather-beaten stone coping slab on top
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(CELL_SIZE + 0.08, 0.12, CELL_SIZE + 0.08),
            this.propMats.stoneDark
          );
          cap.position.set(cx, 1.06, cz);
          root.add(cap);

          if(monasteryTreeClearance(cx,cz))continue;
          // Spawn 2 composite gnarled 3D hawthorn/oak trees rising organically behind the stone wall!
          treePositions.push({
            x: cx + (h - 0.5) * 0.9,
            z: cz + (hashTile(tx, ty, 809) - 0.5) * 0.9,
            scale: 0.92 + h * 0.45,
            seed: h * 100,
          });
          if (h > 0.35) {
            treePositions.push({
              x: cx - (h - 0.5) * 1.1,
              z: cz + (hashTile(tx, ty, 919) - 0.5) * 1.0,
              scale: 0.72 + hashTile(tx, ty, 941) * 0.35,
              seed: h * 230,
            });
          }
        } else {
          // Walkable moonlit cemetery clearing path
          const fMat =
            tile.kind === 'hatch_down'
              ? this.hatchDownFloorMat
              : this.forestFloorMats[Math.floor(h * this.forestFloorMats.length) % this.forestFloorMats.length];
          const floor = new THREE.Mesh(this.floorPlaneGeo, fMat);
          floor.position.set(cx, 0.0, cz);
          root.add(floor);
          if (tile.kind === 'shrine') {
            const shrine = createBoziMukaShrineGroup(this.propMats);
            shrine.position.set(cx, 0, cz);
            root.add(shrine);
            this.registerAnimatedFlames(shrine, 42);
            this.worldLights.push({
              x: cx,
              y: 2.05,
              z: cz,
              color: 0xffb454,
              baseIntensity: 6.5,
              distance: 14.0,
              phase: 1.5,
              kind: 'shrine',
            });
          }

          // Soft twilight valley ground mist wisps
          if (this.mistTex && h > 0.55) {
            const mMat = new THREE.SpriteMaterial({
              map: this.mistTex,
              color: 0x6c90b8,
              transparent: true,
              opacity: 0.22,
              depthWrite: false,
            });
            const sp = new THREE.Sprite(mMat);
            sp.position.set(cx, 0.45, cz);
            sp.scale.set(CELL_SIZE * 1.5, 1.0, 1);
            root.add(sp);
            this.mistRibbons.push({
              sprite: sp,
              baseX: cx,
              baseY: 0.45,
              baseZ: cz,
              phase: h * 6.28,
              speed: 0.28,
            });
          }
        }
      }
    }

    // 3. Outer ring of silhouetted Moravian forest trees beyond perimeter walls
    for (let ring = 0; ring < 34; ring++) {
      const ang = (ring / 34) * Math.PI * 2;
      const rad = Math.max(map.width, hasSilva?8:map.height) * CELL_SIZE * 0.68 + (ring % 3) * 3.6;
      if(monasteryTreeClearance(mapCenterX+Math.cos(ang)*rad,mapCenterZ+Math.sin(ang)*rad)||hasSilva&&mapCenterZ+Math.sin(ang)*rad>=7*CELL_SIZE)continue;
      treePositions.push({
        x: mapCenterX + Math.cos(ang) * rad,
        z: mapCenterZ + Math.sin(ang) * rad,
        scale: 1.15 + (ring % 4) * 0.22,
        seed: ring * 13.7,
      });
    }

    // Build all 3D composite trees (tapered trunks + multi-tier layered dark twilight foliage!)
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 2.2, 6);
    const foliageLowGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const foliageMidGeo = new THREE.DodecahedronGeometry(0.92, 0);
    const foliageTopGeo = new THREE.ConeGeometry(0.85, 1.55, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.94 });
    const leafMatDark = new THREE.MeshStandardMaterial({ color: 0x20382d, roughness: 0.92 });
    const leafMatMid = new THREE.MeshStandardMaterial({ color: 0x2b4a3a, roughness: 0.90 });

    const count = treePositions.length;
    const trunkIM = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const lowIM = new THREE.InstancedMesh(foliageLowGeo, leafMatDark, count);
    const midIM = new THREE.InstancedMesh(foliageMidGeo, leafMatMid, count);
    const topIM = new THREE.InstancedMesh(foliageTopGeo, leafMatDark, count);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const tp = treePositions[i];
      const s = tp.scale;
      dummy.position.set(tp.x, 1.1 * s, tp.z);
      dummy.rotation.set(0, tp.seed, (Math.sin(tp.seed) * 0.06));
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x + Math.cos(tp.seed) * 0.15, 2.35 * s, tp.z + Math.sin(tp.seed) * 0.15);
      dummy.scale.set(s * 1.15, s * 0.88, s * 1.1);
      dummy.updateMatrix();
      lowIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x - Math.sin(tp.seed) * 0.18, 3.15 * s, tp.z + Math.cos(tp.seed) * 0.12);
      dummy.scale.set(s * 0.98, s * 0.9, s * 0.98);
      dummy.updateMatrix();
      midIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, 4.05 * s, tp.z);
      dummy.scale.set(s * 0.95, s * 1.05, s * 0.95);
      dummy.updateMatrix();
      topIM.setMatrixAt(i, dummy.matrix);
    }
    root.add(trunkIM, lowIM, midIM, topIM);

    // 4. Night Sky Crescent Moon, Starfield & Silhouetted Olomouc Cathedral Twin Spires (-Z North!)
    const moonGroup = new THREE.Group();
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 16),
      new THREE.MeshBasicMaterial({ color: 0xf4eac2, fog: false })
    );
    const moonShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.92, 16),
      new THREE.MeshBasicMaterial({ color: 0x0f182c, fog: false })
    );
    moonShadow.position.set(0.68, 0.36, 0.05);
    moonGroup.add(moonDisc, moonShadow);
    moonGroup.position.set(mapCenterX - 9, 17, mapCenterZ - 42);
    root.add(moonGroup);

    // Distant silhouetted Olomouc Cathedral (Sv. Václav twin Gothic spires on northern ridge!)
    const spireMat = new THREE.MeshBasicMaterial({ color: 0x162238, fog: false });
    const cathedral = new THREE.Group();
    const nave = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 2), spireMat);
    nave.position.set(0, 2.1, 0);
    cathedral.add(nave);
    for (const sx of [-3.2, 3.2]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 7.6, 2.0), spireMat);
      tower.position.set(sx, 3.8, 0);
      cathedral.add(tower);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.25, 6.4, 4), spireMat);
      spire.position.set(sx, 10.8, 0);
      cathedral.add(spire);
    }
    cathedral.position.set(mapCenterX + 4, -0.5, mapCenterZ - 48);
    root.add(cathedral);

    // Crisp twinkling night stars overhead
    const starPositions = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      const a = hashTile(i, 11, 33) * Math.PI * 2;
      const elev = 0.25 + hashTile(i, 23, 77) * 0.55;
      const r = 52;
      starPositions[i * 3] = mapCenterX + Math.cos(a) * Math.cos(elev) * r;
      starPositions[i * 3 + 1] = Math.sin(elev) * r;
      starPositions[i * 3 + 2] = mapCenterZ + Math.sin(a) * Math.cos(elev) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xdbe8ff, size: 0.35, fog: false });
    root.add(new THREE.Points(starGeo, starMat));
  }

  private registerAnimatedFlames(group: THREE.Object3D, phaseOffset: number): void {
    let idx = 0;
    group.traverse((obj) => {
      if (obj.name === 'animated_flame') {
        this.animatedFlames.push({
          mesh: obj,
          baseScaleY: obj.scale.y,
          phase: phaseOffset + idx * 1.1,
        });
        idx++;
      }
    });
  }

  private disposeLevelGroup(group: THREE.Group): void {
    const sharedGeos = new Set<THREE.BufferGeometry>([...this.ownedGeometries,...this.authoredProps.sharedGeometries]);
    const sharedMats = new Set<THREE.Material>([...this.ownedMaterials,...this.authoredProps.sharedMaterials]);

    group.traverse((obj) => {
      for(const tex of (obj.userData.silvaTextures??[]) as THREE.Texture[])tex.dispose();
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Sprite).isSprite || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        if ((obj as THREE.InstancedMesh).isInstancedMesh) (obj as THREE.InstancedMesh).dispose();
        if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
          mesh.geometry.dispose();
          sharedGeos.add(mesh.geometry);
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && !sharedMats.has(m)) {
            m.dispose();
            sharedMats.add(m);
          }
        }
      }
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.catModel.dispose();
    this.iceAssets?.geo.dispose();this.iceAssets?.mat.map?.dispose();this.iceAssets?.mat.dispose();this.iceAssets=null;
    this.emptyBody.dispose();
    for(const w of this.staticSpiderWebs.values())w.dispose();this.staticSpiderWebs.clear();
    if(this.caveRenderer){this.scene.remove(this.caveRenderer.root);this.caveRenderer.dispose();this.caveRenderer=null;}
    this.monasteryVisual?.dispose();
    this.monasteryVisual = null;

    if (this.levelGroup) {
      this.disposeLevelGroup(this.levelGroup);
      this.scene.remove(this.levelGroup);
    }
    this.standYard(false);
    this.guardianLight.removeFromParent();
    for(const peg of this.questPegs.values()){this.scene.remove(peg.root);peg.dispose();}
    this.questPegs.clear();
    for (const [id,node] of this.enemyNodes) this.removeEnemyNode(id,node);
    this.enemyNodes.clear();
    for (const node of this.containerNodes.values()) {
      this.disposeContainerNode(node.group);
      this.containerGroup.remove(node.group);
    }
    this.containerNodes.clear();

    // Dispose camera-attached torch & weapon geometries
    const disposeOwnedChildren = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    };
    this.handTorch.dispose();
    this.leaveOutdoors();this.dome?.texture.dispose();this.dome=null;
    this.meleeVisuals.dispose();
    this.weaponRig.dispose();
    this.authoredProps.dispose();

    this.stoneView.dispose();this.projectileCard.dispose();this.impactCards.dispose();this.trailCards.dispose();this.smokeCards.dispose();this.trailState=null;
    for (const g of this.ownedGeometries) g.dispose();
    for (const m of this.ownedMaterials) m.dispose();
    for (const t of this.ownedTextures) t.dispose();

    this.muscaVision?.dispose();this.muscaVision=null;
    this.araneaVision?.dispose();this.araneaVision=null;this.wingedVision?.dispose();this.wingedVision=null;
    this.renderer.dispose();
  }
}

void _vPos;
