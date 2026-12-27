import { LIFE_STATS, type LinkedBody, type LinkedLaunch } from './expeditionResult';
import { ITEM_IDS } from './itemCatalog';
import { CAT_COATS, CAT_MOODS, GIFT_IDS, LORE, SCROLL_IDS, validCatMemory } from './catBond';
import { staysBelow, storeRefuses, type Stock } from './stores';
import { MERCENARY_NAMES, type MercenaryId } from './mercenary';
import { listExpeditionResults } from './saveState';
import { readLinkedGarden, type GardenAction, type WinterGarden } from './winterGarden';

/** Link to Scriptorium, see docs/scriptorium-receiver.md. Active only inside a frame. */
const REPEAT_MS = 2000;
const GARDEN_MS = 5000;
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
 * [&torches=<0-3>&bread=<0-2>][&found=pavise,...][&gear=pavise,...][&scribe=scapular,...]
 * [&player=<hp>,<ac>,<level>,<xp to the next step>&man=<the same>,<sil>,<obr>][&life=duv,...]
 * [&catname=<name>&coat=<coat>[&cat=<bond>,<level>,<mood>,<0|1 cared for today>&scrolls=<ids>&lore=<ids>&gifts=<ids>]][&chest=<places>&stored=<item>.<n>,...] */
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
  const body = (name: string, stats: boolean): LinkedBody | null => {
    const n = (params.get(name) ?? '').split(',').map(Number);
    if (n.length !== (stats ? 6 : 4) || !n.every(Number.isInteger)) return null;
    const within = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
    return {
      hp: within(n[0], 10, 90), ac: within(n[1], 8, 20), level: within(n[2], 1, 3) as 1 | 2 | 3, next: within(n[3], 1, 99999),
      ...(stats && { sil: within(n[4], -1, 6), obr: within(n[5], -1, 6) }),
    };
  };
  const raised = (params.get('life') ?? '').split(',');
  const player = body('player', false), havel = body('man', true);
  const list = (name: string) => (params.get(name) ?? '').split(',');
  const name = (params.get('catname') ?? '').trim().slice(0, 40), coat = CAT_COATS.find((c) => c === params.get('coat')) ?? 'black';
  const [bond, level, mood, care] = list('cat');
  const memory = { bond: Number(bond || NaN), level: Number(level), scrolls: SCROLL_IDS.filter((id) => list('scrolls').includes(id)), lore: Object.values(LORE).map((l) => l.id).filter((id) => list('lore').includes(id)), gifts: GIFT_IDS.filter((id) => list('gifts').includes(id)) };
  const cat = name ? { name, coat, ...(validCatMemory(memory) && { bond: { ...memory, mood: CAT_MOODS.find((m) => m === mood) ?? 'mystic', care: care === '1' } }) } : undefined;
  const stored: Stock = {};
  for (const entry of list('stored')) {
    const [id, n] = entry.split('.'), item = ITEM_IDS.find((i) => i === id);
    if (item && staysBelow(item) && !storeRefuses('chest', item) && Number.isInteger(Number(n)) && Number(n) > 0) stored[item] = Math.min(999, Number(n));
  }
  const chest = params.has('chest') ? { places: count('chest', 48), items: stored } : undefined;
  return {
    seed,
    mercenary: mercenary as MercenaryId,
    launch: { ticketId, companionId: mercenary, metallurgiaRara: params.get('metallurgia') === '1', tools, supplies, found: items('found'), gear: items('gear'), scribe: items('scribe'), bodies: player && havel ? { player, havel } : undefined, life: LIFE_STATS.filter((id) => raised.includes(id)), cat, chest },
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

/** The troughs of the Winter Garden belong to Scriptorium. Asks for them until it answers, then keeps them fresh;
 * `send` passes on what the player did, and the answer shows how it turned out.
 * -> { type: 'subterraneum:garden', expeditionId, action? }   <- { type: 'subterraneum:garden', expeditionId, garden, text } */
export function startGardenLink(ticketId: string, onGarden: (garden: WinterGarden, text: string) => void): { send: (action: GardenAction & { trough?: number }) => void; stop: () => void } {
  const none = { send: () => {}, stop: () => {} };
  if (typeof window === 'undefined' || typeof document === 'undefined' || window.parent === window) return none;
  const targetOrigin = trustedScriptoriumOrigin(document.referrer);
  if (!targetOrigin) return none;
  const post = (action?: object) => window.parent.postMessage({ type: 'subterraneum:garden', expeditionId: ticketId, action }, targetOrigin);
  const onMessage = (e: MessageEvent) => {
    if (e.source !== window.parent || e.origin !== targetOrigin || e.data?.type !== 'subterraneum:garden' || e.data.expeditionId !== ticketId) return;
    const garden = readLinkedGarden(e.data.garden);
    if (garden) onGarden(garden, typeof e.data.text === 'string' ? e.data.text.slice(0, 300) : '');
  };
  window.addEventListener('message', onMessage);
  post();
  const timer = window.setInterval(post, GARDEN_MS);
  return { send: post, stop: () => { window.removeEventListener('message', onMessage); window.clearInterval(timer); } };
}
