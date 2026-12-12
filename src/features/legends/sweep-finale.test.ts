// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { SweepFinale } from './sweep-finale';
import type { SynthSound } from './motion';

const quiet = new Proxy({}, { get: () => () => {} }) as unknown as SynthSound;

describe('Legend Sweep payoff', () => {
  it('shows exactly the decided XP once, and leaves nothing behind when closed', async () => {
    const board = document.createElement('div');
    board.innerHTML = '<div class="reels"><div class="symbol-tile" data-cell="0:1"></div></div>';
    document.body.append(board);
    const finale = new SweepFinale(quiet);
    let closed = false;
    const shown = finale.play(board, { cells: ['0:1'], name: 'K-Rino', xp: 26750, note: 'Preview only', reducedMotion: true }).then(() => { closed = true; });
    expect(finale.open).toBe(true);
    expect(board.querySelectorAll('.sf-amount')).toHaveLength(1);
    expect(board.querySelector('.sf-amount')?.textContent).toBe('26,750');
    expect(board.querySelector('.sf-name')?.textContent).toBe('K-Rino');
    expect(board.querySelector('.sf-kicker')?.textContent).toBe('LEGEND SWEEP');
    finale.close();
    await shown;
    expect(closed).toBe(true);
    expect(finale.open).toBe(false);
    expect(board.querySelectorAll('.sf-away,.sf-spent,.sf-medal')).toHaveLength(0);
  });

  it('replaces an earlier reveal instead of stacking a second count', () => {
    const board = document.createElement('div');
    const finale = new SweepFinale(quiet);
    void finale.play(board, { cells: [], name: 'A', xp: 1000, note: '', reducedMotion: true });
    void finale.play(board, { cells: [], name: 'B', xp: 2000, note: '', reducedMotion: true });
    expect(board.querySelectorAll('.sf-layer:not(.is-closing)')).toHaveLength(1);
    expect(board.querySelector('.sf-layer:not(.is-closing) .sf-amount')?.textContent).toBe('2,000');
    finale.destroy();
  });
});
