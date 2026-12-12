// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { ALL_SYMBOL_MAP, SYMBOL_MAP } from './config';
import { makeTile, symbolUrl, tileUnderlay } from './motion';
import { TILE_THUMBS } from './tile-thumbs';

describe('first-paint tile underlays', () => {
  it('has a tiny copy of every symbol, made from the artwork that symbol shows now', () => {
    for (const id of new Set([...Object.keys(ALL_SYMBOL_MAP), ...Object.keys(SYMBOL_MAP)])) {
      expect(TILE_THUMBS[id]?.[0], id).toBe(symbolUrl(id));
      expect(tileUnderlay(id), id).toMatch(/^data:image\/webp;base64,/);
    }
  });

  it('stays small enough to ship with the game', () => {
    const bytes = Object.values(TILE_THUMBS).reduce((sum, [, picture]) => sum + picture.length, 0);
    expect(bytes).toBeLessThan(70_000);
  });

  it('puts the same symbol under a tile whose sharp picture has not arrived, and nothing else', () => {
    const tile = makeTile('psk-13');
    expect(tile.style.backgroundImage).toContain(TILE_THUMBS['psk-13'][1]);
    expect(tile.style.backgroundImage).not.toContain(TILE_THUMBS['rapper-k'][1]);
    expect(tile.querySelector('img')?.getAttribute('src')).toBe(symbolUrl('psk-13'));
    expect(tile.children).toHaveLength(1);
  });

  it('gives no underlay to a symbol it has no matching copy for', () => {
    expect(tileUnderlay('not-a-symbol')).toBe('');
    expect(makeTile('not-a-symbol').style.backgroundImage).toBe('');
  });
});
