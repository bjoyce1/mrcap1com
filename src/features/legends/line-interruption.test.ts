import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Execute the actual event-handler body with its surrounding presentation dependencies.
// No game outcome or account service is replaced in production code.
const source = readFileSync(new URL('./game.ts', import.meta.url), 'utf8');
const handler = source.slice(source.indexOf('const onInspectLine='), source.indexOf('// Another scene', source.indexOf('const onInspectLine=')))
  .replace('(event:Event)', '(event)')
  .replace('(event as CustomEvent<SpinWin & {inspectionRejected?:boolean}>)', 'event')
  .replace('querySelectorAll<HTMLElement>', 'querySelectorAll');

function setup(overrides: Record<string, unknown> = {}) {
  const clear = vi.fn(), settle = vi.fn(), stopAuto = vi.fn();
  const deps = {
    busy: false, bonusRun: 0, wheelTicket: null, closeWheel: null,
    stopAuto, settleXp: settle, hits: { clear }, impacts: { clear: vi.fn() },
    bigWin: { close: vi.fn() }, sweepFinale: { close: vi.fn() },
    stage: { get: () => 'idle', set: vi.fn() },
    $: () => ({ classList: { toggle: vi.fn() } }),
    root: { querySelectorAll: () => [] },
    paylines: { show: vi.fn(), focus: vi.fn() }, userReducedMotion: false,
    audio: {}, winningArtist: () => null, activeBoard: [], musicOn: false,
    soundtrack: {}, history: [], ...overrides,
  };
  const inspect = new Function(...Object.keys(deps), `${handler}; return onInspectLine;`)(...Object.values(deps));
  return { inspect: () => inspect({ detail: { cells: ['0:1'], type: 'line' } }), clear, settle, stopAuto };
}

afterEach(() => vi.useRealTimers());
describe('Winning Lines interruption', () => {
  it('lands confirmed XP before cancelling an ordinary win show, without another spin', () => {
    let displayed = 100;
    const order: string[] = [];
    const test = setup({
      settleXp: () => { displayed = 350; order.push('xp'); },
      hits: { clear: () => order.push('clear') },
    });
    test.inspect();
    expect(displayed).toBe(350);
    expect(order).toEqual(['xp', 'clear']);
  });
  it('preserves the reserved wheel continuation until it opens and releases the spin lock', () => {
    vi.useFakeTimers();
    let reserved = true, opened = false;
    const timer = setTimeout(() => { opened = true; reserved = false; }, 1450);
    const test = setup({ wheelTicket: { spinId: 'confirmed' }, hits: { clear: () => clearTimeout(timer) } });
    test.inspect();
    expect(test.stopAuto).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1450);
    expect(opened).toBe(true);
    expect(reserved).toBe(false);
  });
  it('does not interrupt an already open wheel', () => {
    const test = setup({ closeWheel: () => {} });
    test.inspect();
    expect(test.clear).not.toHaveBeenCalled();
    expect(test.settle).not.toHaveBeenCalled();
  });
});