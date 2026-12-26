import type { LinkedLaunch } from './expeditionResult';
import { ITEM_IDS } from './itemCatalog';
import { MERCENARY_NAMES, type MercenaryId } from './mercenary';
import { listExpeditionResults } from './saveState';

/** Link to Scriptorium, see docs/scriptorium-receiver.md. Active only inside a frame. */
const REPEAT_MS = 2000;
const SCRIPTORIUM_ORIGIN = /^(https:\/\/(www\.)?myscriptorium\.cz|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
export function trustedScriptoriumOrigin(referrer:string):string|null {
  try {
    const url=new URL(referrer);
    return !url.username&&!url.password&&SCRIPTORIUM_ORIGIN.test(url.origin)?url.origin:null;
  } catch { return null; }
}
const TOOLS = ['iron_pickaxe', 'stone_pickaxe', 'worn_iron_pickaxe'] as const;

export interface LinkedExpedition {
  seed: number;
  mercenary: MercenaryId;
  launch: LinkedLaunch;
}

/** ?expedition=<ticket>&seed=<number>&mercenary=<hanus|marik>[&tools=iron_pickaxe,...][&metallurgia=1]
 * [&torches=<0-3>&bread=<0-2>][&found=pavise,...][&gear=pavise,...] */
export function parseLinkedExpedition(search: string): LinkedExpedition | null {
  const params = new URLSearchParams(search);
  const ticketId = params.get('expedition') ?? '';
  const seed = Number(params.get('seed'));
  const mercenary = params.get('mercenary') ?? '';
  if (!/^[a-z0-9-]{6,40}$/.test(ticketId) || !Number.isInteger(seed) || seed < 1 || seed > 0xffffffff) return null;
  if (!Object.hasOwn(MERCENARY_NAMES, mercenary)) return null;
  const carried = (params.get('tools') ?? '').split(',');
  const tools: LinkedLaunch['tools'] = {};
  for (const id of TOOLS) if (carried.includes(id)) tools[id] = 1;
  const count = (name: string, max: number) => Math.max(0, Math.min(max, Math.floor(Number(params.get(name))) || 0));
  const supplies = params.has('torches') ? { torch_resin: count('torches', 3), bread: count('bread', 2) } : undefined;
  const items = (name: string) => {
    const sent = (params.get(name) ?? '').split(',');
    return ITEM_IDS.filter((id) => sent.includes(id));
  };
  return {
    seed,
    mercenary: mercenary as MercenaryId,
    launch: { ticketId, companionId: mercenary, metallurgiaRara: params.get('metallurgia') === '1', tools, supplies, found: items('found'), gear: items('gear') },
  };
}

export function readLinkedExpedition(): LinkedExpedition | null {
  if (typeof window === 'undefined' || window.parent === window) return null;
  return parseLinkedExpedition(window.location.search);
}

/** Offers the archived result of this ticket to the page around the frame until Scriptorium confirms it.
 * -> { type: 'subterraneum:result', result }   <- { type: 'subterraneum:ack', expeditionId } */
export function startResultHandover(ticketId: string): () => void {
  if (typeof window==='undefined'||typeof document==='undefined'||window.parent===window) return ()=>{};
  const targetOrigin=trustedScriptoriumOrigin(document.referrer);
  if(!targetOrigin)return ()=>{}; // no wildcard or fallback on missing/unknown referrer
  let confirmed = false;
  const offer = () => {
    const result = confirmed ? undefined : listExpeditionResults().find((r) => r.expeditionId === ticketId);
    if (result) window.parent.postMessage({ type: 'subterraneum:result', result }, targetOrigin);
  };
  const onMessage = (e: MessageEvent) => {
    if (e.source !== window.parent || e.origin!==targetOrigin) return;
    if (e.data?.type === 'subterraneum:ack' && e.data.expeditionId === ticketId) confirmed = true;
  };
  window.addEventListener('message', onMessage);
  const timer = window.setInterval(offer, REPEAT_MS);
  return () => {
    window.removeEventListener('message', onMessage);
    window.clearInterval(timer);
  };
}
