import type { MusicScore } from './catalog';
/**
 * Single configuration point for an original/licensed score in a later release.
 * Empty on purpose: this version has no soundtrack, fanfare or reward music.
 * 
 * Add an authorized audio asset through Vite's normal URL import, then assign
 * a loop to grove, cellar, crypt or combat:
 *
 * import cellarTrack from '../../assets/subterraneum/music/cellar.ogg?url';
 * export const NOCTURNA_SCORE: MusicScore = {
 *   cellar: [{id:'cellar-theme',url:cellarTrack,gain:0.65}],
 * };
 *
 * Equal stem IDs preserve continuous playback across scene changes.
 * Multiple stems crossfade individually; beat/bar synchronized transitions
 * are intentionally not implemented before the actual score is available.
 */
export const NOCTURNA_SCORE:MusicScore={};
