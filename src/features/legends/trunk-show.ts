// 713 Bonus "Pop the Trunk": one place that opens the scene for both the real game and the preview button.
// Presentation only. It reads a finished outcome and never changes XP, spins, collections or server state.
import { useAudioAnalyzerStore } from '@/stores/audioAnalyzerStore';
import { mountTrunk } from './pop-trunk';
export { preloadTrunk } from './pop-trunk';

/** The confirmed 713 bonus win (three or more 713 symbols), if this outcome has one. */
export function trunkBonus<T extends { type: string; count?: number; xp: number }>(wins: readonly T[]): T | undefined {
  return wins.find(w => w.type === 'bonus' && (w.count ?? 0) >= 3);
}
export const trunkOpen = () => !!document.querySelector('.pt-show');

/** Opens the scene as a modal over the page, which blocks the reels, spin button and keys underneath. The game's
 *  win music is turned down while it is open and restored when it closes. Returns an idempotent cleanup that does
 *  not call onDone; onDone fires only when the player finishes, skips or presses Escape. */
export function openTrunk(root: HTMLElement, opts: { preview: boolean; reduced: boolean; bonusXP: number; onDone: () => void }): () => void {
  if (trunkOpen()) return () => {};
  // Sound follows the game's own sound switch. With sound off the scene gets no audio context and stays silent.
  const soundOn = () => root.querySelector('[data-lg="sound"]')?.getAttribute('aria-pressed') === 'true';
  let ducked = true;
  const duck = (on: boolean) => root.dispatchEvent(new CustomEvent('lg-music-duck', { detail: on }));
  const restore = () => { if (ducked) { ducked = false; duck(false); } };
  duck(true);
  let close: () => void = () => {};
  try {
    close = mountTrunk(document.body, {
      preview: opts.preview, reduced: opts.reduced, bonusXP: opts.bonusXP,
      context: () => { try { return soundOn() ? useAudioAnalyzerStore.getState().getContext() : null; } catch { return null; } },
      onDone: () => { restore(); opts.onDone(); },
    });
  } catch (error) {
    // A scene that cannot open must never hold up the game.
    console.error('713 trunk scene could not open', error);
    document.querySelectorAll('.pt-show').forEach(el => el.remove());
    restore(); opts.onDone();
  }
  return () => { close(); restore(); };
}
