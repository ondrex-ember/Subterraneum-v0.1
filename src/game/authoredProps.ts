/** Art Pass 02: authored viewmodel sprites, fire frames, and in-world decals.
 * Only rendering. The original 3D models remain available as a failed-load fallback.
 */
import * as THREE from 'three';
import { torchFlicker,torchHold,type TorchAppearance } from './torchAppearance';
import type { ViewportAnimState } from './viewportAnimState';
import { loadMaterialPixels } from './authoredMaterials';
import { loadLocalTexture } from './localArtLoader';

const SPRITE_URLS = {
  torch: new URL('../assets/subterraneum/props/torch-hand.png', import.meta.url).href,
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
  private torchBody: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private fire: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private weapon: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private sprites: SpriteTextures | null = null;
  private flameFrames: THREE.Texture[] = [];
  private worldFireMat: THREE.SpriteMaterial | null = null;
  private webMat: THREE.MeshBasicMaterial | null = null;
  private disposed = false;
  private readonly gasTint={value:0};
  private readonly fuelTint={value:1};
  private readonly handHeat={value:0};
  private readonly handAmbient={value:.22};
  private readonly handColor={value:new THREE.Color(0xffbb70)};
  /** Camera-local origin of the drawn ember bed, shared with the light and sparks. */
  readonly flameAnchor=new THREE.Vector3();
  flameHeight=0;
  /** Where the flame is really drawn, for the sparks; the light keeps to flameAnchor in every view of the torch. */
  readonly drawnFlame=new THREE.Vector3();
  drawnFlameHeight=0;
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
    this.fire = createOverlay(a.flameA, 100);
    // Recolor only the existing hand-held flame in gas. Its alpha silhouette and
    // animation frames are retained; world sconce candles remain warm.
    this.fire.material.onBeforeCompile=(shader)=>{
      shader.uniforms.ap05Gas=this.gasTint;shader.uniforms.luxFuel=this.fuelTint;
      shader.fragmentShader='uniform float ap05Gas; uniform float luxFuel;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float energy=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
        vec3 blueFlame=vec3(energy*energy*.86,energy*.79+energy*energy*.16,energy);
        vec3 dying=diffuseColor.rgb*mix(vec3(1.0,.38,.21),vec3(1.0),smoothstep(.015,.38,luxFuel));
        diffuseColor.rgb=mix(dying,blueFlame,ap05Gas);`);
    };
    this.fire.material.customProgramCacheKey=()=> 'lux-hand-flame-v1';
    this.torchBody = createOverlay(a.torch, 101);
    this.torchBody.material.onBeforeCompile=shader=>{
      shader.uniforms.luxHandHeat=this.handHeat;shader.uniforms.luxHandAmbient=this.handAmbient;shader.uniforms.luxHandColor=this.handColor;
      shader.fragmentShader='uniform float luxHandHeat; uniform float luxHandAmbient; uniform vec3 luxHandColor;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 fromBasket=(vMapUv-vec2(.375,.76))*vec2(1.75,1.25);
        float nearBasket=1.0/(1.0+9.0*dot(fromBasket,fromBasket));
        float warmth=luxHandHeat*(.38+.96*nearBasket);
        // Keep the existing painted texture. Its fire-facing iron, leather and
        // fingers are warmed by the real flame, not uniformly tinted white.
        diffuseColor.rgb*=vec3(luxHandAmbient*.87,luxHandAmbient*.94,luxHandAmbient)+luxHandColor*warmth;
      `);
    };
    this.torchBody.material.customProgramCacheKey=()=> 'lux-hand-shading-v1';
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

  /** Layout in the current camera frustum rather than hard-coded world X.
   * Sleeve artwork deliberately crosses the lower corners instead of floating.
   */
  public update(outdoors:boolean, appearance:TorchAppearance, timeSec:number, bobX:number,bobY:number, anim:ViewportAnimState, engaged=false, fighting=engaged, guarding=false, ambient=.22, slingReady=false):void {
    this.group.visible=!anim.realtimeView?.soul;
    if (!this.ready || !this.torchBody || !this.fire || !this.weapon || !this.sprites) return;
    const {fuel,gas}=appearance, motion=torchFlicker(appearance,timeSec);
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
    this.torchBody.visible=!outdoors&&this.gone<1;
    this.fire.visible=!outdoors&&fuel>0&&this.gone<1;
    this.gasTint.value=gas?1:0;
    this.fuelTint.value=fuel;this.handHeat.value=appearance.heat*motion.intensity;
    this.handAmbient.value=ambient;this.handColor.value.setHex(appearance.color);
    this.torchBody.material.color.setHex(0xffffff);
    this.torchBody.scale.set(size,size,1);
    this.torchBody.position.set(bx,by,-z);
    this.torchLeft=this.torchBody.visible?(bx-size*.17)/z:Infinity;
    // In the authored torch cell the cage's ember bed is near pixel (145, 105).
    // Anchor the flame base there. The flame plane is painted behind the cage.
    const flameW=size*appearance.flameWidth*motion.width;
    const flameH=size*appearance.flameHeight*motion.height;
    this.drawnFlame.set(bx-size*.115,by+size*.245,-z);
    this.drawnFlameHeight=flameH;
    // Lit as if the hand were still in its full place: putting the torch away must not change the room.
    this.flameAnchor.set(halfW-full*.53+bobX*.55,-halfH+full*.65-bobY*.58,-z);
    this.flameHeight=full*appearance.flameHeight*motion.height;
    this.fire.scale.set(Math.max(.001,flameW),Math.max(.001,flameH),1);
    this.fire.position.set(this.drawnFlame.x+motion.x*flameH*.5,this.drawnFlame.y+flameH*.355,-z);
    this.fire.rotation.z=motion.x*2.6;
    const idx=Math.floor(timeSec*(8+3*fuel))%this.flameFrames.length;
    this.fire.material.map=this.flameFrames[idx];
    if(this.worldFireMat)this.worldFireMat.map=this.flameFrames[Math.floor(timeSec*9)%this.flameFrames.length];

    const shieldContact=anim.impact?.target!=='enemy'&&(anim.impact?.kind==='block'||anim.impact?.kind==='glance');
    const readyPose=slingReady&&!engaged&&!anim.weaponSwing;
    const sw=anim.weaponSwing??(engaged&&(guarding||shieldContact)?{kind:'guard' as const,life:.22}:readyPose?{kind:'sling' as const,life:1}:null);
    this.weapon.visible=!!sw;
    if(!sw)return;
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
