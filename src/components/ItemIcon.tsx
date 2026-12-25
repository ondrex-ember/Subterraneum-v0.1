import React from 'react';
import { Flame, KeyRound, Coins, Gem, Scroll, Shield, Sword, BookOpen, Pencil, Wind, HeartPulse, Gavel } from 'lucide-react';

const assets = {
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
  chronicle: new URL('../assets/subterraneum/interface/chronicle.png', import.meta.url).href,
} as const;

export type ItemIconName = keyof typeof assets;
const fallbacks = {torch:Flame,chalk:Pencil,coin:Coins,key:KeyRound,antimony:Gem,folio:Scroll,flail:Gavel,shield:Shield,dagger:Sword,smoke:Wind,bandage:HeartPulse,chronicle:BookOpen};

export function ItemIcon({name,className=''}:{name:ItemIconName;className?:string}) {
  const [failed,setFailed]=React.useState(false);
  const Fallback=fallbacks[name];
  return <span aria-hidden="true" className={'ap05-icon '+className}>
    {failed ? <Fallback/> : <img alt="" src={assets[name]} draggable={false} onError={()=>setFailed(true)}/>}
  </span>;
}
