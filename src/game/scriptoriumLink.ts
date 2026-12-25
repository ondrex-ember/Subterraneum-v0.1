import { clearPendingResult, loadPendingResult } from './saveState';

const REPEAT_MS = 2000;
const SCRIPTORIUM_ORIGIN = /^(https:\/\/(www\.)?myscriptorium\.cz|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

/** Offers the last result to the page around the frame until Scriptorium confirms it.
 * On its own page the dungeon sends nothing.
 * -> { type: 'subterraneum:result', result }   <- { type: 'subterraneum:ack', expeditionId } */
export function startResultHandover(): () => void {
  if (window.parent === window) return () => {};
  const offer = () => {
    const result = loadPendingResult();
    if (result) window.parent.postMessage({ type: 'subterraneum:result', result }, '*');
  };
  const onMessage = (e: MessageEvent) => {
    if (e.source !== window.parent || !SCRIPTORIUM_ORIGIN.test(e.origin)) return;
    if (e.data?.type === 'subterraneum:ack') clearPendingResult(e.data.expeditionId);
  };
  window.addEventListener('message', onMessage);
  const timer = window.setInterval(offer, REPEAT_MS);
  return () => {
    window.removeEventListener('message', onMessage);
    window.clearInterval(timer);
  };
}
