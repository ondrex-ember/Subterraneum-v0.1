/** The word that lets the party set out from the desk. Only its digest is kept here. It keeps an
 * ordinary player out; the game runs in the browser, so it is no lock against someone who reads the code. */
const DIGEST='86b0c5ef42defa368a4816754eb7558a201fb73275f75a693089967acb0e224c';
const SALT='subterra-cella:';

/** False also where the browser offers no hashing (an address without https). */
export const canCheckWord=()=>!!globalThis.crypto?.subtle;
export async function deskWordFits(word:string):Promise<boolean>{
  if(!canCheckWord())return false;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(SALT+word.trim().toLowerCase()));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===DIGEST;
}
