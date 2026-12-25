import type { GameState } from './types';

export const GAME_STATE_VERSION = 5;
const STORAGE_KEY = 'subterraneum_expedition_v5';

export function saveExpeditionState(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.mode === 'gameover') {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    if (state.mode === 'playing' || state.mode === 'paused') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore private-mode or quota storage errors gracefully.
  }
}

export function loadExpeditionState(): GameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    if (
      !parsed ||
      parsed.stateVersion !== GAME_STATE_VERSION ||
      !parsed.floors ||
      !parsed.floors[-1] ||
      !parsed.monastery ||
      !parsed.party?.player ||
      !parsed.party?.havel ||
      !parsed.bag ||
      !Array.isArray(parsed.enemies) ||
      !Array.isArray(parsed.containers)
    ) {
      return null;
    }
    return {
      ...(parsed as GameState),
      mode: parsed.mode === 'paused' ? 'playing' : (parsed.mode ?? 'playing'),
      activeContainerId: null,
    };
  } catch {
    return null;
  }
}

export function clearExpeditionState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
