/** Art Pass 02: authored viewmodel sprites, fire frames, and in-world decals.
 * Only rendering. The original 3D models remain available as a failed-load fallback.
 */
import * as THREE from 'three';
import { torchHold,type TorchAppearance } from './torchAppearance';
import type { ViewportAnimState } from './viewportAnimState';
import { loadMaterialPixels } from './authoredMaterials';
import { loadLocalTexture } from './localArtLoader';

const SPRITE_URLS = {
  flail: new URL('../assets/subterraneum/props/flail-hand.png', import.meta.url).href,
  dagger: new URL('../assets/subterraneum/props/dagger-hand.png', import.meta.url).href,
  staff: new URL('../assets/subterraneum/props/staff-hand.png', import.meta.url).href,
  sling: new URL('../assets/subterraneum/props/sling-hand.png', import.meta.url).href,
  guard: new URL('../assets/subterraneum/props/shield-hand.png', import.meta.url).href,
  flameA: new URL('../assets/subterraneum/effects/flame-a.png', import.meta.url).href,
  flameB: new URL('../assets/subterraneum/effects/flame-b.png', import.meta.url).href,
  flameC: new URL('../assets/subterraneum/effects/flame-c.png', import.meta.url).href,
  web: new URL('../assets/subterraneum/effects/cobweb.png', import.meta.url).href,
} as const;

const SURFACE_URLS = {
  iron: new URL('../assets/subterraneum/props/iron-rusted.png', import.meta.url).href,
  bronze: new URL('../assets/subterraneum/props/brass-patinated.png', import.meta.url).href,
  leather: new URL('../assets/subterraneum/props/leather-worn.png', import.meta.url).href,
  parchment: new URL('../assets/subterraneum/props/parchment-aged.png', import.meta.url).href,
} as const;

export async function loadPropSurfaces() {
  const [iron, bronze, leather, parchment] = await Promise.all(
    Object.values(SURFACE_URLS).map(loadMaterialPixels)
  );
  return { iron, bronze, leather, parchment };
}

type PropSpriteName = keyof typeof SPRITE_URLS;
type SpriteTextures = Record<PropSpriteName, THREE.Texture>;

function configureSpriteTexture(tex: THREE.Texture): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Preserve the web's authored alpha strands but give them a single dusty fiber pigment.
 * Avoids chromatic edge artifacts becoming luminous colored specks in darkness.
 */
function webMonochrome(tex: THREE.Texture): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return tex;
  ctx.drawImage(tex.image as CanvasImageSource, 0, 0, 256, 256);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#bdb5a8';
  ctx.fillRect(0, 0, 256, 256);
  return configureSpriteTexture(new THREE.CanvasTexture(canvas));
}

export class AuthoredProps {
  public ready = false;
  public readonly loading:Promise<void>;
  public readonly sharedMaterials: THREE.Material[] = [];
  public readonly sharedGeometries: THREE.BufferGeometry[] = [];

  private readonly textures: THREE.Texture[] = [];
  private readonly group = new THREE.Group();
  private readonly plane = new THREE.PlaneGeometry(1, 1);
  private weapon: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private sprites: SpriteTextures | null = null;
  private flameFrames: THREE.Texture[] = [];
  private worldFireMat: THREE.SpriteMaterial | null = null;
  private webMat: THREE.MeshBasicMaterial | null = null;
  private disposed = false;
  /** Where the flame would burn in the full view of the torch, in camera space: the light keeps to it in every view. */
  readonly flameAnchor=new THREE.Vector3();
  flameHeight=0;
  /** Where the ember bed of the torch is to be drawn, and the size of its whole picture there; see HandTorch. */
  readonly drawnFlame=new THREE.Vector3(0,0,-.9);
  torchSize=1;
  torchShown=false;
  /** Set by the renderer: Havel's strike is shown by a model, and there is no shield to raise beside a two-handed weapon. */
  modelStrike=false;noShield=false;
  /** 0 to 1, eased: torch at the edge, torch put away, hand lowered in a fight on a narrow screen. */
  /** Left side of the held torch as a slope from the eye (x per unit of depth); the weapon keeps clear of it. */
  torchLeft=Infinity;
  private edge=0;private gone=0;private lowered=0;private lastTime=0;

