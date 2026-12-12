// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SweepFinale, SWEEP_TIMING, amountSize } from './sweep-finale';
import type { SynthSound } from './motion';

const quiet = new Proxy({}, { get: () => () => {} }) as unknown as SynthSound;
const stages = () => [...document.querySelectorAll<HTMLElement>('.sf-stage:not(.is-closing)')];
const makeBoard = () => {
  const board = document.createElement('div');
  board.innerHTML = '<div class="reels"><div class="symbol-tile" data-cell="0:1"></div></div>';
  document.body.append(board);
  return board;
};
const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('Legend Sweep jackpot', () => {
  it('shows exactly the decided XP once on a full-viewport stage outside the board, and leaves nothing behind', async () => {
    const board = makeBoard(), finale = new SweepFinale(quiet);
    let closed = false;
    const shown = finale.play(board, { cells: ['0:1'], name: 'K-Rino', xp: 26750, note: 'Preview only · No XP credited', reducedMotion: true }).then(() => { closed = true; });
    expect(finale.open).toBe(true);
    const [stage] = stages();
    expect(stage.parentElement).toBe(document.body);
    expect(board.querySelector('.sf-stage,.sf-plaque,.sf-layer')).toBeNull();
    expect(stage.querySelectorAll('.sf-amount')).toHaveLength(1);
    expect(stage.querySelector('.sf-amount')?.textContent).toBe('26,750');
    expect(stage.querySelector('.sf-name')?.textContent).toBe('K-Rino');
    expect(stage.querySelector('.sf-title')?.textContent?.replace(/\s+/g, ' ')).toContain('JACKPOT');
    expect([...stage.querySelectorAll('.sf-face')].map((el) => el.textContent)).toEqual(['LEGEND', 'SWEEP', 'JACKPOT']);
    expect(stage.querySelector('.sf-note')?.textContent).toBe('Preview only · No XP credited');
    expect(stage.classList.contains('is-still')).toBe(true);
    finale.close();
    await shown;
    expect(closed).toBe(true);
    expect(finale.open).toBe(false);
    expect(stages()).toHaveLength(0);
    expect(document.querySelectorAll('.sf-away,.sf-spent,.sf-medal')).toHaveLength(0);
  });

  it('replaces an earlier reveal instead of stacking a second count', () => {
    const board = makeBoard(), finale = new SweepFinale(quiet);
    void finale.play(board, { cells: [], name: 'A', xp: 1000, note: '', reducedMotion: true });
    void finale.play(board, { cells: [], name: 'B', xp: 2000, note: '', reducedMotion: true });
    expect(stages()).toHaveLength(1);
    expect(stages()[0].querySelector('.sf-amount')?.textContent).toBe('2,000');
    finale.destroy();
    expect(stages()).toHaveLength(0);
  });

  it('first skip completes the count, the second returns to the reels, and the amount never changes', async () => {
    vi.useFakeTimers();
    const board = makeBoard(), finale = new SweepFinale(quiet);
    let closed = false;
    void finale.play(board, { cells: ['0:1'], name: 'K-Rino', xp: 26750, note: 'Preview only', reducedMotion: false }).then(() => { closed = true; });
    const [stage] = stages(), amount = stage.querySelector('.sf-amount')!, button = stage.querySelector<HTMLButtonElement>('.sf-skip')!;
    expect(button.textContent).toBe('Skip');
    expect(amount.textContent).toBe('0');
    press('Enter');
    expect(amount.textContent).toBe('26,750');
    expect(stage.classList.contains('is-final')).toBe(true);
    expect(button.textContent).toBe('Continue');
    expect(closed).toBe(false);
    button.click();
    vi.advanceTimersByTime(SWEEP_TIMING.exit + 20);
    await Promise.resolve();
    expect(closed).toBe(true);
    expect(amount.textContent).toBe('26,750');
    expect(stages()).toHaveLength(0);
    expect(document.querySelectorAll('.sf-away,.sf-spent')).toHaveLength(0);
  });

  it('keeps clicks and keys away from the game underneath and gives focus back', () => {
    const board = makeBoard(), spin = document.createElement('button'), finale = new SweepFinale(quiet);
    let reached = 0;
    board.addEventListener('click', () => reached++); spin.addEventListener('click', () => reached++);
    document.addEventListener('keydown', () => reached++);
    document.body.append(spin); spin.focus();
    void finale.play(board, { cells: ['0:1'], name: 'K-Rino', xp: 26750, note: '', reducedMotion: true });
    const [stage] = stages();
    expect(stage.contains(board)).toBe(false);
    expect(document.activeElement).toBe(stage.querySelector('.sf-skip'));
    press('Tab'); press('ArrowDown');
    expect(reached).toBe(0);
    expect(finale.open).toBe(true);
    press('Escape');
    expect(reached).toBe(0);
    expect(finale.open).toBe(false);
    expect(document.activeElement).toBe(spin);
  });

  it('sizes the amount so every digit of a long total fits', () => {
    expect(amountSize('26,750', 13, 62)).toBe(13);
    expect(amountSize('1,250,000', 13, 62)).toBeLessThan(13);
    expect(amountSize('1,250,000', 13, 62) * 9 * .64).toBeLessThanOrEqual(62.001);
  });
});
