import { buildExpeditionResult, type ExpeditionResult } from './expeditionResult';
import type { GameState } from './types';

export const GAME_STATE_VERSION = 6;
const STORAGE_KEY = 'subterraneum_expedition_v6';
const RESULT_KEY = 'subterraneum_result_v1';

export function saveExpeditionState(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.mode === 'gameover') {
      // The result first: if it cannot be written, the expedition itself stays saved
      window.localStorage.setItem(RESULT_KEY, JSON.stringify(buildExpeditionResult(state)));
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

/** The last finished expedition, kept until Scriptorium confirms it. */
export function loadPendingResult(): ExpeditionResult | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(window.localStorage.getItem(RESULT_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function clearPendingResult(expeditionId: string): void {
  if (loadPendingResult()?.expeditionId === expeditionId) window.localStorage.removeItem(RESULT_KEY);
}