  constructor(private readonly camera: THREE.PerspectiveCamera, onReady: () => void) {
    this.group.name = 'authored-viewmodels';
    this.camera.add(this.group);
    this.sharedGeometries.push(this.plane);
    this.loading=this.load().then(() => { if (!this.disposed && this.ready) onReady(); });
  }

  private async load(): Promise<void> {
    const results = await Promise.allSettled(
      (Object.entries(SPRITE_URLS) as [PropSpriteName,string][]).map(async ([name,url]) =>
        [name, configureSpriteTexture(await loadLocalTexture(url))] as const)
    );
    const successes = results.filter((r): r is PromiseFulfilledResult<readonly [PropSpriteName, THREE.Texture]> => r.status === 'fulfilled');
    if (this.disposed || successes.length !== results.length) {
      successes.forEach(r => r.value[1].dispose());
      if (!this.disposed) console.warn('Subterraneum authored props unavailable. Original models retained.');
      return;
    }
    const a = Object.fromEntries(successes.map(r=>r.value)) as SpriteTextures;
    this.sprites = a;
    this.textures.push(...Object.values(a));
    this.flameFrames = [a.flameA,a.flameB,a.flameA,a.flameC,a.flameB,a.flameC];

    const createOverlay = (map: THREE.Texture, order: number) => {
      const mat = new THREE.MeshBasicMaterial({
        map, transparent:true, alphaTest:0.018, depthWrite:false, depthTest:false,
        toneMapped:false, fog:false
      });
      this.sharedMaterials.push(mat);
      const m = new THREE.Mesh(this.plane, mat);
      m.renderOrder = order;
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.weapon = createOverlay(a.flail, 102);

    this.worldFireMat = new THREE.SpriteMaterial({
      map: a.flameA, transparent:true, alphaTest:0.018, depthWrite:false,
      toneMapped:false, fog:true
    });
    this.sharedMaterials.push(this.worldFireMat);
    const webTex = webMonochrome(a.web);
    if(webTex!==a.web) this.textures.push(webTex);
    this.webMat = new THREE.MeshBasicMaterial({
      map:webTex, transparent:true, opacity:0.61, alphaTest:0.018,
      depthWrite:false, side:THREE.DoubleSide, color:0xb8b1a5
    });
    this.sharedMaterials.push(this.webMat);
    this.ready = true;
  }

  /** For a view that is not one's own: no hands before it. The next `update` brings them back. */
  public hide():void{this.group.visible=false;this.torchShown=false;}

  /** Layout in the current camera frustum rather than hard-coded world X.
   * Sleeve artwork deliberately crosses the lower corners instead of floating.
   */
  public update(outdoors:boolean, appearance:TorchAppearance, timeSec:number, bobX:number,bobY:number, anim:ViewportAnimState, engaged=false, fighting=engaged, guarding=false, ambient=.22, slingReady=false):void {
    this.group.visible=!anim.realtimeView?.soul;
    const {gas}=appearance;
    const z=0.90;
    const halfH=Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*0.5)*z;
    const halfW=halfH*this.camera.aspect;
    const width=halfW*2, height=halfH*2;
    const tight=this.camera.aspect<1;
    // On a narrow combat screen keep the torch below/right of the opponent’s face.
    const view=anim.torchView??'full',dt=Math.max(0,Math.min(.1,timeSec-this.lastTime));this.lastTime=timeSec;
    const ease=(v:number,to:number)=>Math.abs(to-v)<.004?to:v+(to-v)*(1-Math.exp(-11*dt));
    this.edge=ease(this.edge,view==='edge'?1:0);this.gone=ease(this.gone,view==='hidden'?1:0);this.lowered=ease(this.lowered,fighting?1:0);
    const full=Math.min(height*0.76,width*(tight?0.79-0.19*this.lowered:0.66));
    const hold=torchHold(halfW,halfH,full,this.edge,this.gone,anim.coveredBelow),size=hold.size;
    const bx=hold.x+bobX*0.55;
    const by=hold.y-bobY*0.58;
    this.torchShown=!outdoors&&this.gone<1&&!anim.realtimeView?.soul;
    this.torchSize=size;
    this.torchLeft=this.torchShown?(bx-size*.17)/z:Infinity;
    // The ember bed of the basket: up and to the left of the hand.
    this.drawnFlame.set(bx-size*.115,by+size*.245,-z);
    // On a narrow screen in full view: nearer to the side, and high enough for the hand to show above the panel.
    if(tight){const k=(1-this.edge)*(1-this.gone);this.drawnFlame.x+=size*.17*k;this.drawnFlame.y+=Math.min(size*.34,height*(anim.panelBelow??0)*.8)*k;}
    // Lit as if the hand were still in its full place: putting the torch away must not change the room.
    this.flameAnchor.set(halfW-full*.53+bobX*.55,-halfH+full*.65-bobY*.58,-z);
    this.flameHeight=full*appearance.flameHeight;
    if (!this.ready || !this.weapon || !this.sprites) return;
    if(this.worldFireMat)this.worldFireMat.map=this.flameFrames[Math.floor(timeSec*9)%this.flameFrames.length];

    const shieldContact=anim.impact?.target!=='enemy'&&(anim.impact?.kind==='block'||anim.impact?.kind==='glance');
    const readyPose=slingReady&&!engaged&&!anim.weaponSwing;
    // The real-time view has its own models for all but the sling
    const flat=anim.realtimeView?.active&&anim.weaponSwing?.kind!=='sling';
    const sw=anim.weaponSwing??(engaged&&(guarding||shieldContact)?{kind:'guard' as const,life:.22}:readyPose?{kind:'sling' as const,life:1}:null);
    this.weapon.visible=!!sw&&!(flat&&anim.weaponSwing)&&!(this.modelStrike&&sw.kind==='dagger')&&!(this.noShield&&sw.kind==='guard');
    if(!sw||!this.weapon.visible)return;
    const p=1-Math.max(0,Math.min(1,sw.life));
    const arc=Math.sin(p*Math.PI);
    const frame=sw.kind;
    this.weapon.material.map=this.sprites[frame];
    // Weapon art participates in the same fading light, while preserving its painted palette.
    const weaponLight=Math.min(1,ambient+appearance.heat*.86);
    if(outdoors)this.weapon.material.color.setHex(0xffffff);
    else this.weapon.material.color.setRGB(weaponLight,weaponLight*(gas?1:0.91),weaponLight*(gas?1:.80));
    const weaponSize=Math.min(height*(readyPose ? .48 :frame==='guard'?0.85:0.81),width*(tight?0.92:0.66));
    const lift=frame==='guard'?Math.sin(Math.min(1,p*1.6)*Math.PI*0.5):arc;
    const shieldBounce=frame==='guard'&&shieldContact?(anim.impact?.life??0)*.05:0;
    const swingX=frame==='flail'?arc*halfW*0.48:frame==='dagger'?arc*halfW*0.24:frame==='staff'?arc*halfW*0.40:frame==='sling'?arc*halfW*.30:halfW*0.12;
    this.weapon.scale.set(weaponSize*(1+0.05*arc),weaponSize*(1+0.05*arc),1);
    this.weapon.position.set(-halfW+weaponSize*0.40+swingX,-halfH+weaponSize*0.36+lift*halfH*0.29-shieldBounce,-z);
    this.weapon.rotation.z=frame==='flail'?0.30-0.60*p:frame==='dagger'?-0.12+0.25*arc:frame==='staff'?0.12-0.75*arc:frame==='sling'?(readyPose ? .12 :0.58-1.10*p):0;
  }

  public createWorldFlame(): THREE.Sprite | null {
    if(!this.worldFireMat)return null;
    const sp=new THREE.Sprite(this.worldFireMat);
    sp.center.set(0.50,0.145); // base of artwork, anchored to the coal cup
    sp.scale.set(0.53,0.61,1);
    sp.renderOrder=2;
    if(!this.sharedGeometries.includes(sp.geometry))this.sharedGeometries.push(sp.geometry);
    return sp;
  }

  public createWeb(): THREE.Mesh | null {
    if(!this.webMat)return null;
    const web = new THREE.Mesh(this.plane,this.webMat);
    web.renderOrder=1;
    return web;
  }

  public dispose():void {
    this.disposed=true;
    this.ready=false;
    this.camera.remove(this.group);
    this.sharedMaterials.forEach(m=>m.dispose());
    this.textures.forEach(t=>t.dispose());
    // Sprite.geometry is Three.js's own shared quad, not owned by this class.
    this.plane.dispose();
  }
}
