import React from 'react';
import { Flame, KeyRound, Coins, Gem, Scroll, Shield, Sword, BookOpen, Pencil, Wind, HeartPulse, Gavel, Package, Pickaxe, FlaskConical } from 'lucide-react';

const assets = {
  spider_web: new URL('../assets/subterraneum/interface/spider-web.png',import.meta.url).href,
  spider_thread: new URL('../assets/subterraneum/interface/spider-thread.png',import.meta.url).href,
  animal_hide: new URL('../assets/subterraneum/interface/animal-hide.png',import.meta.url).href,
  sling: new URL('../assets/subterraneum/interface/sling.png',import.meta.url).href,
  cave_mushroom:new URL('../assets/subterraneum/interface/cave-mushroom.png',import.meta.url).href,
  cooked_mushrooms:new URL('../assets/subterraneum/interface/cooked-mushrooms.png',import.meta.url).href,
  raw_meat: new URL('../assets/subterraneum/interface/raw-meat.png', import.meta.url).href,
  cooked_meat: new URL('../assets/subterraneum/interface/cooked-meat.png', import.meta.url).href,
  cave_bone: new URL('../assets/subterraneum/interface/cave-bone.png', import.meta.url).href,
  cave_stone: new URL('../assets/subterraneum/interface/cave-stone.png', import.meta.url).href,
  torch_simple: new URL('../assets/subterraneum/interface/torch-simple.png', import.meta.url).href,
  torch_tallow: new URL('../assets/subterraneum/interface/torch-tallow.png', import.meta.url).href,
  torch_ember: new URL('../assets/subterraneum/interface/torch-ember.png', import.meta.url).href,
  flint_steel: new URL('../assets/subterraneum/interface/flint-steel.png', import.meta.url).href,

  cave_root: new URL('../assets/subterraneum/interface/cave-root.png', import.meta.url).href,
  wooden_stick: new URL('../assets/subterraneum/interface/wooden-stick.png', import.meta.url).href,
  dry_moss: new URL('../assets/subterraneum/interface/dry-moss.png', import.meta.url).href,
  firewood: new URL('../assets/subterraneum/interface/firewood.png', import.meta.url).href,
  tinder: new URL('../assets/subterraneum/interface/tinder.png', import.meta.url).href,
  pine_resin: new URL('../assets/subterraneum/interface/pine-resin.png', import.meta.url).href,
  animal_fat: new URL('../assets/subterraneum/interface/animal-fat.png', import.meta.url).href,
  tallow: new URL('../assets/subterraneum/interface/tallow.png', import.meta.url).href,
  ember_coal: new URL('../assets/subterraneum/interface/ember-coal.png', import.meta.url).href,
  charred_wood: new URL('../assets/subterraneum/interface/charred-wood.png', import.meta.url).href,
  torch: new URL('../assets/subterraneum/interface/torch.png', import.meta.url).href,
  chalk: new URL('../assets/subterraneum/interface/chalk.png', import.meta.url).href,
  coin: new URL('../assets/subterraneum/interface/coin.png', import.meta.url).href,
  key: new URL('../assets/subterraneum/interface/key.png', import.meta.url).href,
  antimony: new URL('../assets/subterraneum/interface/antimony.png', import.meta.url).href,
  folio: new URL('../assets/subterraneum/interface/folio.png', import.meta.url).href,
  flail: new URL('../assets/subterraneum/interface/flail.png', import.meta.url).href,
  shield: new URL('../assets/subterraneum/interface/shield.png', import.meta.url).href,
  dagger: new URL('../assets/subterraneum/interface/dagger.png', import.meta.url).href,
  smoke: new URL('../assets/subterraneum/interface/smoke.png', import.meta.url).href,
  bandage: new URL('../assets/subterraneum/interface/bandage.png', import.meta.url).href,
  tonic: new URL('../assets/subterraneum/interface/tonic.png', import.meta.url).href,
  chronicle: new URL('../assets/subterraneum/interface/chronicle.png', import.meta.url).href,
  staff: new URL('../assets/subterraneum/interface/staff.png', import.meta.url).href,
  sword: new URL('../assets/subterraneum/interface/sword.png', import.meta.url).href,
  axe: new URL('../assets/subterraneum/weapons/axe.png', import.meta.url).href,
  halberd: new URL('../assets/subterraneum/weapons/halberd.png', import.meta.url).href,
  pavise: new URL('../assets/subterraneum/interface/pavise.png', import.meta.url).href,
  habit: new URL('../assets/subterraneum/interface/habit.png', import.meta.url).href,
  gambeson: new URL('../assets/subterraneum/interface/gambeson.png', import.meta.url).href,
  mail: new URL('../assets/subterraneum/interface/mail.png', import.meta.url).href,
  scapular: new URL('../assets/subterraneum/interface/scapular.png', import.meta.url).href,
  ring: new URL('../assets/subterraneum/interface/ring.png', import.meta.url).href,
  lockpick: new URL('../assets/subterraneum/interface/lockpick.png', import.meta.url).href,
  bread: new URL('../assets/subterraneum/interface/bread.png', import.meta.url).href,
  pickaxe: '',
  kettle: new URL('../assets/subterraneum/interface/kettle.png', import.meta.url).href,
  bag: new URL('../assets/subterraneum/interface/bag.png', import.meta.url).href,
} as const;

export type ItemIconName = keyof typeof assets;
const fallbacks: Partial<Record<ItemIconName, typeof Flame>> = {torch:Flame,chalk:Pencil,coin:Coins,key:KeyRound,antimony:Gem,folio:Scroll,flail:Gavel,shield:Shield,dagger:Sword,smoke:Wind,bandage:HeartPulse,tonic:FlaskConical,chronicle:BookOpen};

export function ItemIcon({name,className=''}:{name:ItemIconName;className?:string}) {
  const [failed,setFailed]=React.useState(false);
  const Fallback=name==='pickaxe'?Pickaxe:fallbacks[name]??Package;
  return <span aria-hidden="true" className={'ap05-icon '+className}>
    {failed||name==='pickaxe' ? <Fallback/> : <img alt="" src={assets[name]} draggable={false} onError={()=>setFailed(true)}/>}
  </span>;
}
