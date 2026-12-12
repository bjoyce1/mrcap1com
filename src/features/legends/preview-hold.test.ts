// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdScroll } from './preview-hold';

describe('preview scroll hold', () => {
  let y = 0, hold: ReturnType<typeof holdScroll>;
  const jump = (to: number) => { y = to; window.dispatchEvent(new Event('scroll')); };
  beforeEach(() => {
    y = 0;
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1102 });
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 6310 });
    window.scrollTo = vi.fn((o: ScrollToOptions) => { y = o.top ?? 0; }) as unknown as typeof window.scrollTo;
    hold = holdScroll();
  });
  afterEach(() => hold.destroy());

  it('puts the board back when the page is moved by something other than the player', () => {
    y = 739; hold.at(739, false);
    jump(0);
    expect(y).toBe(739);
    expect(hold.holding).toBe(true);
  });
  it('lets the opening glide finish, then holds', () => {
    hold.at(739, true);
    jump(300); expect(y).toBe(300);
    jump(739); jump(0);
    expect(y).toBe(739);
  });
  it('never fights a player who scrolls by hand', () => {
    y = 739; hold.at(739, false);
    window.dispatchEvent(new Event('wheel'));
    jump(200);
    expect(y).toBe(200);
    expect(hold.holding).toBe(false);
  });
  it('stops holding once the preview releases it', () => {
    y = 739; hold.at(739, false); hold.release();
    jump(0);
    expect(y).toBe(0);
  });
});
